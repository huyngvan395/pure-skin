import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Easing,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { sanitizeBase64Image } from '../services/aiService';

interface ScanIngredientCameraModalProps {
  visible: boolean;
  isAnalyzing: boolean;
  onClose: () => void;
  onCaptureComplete: (payload: { uri: string; base64?: string; source: 'camera' | 'gallery' }) => Promise<void>;
}

const MAX_LABEL_EDGE = 1440;

export const ScanIngredientCameraModal: React.FC<ScanIngredientCameraModalProps> = ({
  visible,
  isAnalyzing,
  onClose,
  onCaptureComplete,
}) => {
  const [cameraFacing, setCameraFacing] = useState<'back' | 'front'>('back');
  const [flashAssist, setFlashAssist] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [highContrastMode, setHighContrastMode] = useState<boolean>(false);
  const [showHelpTip, setShowHelpTip] = useState<boolean>(false);
  const [capturedPreviewUri, setCapturedPreviewUri] = useState<string | null>(null);
  const [statusLabel, setStatusLabel] = useState<string>('Đang quét thành phần...');
  const [isBusy, setIsBusy] = useState<boolean>(false);

  // Web live camera state
  const videoRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isWebCameraActive, setIsWebCameraActive] = useState<boolean>(false);

  const [scanLineAnim] = useState(() => new Animated.Value(0));

  const stopWebCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsWebCameraActive(false);
  }, []);

  const handleCloseModal = useCallback(() => {
    stopWebCamera();
    setCapturedPreviewUri(null);
    setStatusLabel('Đang quét thành phần...');
    setIsBusy(false);
    onClose();
  }, [onClose, stopWebCamera]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;

    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: cameraFacing === 'back' ? 'environment' : 'user',
          width: { ideal: MAX_LABEL_EDGE },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      .then(stream => {
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        streamRef.current = stream;
        setIsWebCameraActive(true);
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play?.().catch(() => {});
          }
        }, 80);
      })
      .catch(() => {
        if (!cancelled) setIsWebCameraActive(false);
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, [visible, cameraFacing]);

  useEffect(() => {
    if (!visible) return;
    scanLineAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 1700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 1700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, scanLineAnim]);

  const submitCapturedAsset = async (
    uri: string,
    base64: string | undefined,
    source: 'camera' | 'gallery'
  ) => {
    setCapturedPreviewUri(uri);
    setStatusLabel('Đang phân tích bảng thành phần INCI...');
    setIsBusy(true);
    try {
      await onCaptureComplete({ uri, base64, source });
      handleCloseModal();
    } finally {
      setIsBusy(false);
    }
  };

  const handleGalleryPick = async () => {
    if (isBusy || isAnalyzing) return;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
        base64: true,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        await submitCapturedAsset(asset.uri, asset.base64 || undefined, 'gallery');
      }
    } catch {
      setStatusLabel('Không thể mở thư viện ảnh trên thiết bị này.');
    }
  };

  const handleShutterCapture = async () => {
    if (isBusy || isAnalyzing) return;

    if (Platform.OS === 'web') {
      if (videoRef.current && isWebCameraActive) {
        try {
          const video = videoRef.current as HTMLVideoElement;
          const rawW = video.videoWidth || 1280;
          const rawH = video.videoHeight || 960;
          const scale = Math.min(1, MAX_LABEL_EDGE / Math.max(rawW, rawH, 1));
          const targetW = Math.max(1, Math.round(rawW * scale));
          const targetH = Math.max(1, Math.round(rawH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            if (highContrastMode) {
              ctx.filter = 'contrast(1.18) saturate(0.95)';
            }
            ctx.drawImage(video, 0, 0, targetW, targetH);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
            const { cleanBase64 } = sanitizeBase64Image(dataUrl);
            await submitCapturedAsset(dataUrl, cleanBase64, 'camera');
            return;
          }
        } catch {
          // Fall through to file picker on web if canvas capture fails
        }
      }
      await handleGalleryPick();
      return;
    }

    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setStatusLabel('Vui lòng cấp quyền Camera hoặc chọn ảnh từ thư viện.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.92,
        base64: true,
        cameraType:
          cameraFacing === 'back'
            ? ImagePicker.CameraType.back
            : ImagePicker.CameraType.front,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        await submitCapturedAsset(asset.uri, asset.base64 || undefined, 'camera');
      }
    } catch {
      setStatusLabel('Không mở được Camera. Hãy chọn ảnh nhãn từ thư viện.');
    }
  };

  const scanTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 224],
  });

  const scanningActive = isBusy || isAnalyzing;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleCloseModal}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        {/* Top Navigation Bar (Figma 37:3111) */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.topCircleBtn}
            onPress={handleCloseModal}
            activeOpacity={0.8}
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.topCircleBtn, showHelpTip && styles.topCircleBtnActive]}
            onPress={() => setShowHelpTip(prev => !prev)}
            activeOpacity={0.8}
            accessibilityLabel="Hướng dẫn chụp nhãn"
          >
            <Ionicons name="help" size={20} color={showHelpTip ? '#0D9488' : '#111827'} />
          </TouchableOpacity>
        </View>

        {/* Alignment Guidance Row (Figma 37:3111) */}
        <View style={styles.guideRow}>
          <View style={styles.bulbCircle}>
            <Ionicons name="bulb" size={20} color={colors.primary} />
          </View>
          <View style={styles.guideTextCol}>
            <Text style={styles.guideTitle}>Căn chỉnh nhãn</Text>
            <Text style={styles.guideSub}>
              Căn bảng thành phần vào trong khung để có kết quả tốt nhất
            </Text>
          </View>
        </View>

        {showHelpTip && (
          <View style={styles.helpBanner}>
            <Ionicons name="sparkles-outline" size={16} color={colors.primary} />
            <Text style={styles.helpBannerText}>
              Giữ camera cách bao bì 12–18 cm, tránh lóa sáng và đảm bảo chữ INCI (Ingredients) hiển thị rõ nét trong khung xanh.
            </Text>
          </View>
        )}

        {/* Rectangular Label Viewfinder Frame (Figma 37:3111) */}
        <View style={styles.stageCenter}>
          <View style={[styles.frameOuter, flashAssist && styles.frameOuterBright]}>
            {capturedPreviewUri ? (
              <Image
                source={{ uri: capturedPreviewUri }}
                style={styles.previewImage}
                resizeMode="cover"
              />
            ) : Platform.OS === 'web' && isWebCameraActive ? (
              React.createElement('video', {
                ref: videoRef,
                autoPlay: true,
                playsInline: true,
                muted: true,
                style: {
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  filter: highContrastMode ? 'contrast(1.18)' : 'none',
                },
              })
            ) : (
              <View style={styles.placeholderBox}>
                <Ionicons name="camera" size={64} color="rgba(148, 163, 184, 0.22)" />
                <Text style={styles.placeholderHint}>
                  {cameraFacing === 'back' ? 'Camera sau · Lấy nét chữ nhỏ' : 'Camera trước'}
                </Text>
              </View>
            )}

            {/* Optional 3x3 Alignment Grid */}
            {showGrid && (
              <View style={styles.gridOverlay} pointerEvents="none">
                <View style={[styles.gridLineH, { top: '33%' }]} />
                <View style={[styles.gridLineH, { top: '66%' }]} />
                <View style={[styles.gridLineV, { left: '33%' }]} />
                <View style={[styles.gridLineV, { left: '66%' }]} />
              </View>
            )}

            {/* Animated Mint Scan Line */}
            <Animated.View
              pointerEvents="none"
              style={[styles.scanLaser, { transform: [{ translateY: scanTranslateY }] }]}
            />

            {/* Active Mode Badges */}
            {(flashAssist || highContrastMode) && (
              <View style={styles.modeBadgesRow} pointerEvents="none">
                {flashAssist && (
                  <View style={styles.modeMiniPill}>
                    <Ionicons name="flash" size={11} color="#0F172A" />
                    <Text style={styles.modeMiniText}>Trợ sáng</Text>
                  </View>
                )}
                {highContrastMode && (
                  <View style={styles.modeMiniPill}>
                    <Ionicons name="contrast" size={11} color="#0F172A" />
                    <Text style={styles.modeMiniText}>Rõ chữ INCI</Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Status Pill (Figma 37:3111) */}
          <View style={styles.statusPill}>
            {scanningActive && (
              <ActivityIndicator size="small" color={colors.teal} style={{ marginRight: 8 }} />
            )}
            <Text style={styles.statusPillText}>{statusLabel}</Text>
          </View>
        </View>

        {/* Bottom Controls Cluster (Figma 37:3111) */}
        <View style={styles.controlsWrap}>
          {/* Row 1: Gallery | Mint Shutter | Flash */}
          <View style={styles.primaryControlsRow}>
            <TouchableOpacity
              style={styles.sideActionBtn}
              onPress={handleGalleryPick}
              disabled={scanningActive}
              activeOpacity={0.85}
              accessibilityLabel="Chọn ảnh nhãn từ thư viện"
            >
              <Ionicons name="image-outline" size={23} color="#1E293B" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.shutterOuter, scanningActive && { opacity: 0.7 }]}
              onPress={handleShutterCapture}
              disabled={scanningActive}
              activeOpacity={0.85}
              accessibilityLabel="Chụp bảng thành phần"
            >
              <View style={styles.shutterInnerRing}>
                <Ionicons name="camera" size={28} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sideActionBtn, flashAssist && styles.sideActionBtnActive]}
              onPress={() => {
                setFlashAssist(prev => !prev);
                setStatusLabel(!flashAssist ? 'Đã bật chế độ trợ sáng khung chụp' : 'Đang quét thành phần...');
              }}
              activeOpacity={0.85}
              accessibilityLabel="Bật tắt đèn trợ sáng"
            >
              <Ionicons
                name={flashAssist ? 'flash' : 'flash-outline'}
                size={23}
                color={flashAssist ? '#FFFFFF' : '#1E293B'}
              />
            </TouchableOpacity>
          </View>

          {/* Row 2: Lật camera | Lưới | Điều chỉnh */}
          <View style={styles.secondaryToolsRow}>
            <TouchableOpacity
              style={styles.toolItem}
              onPress={() => {
                const next = cameraFacing === 'back' ? 'front' : 'back';
                setCameraFacing(next);
                setStatusLabel(next === 'back' ? 'Đang dùng Camera sau (Nét cao)' : 'Đang dùng Camera trước');
              }}
              activeOpacity={0.8}
            >
              <View style={styles.toolCircle}>
                <Ionicons name="refresh" size={20} color="#1E293B" />
              </View>
              <Text style={styles.toolLabel}>Lật camera</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolItem}
              onPress={() => setShowGrid(prev => !prev)}
              activeOpacity={0.8}
            >
              <View style={[styles.toolCircle, showGrid && styles.toolCircleActive]}>
                <Ionicons
                  name="scan-outline"
                  size={20}
                  color={showGrid ? '#0D9488' : '#1E293B'}
                />
              </View>
              <Text style={[styles.toolLabel, showGrid && styles.toolLabelActive]}>Lưới</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolItem}
              onPress={() => {
                setHighContrastMode(prev => !prev);
                setStatusLabel(
                  !highContrastMode
                    ? 'Đã bật tăng độ tương phản chữ nhỏ'
                    : 'Đang quét thành phần...'
                );
              }}
              activeOpacity={0.8}
            >
              <View style={[styles.toolCircle, highContrastMode && styles.toolCircleActive]}>
                <Ionicons
                  name="options-outline"
                  size={20}
                  color={highContrastMode ? '#0D9488' : '#1E293B'}
                />
              </View>
              <Text style={[styles.toolLabel, highContrastMode && styles.toolLabelActive]}>
                Điều chỉnh
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0E1525',
    paddingHorizontal: spacing.screenPadding,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 6,
  },
  topCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCircleBtnActive: {
    backgroundColor: '#E6FDF8',
  },
  guideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 6,
    marginTop: 10,
  },
  bulbCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(85, 219, 186, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideTextCol: {
    flex: 1,
  },
  guideTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
    marginBottom: 3,
  },
  guideSub: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    color: '#CBD5E1',
    lineHeight: 18,
  },
  helpBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(15, 118, 110, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(85, 219, 186, 0.35)',
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
  },
  helpBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#E2E8F0',
    lineHeight: 17,
  },
  stageCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 14,
  },
  frameOuter: {
    width: '100%',
    maxWidth: 335,
    height: 244,
    borderRadius: 20,
    backgroundColor: '#151E30',
    borderWidth: 2.5,
    borderColor: colors.primary,
    overflow: 'hidden',
    position: 'relative',
  },
  frameOuterBright: {
    borderColor: '#A7F3D0',
    backgroundColor: '#1E293B',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  placeholderBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  placeholderHint: {
    fontSize: 12,
    color: '#94A3B8',
    fontFamily: typography.fontFamily.medium,
  },
  gridOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(85, 219, 186, 0.22)',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(85, 219, 186, 0.22)',
  },
  scanLaser: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  modeBadgesRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    gap: 6,
  },
  modeMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(230, 253, 248, 0.92)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  modeMiniText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.semibold,
    color: '#0F172A',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: borderRadius.full,
    marginTop: 22,
  },
  statusPillText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: '#374151',
  },
  controlsWrap: {
    paddingBottom: 14,
    gap: 20,
  },
  primaryControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  sideActionBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideActionBtnActive: {
    backgroundColor: colors.primary,
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  shutterInnerRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryToolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 26,
  },
  toolItem: {
    alignItems: 'center',
    gap: 6,
  },
  toolCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolCircleActive: {
    backgroundColor: '#E6FDF8',
  },
  toolLabel: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    color: '#CBD5E1',
  },
  toolLabelActive: {
    color: colors.primary,
    fontFamily: typography.fontFamily.semibold,
  },
});
