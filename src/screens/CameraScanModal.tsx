import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Animated,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { analyzeFaceWithAI } from '../services/aiService';

export const CameraScanModal: React.FC = () => {
  const { setCurrentScreen, saveNewScan, user, latestScan, isGeminiReady } = useApp();
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [scanStepText, setScanStepText] = useState<string>(
    Platform.OS === 'web'
      ? 'Đặt khuôn mặt thật vào khung hình oval hoặc tải ảnh chân dung lên'
      : 'Nhấn nút chụp chính giữa để mở Camera trước chụp khuôn mặt thật'
  );
  const [flashOn, setFlashOn] = useState<boolean>(false);
  const [capturedImageUri, setCapturedImageUri] = useState<any>(null);
  const [capturedBase64, setCapturedBase64] = useState<string | undefined>(undefined);
  const [capturedMimeType, setCapturedMimeType] = useState<string | undefined>(undefined);
  const [webcamReady, setWebcamReady] = useState<boolean>(false);

  const scanAnim = useRef(new Animated.Value(0)).current;
  const webVideoRef = useRef<any>(null);
  const webStreamRef = useRef<any>(null);

  // Initialize live WebRTC webcam on Web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.mediaDevices) {
      let mounted = true;
      navigator.mediaDevices
        .getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
          audio: false,
        })
        .then(stream => {
          if (!mounted) {
            stream.getTracks().forEach(t => t.stop());
            return;
          }
          webStreamRef.current = stream;
          if (webVideoRef.current) {
            webVideoRef.current.srcObject = stream;
            webVideoRef.current.play().catch(() => {});
            setWebcamReady(true);
            setScanStepText('Camera trực tiếp đã sẵn sàng · Nhấn nút chụp để phân tích khuôn mặt');
          }
        })
        .catch(() => {
          setWebcamReady(false);
          setScanStepText('Hãy nhấn "Tải ảnh khuôn mặt" để chọn ảnh chân dung thật của bạn');
        });

      return () => {
        mounted = false;
        if (webStreamRef.current) {
          webStreamRef.current.getTracks().forEach((t: any) => t.stop());
        }
      };
    }
  }, []);

  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    if (isScanning) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(scanAnim, {
            toValue: 1,
            duration: 1100,
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(scanAnim, {
            toValue: 0,
            duration: 1100,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ])
      );
      animation.start();
    } else {
      scanAnim.setValue(0);
    }
    return () => {
      animation?.stop();
    };
  }, [isScanning, scanAnim]);

  const runAnalysisPipeline = async (
    imgUri: any,
    base64Data?: string,
    mimeType?: string
  ) => {
    if (isScanning) return;
    setIsScanning(true);
    setScanProgress(18);
    setScanStepText('Đang trích xuất đặc trưng sinh trắc học từ ảnh khuôn mặt thật...');

    const t1 = setTimeout(() => {
      setScanProgress(52);
      setScanStepText('Đo lường độ ẩm biểu bì, lỗ chân lông vùng T, sắc tố & độ dịu da...');
    }, 750);

    const t2 = setTimeout(() => {
      setScanProgress(85);
      setScanStepText('Đang lập phác đồ Liệu trình Sáng · Tối · Tuần phù hợp với khuôn mặt...');
    }, 1500);

    try {
      const [newScan] = await Promise.all([
        analyzeFaceWithAI({
          imageUri: imgUri,
          base64Image: base64Data,
          mimeType: mimeType || 'image/jpeg',
          userProfile: user,
          previousScan: latestScan,
          lightingCondition: flashOn ? 'bright' : 'natural',
        }),
        new Promise(res => setTimeout(res, 2200)),
      ]);

      clearTimeout(t1);
      clearTimeout(t2);
      setScanProgress(100);
      saveNewScan(newScan);
      setIsScanning(false);
      setCurrentScreen('scan_result');
    } catch {
      clearTimeout(t1);
      clearTimeout(t2);
      setIsScanning(false);
      setScanStepText('Có lỗi khi phân tích ảnh, vui lòng thử lại.');
    }
  };

  // Capture photo from real native Front Camera (Mobile) or Live Webcam (Web)
  const handleOpenRealCamera = async () => {
    if (isScanning) return;

    // 1. If on Web and live webcam is streaming, capture frame directly from webcam
    if (Platform.OS === 'web' && webcamReady && webVideoRef.current && !capturedImageUri) {
      try {
        const video = webVideoRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 640;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          const rawBase64 = dataUrl.split(',')[1];
          const uriObj = { uri: dataUrl };
          setCapturedImageUri(uriObj);
          setCapturedBase64(rawBase64);
          setCapturedMimeType('image/jpeg');
          await runAnalysisPipeline(uriObj, rawBase64, 'image/jpeg');
          return;
        }
      } catch {
        // Fallback below
      }
    }

    // 2. If user already captured/selected a photo, analyze it now
    if (capturedImageUri) {
      await runAnalysisPipeline(capturedImageUri, capturedBase64, capturedMimeType);
      return;
    }

    // 3. On Mobile (Android/iOS): Request camera permission and open native front camera
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setScanStepText('Vui lòng cấp quyền truy cập Camera hoặc chọn ảnh từ Thư viện ảnh.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.front,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const uriObj = { uri: asset.uri };
        setCapturedImageUri(uriObj);
        setCapturedBase64(asset.base64 || undefined);
        setCapturedMimeType(asset.mimeType || 'image/jpeg');
        await runAnalysisPipeline(uriObj, asset.base64 || undefined, asset.mimeType || 'image/jpeg');
      }
    } catch {
      // If device has no camera (e.g. desktop without webcam), open image picker
      await handlePickFromGallery();
    }
  };

  // Pick a real face photo from device gallery
  const handlePickFromGallery = async () => {
    if (isScanning) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const uriObj = { uri: asset.uri };
        setCapturedImageUri(uriObj);
        setCapturedBase64(asset.base64 || undefined);
        setCapturedMimeType(asset.mimeType || 'image/jpeg');
        await runAnalysisPipeline(uriObj, asset.base64 || undefined, asset.mimeType || 'image/jpeg');
      }
    } catch {
      setScanStepText('Không thể mở thư viện ảnh. Vui lòng kiểm tra quyền truy cập.');
    }
  };

  const handleRetake = () => {
    if (isScanning) return;
    setCapturedImageUri(null);
    setCapturedBase64(undefined);
    setScanProgress(0);
    setScanStepText(
      Platform.OS === 'web' && webcamReady
        ? 'Camera trực tiếp đã sẵn sàng · Nhấn nút chụp để phân tích khuôn mặt'
        : 'Nhấn nút chụp chính giữa để mở Camera trước chụp khuôn mặt thật'
    );
  };

  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-130, 130],
  });

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor="#0B0F19" statusBarStyle="light">
      {/* Top Controls */}
      <View style={styles.topControls}>
        <TouchableOpacity
          style={styles.iconCircle}
          onPress={() => setCurrentScreen('main')}
          disabled={isScanning}
        >
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.aiBadgePill}>
          <View style={styles.aiPulseDot} />
          <Text style={styles.topTitle}>
            Chẩn đoán & Phân tích da mặt thật
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.iconCircle, flashOn && styles.iconCircleActive]}
          onPress={() => setFlashOn(!flashOn)}
          disabled={isScanning}
        >
          <Ionicons
            name={flashOn ? 'flash' : 'flash-off'}
            size={20}
            color={flashOn ? colors.primary : '#FFFFFF'}
          />
        </TouchableOpacity>
      </View>

      {/* Camera Viewfinder Area */}
      <View style={styles.cameraViewport}>
        <View style={styles.faceGuideContainer}>
          {capturedImageUri ? (
            <Image
              source={capturedImageUri}
              style={styles.cameraPreviewImage}
              resizeMode="cover"
            />
          ) : Platform.OS === 'web' ? (
            <View style={styles.webVideoWrapper}>
              {React.createElement('video', {
                ref: webVideoRef,
                autoPlay: true,
                playsInline: true,
                muted: true,
                style: {
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: 'scaleX(-1)',
                },
              })}
              {!webcamReady && (
                <View style={styles.emptyCameraOverlay}>
                  <Ionicons name="camera-outline" size={52} color={colors.primary} />
                  <Text style={styles.emptyCameraTitle}>Chụp hoặc Tải ảnh khuôn mặt thật</Text>
                  <Text style={styles.emptyCameraSub}>
                    Hệ thống sẽ phân tích 7 chỉ số da & thiết lập liệu trình điều trị riêng cho bạn
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <TouchableOpacity
              style={styles.emptyCameraOverlay}
              activeOpacity={0.85}
              onPress={handleOpenRealCamera}
            >
              <View style={styles.cameraPulseCircle}>
                <Ionicons name="camera" size={44} color={colors.primary} />
              </View>
              <Text style={styles.emptyCameraTitle}>Chạm để mở Camera trước</Text>
              <Text style={styles.emptyCameraSub}>
                Chụp trực tiếp khuôn mặt mộc ở nơi đủ ánh sáng để AI chẩn đoán chính xác
              </Text>
            </TouchableOpacity>
          )}

          {/* Facial Landmark Detection Points Overlay */}
          {(capturedImageUri || webcamReady) && (
            <>
              <View style={styles.landmarkPoint1} />
              <View style={styles.landmarkPoint2} />
              <View style={styles.landmarkPoint3} />
              <View style={styles.landmarkPoint4} />
            </>
          )}

          {/* Corner Brackets */}
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />

          {/* Scanning Laser Line */}
          {isScanning && (
            <Animated.View
              style={[
                styles.scanBeam,
                { transform: [{ translateY }] },
              ]}
            />
          )}
        </View>

        {/* Lighting & Posture Telemetry Chips */}
        <View style={styles.telemetryRow}>
          <View style={styles.telemetryChip}>
            <Ionicons name="sunny" size={13} color={colors.primary} />
            <Text style={styles.telemetryText}>Ánh sáng tự nhiên</Text>
          </View>
          <View style={styles.telemetryChip}>
            <Ionicons name="scan-circle" size={13} color={colors.primary} />
            <Text style={styles.telemetryText}>Góc chính diện</Text>
          </View>
          <View style={styles.telemetryChip}>
            <Ionicons name="medkit" size={13} color={colors.primary} />
            <Text style={styles.telemetryText}>Chẩn đoán 7 chỉ số</Text>
          </View>
        </View>

        {/* Status Pill & Progress */}
        <View style={styles.statusPill}>
          <Ionicons
            name={isScanning ? 'sync' : 'scan-outline'}
            size={16}
            color={colors.primary}
            style={{ marginRight: 6 }}
          />
          <Text style={styles.statusText}>
            {isScanning ? `${scanProgress}% · ${scanStepText}` : scanStepText}
          </Text>
        </View>
      </View>

      {/* Bottom Shutter & Upload Controls */}
      <View style={styles.bottomControls}>
        <Text style={styles.instructionSubtext}>
          Chụp khuôn mặt thật bằng Camera hoặc tải ảnh từ Thư viện để AI chẩn đoán & lập liệu trình
        </Text>

        <View style={styles.shutterRow}>
          <TouchableOpacity
            style={styles.sideActionButton}
            onPress={handlePickFromGallery}
            disabled={isScanning}
          >
            <View style={styles.sideButtonCircle}>
              <Ionicons name="images-outline" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.sideActionLabel}>Thư viện ảnh</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            disabled={isScanning}
            onPress={handleOpenRealCamera}
            style={[styles.shutterOuter, isScanning && { opacity: 0.6 }]}
          >
            <View style={styles.shutterInner}>
              <Ionicons
                name={capturedImageUri ? 'sparkles' : 'camera'}
                size={28}
                color={colors.primaryDark}
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sideActionButton}
            onPress={capturedImageUri ? handleRetake : handleOpenRealCamera}
            disabled={isScanning}
          >
            <View style={styles.sideButtonCircle}>
              <Ionicons
                name={capturedImageUri ? 'refresh-outline' : 'camera-reverse-outline'}
                size={22}
                color="#FFFFFF"
              />
            </View>
            <Text style={styles.sideActionLabel}>
              {capturedImageUri ? 'Chụp lại' : 'Mở Camera'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.sm,
    height: 56,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleActive: {
    backgroundColor: 'rgba(85, 219, 186, 0.25)',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  aiBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(85, 219, 186, 0.35)',
  },
  aiPulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginRight: 6,
  },
  topTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
  cameraViewport: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  faceGuideContainer: {
    width: 272,
    height: 336,
    borderRadius: 136,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 2.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    backgroundColor: '#131B2E',
  },
  webVideoWrapper: {
    width: '100%',
    height: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCameraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#131B2E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  cameraPulseCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: 'rgba(85, 219, 186, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(85, 219, 186, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyCameraTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 6,
    lineHeight: 22,
  },
  emptyCameraSub: {
    fontSize: typography.size.xs,
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'center',
    lineHeight: 18,
  },
  cameraPreviewImage: {
    width: '100%',
    height: '100%',
  },
  landmarkPoint1: {
    position: 'absolute',
    top: '34%',
    left: '33%',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  landmarkPoint2: {
    position: 'absolute',
    top: '34%',
    right: '33%',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  landmarkPoint3: {
    position: 'absolute',
    top: '52%',
    left: '49%',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  landmarkPoint4: {
    position: 'absolute',
    bottom: '28%',
    left: '49%',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: colors.primary,
  },
  topLeft: {
    top: 20,
    left: 20,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  topRight: {
    top: 20,
    right: 20,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  bottomLeft: {
    bottom: 20,
    left: 20,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  bottomRight: {
    bottom: 20,
    right: 20,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  scanBeam: {
    position: 'absolute',
    width: '100%',
    height: 4,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },
  telemetryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: spacing.sm,
  },
  telemetryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  telemetryText: {
    fontSize: 11,
    fontWeight: typography.weight.medium,
    color: 'rgba(255,255,255,0.88)',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: borderRadius.lg,
    maxWidth: '94%',
  },
  statusText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: '#FFFFFF',
    lineHeight: 18,
    flexShrink: 1,
  },
  bottomControls: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 24,
    alignItems: 'center',
  },
  instructionSubtext: {
    fontSize: typography.size.xs,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 18,
  },
  shutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
  },
  sideActionButton: {
    alignItems: 'center',
    gap: 6,
    minWidth: 80,
  },
  sideButtonCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideActionLabel: {
    fontSize: 12,
    fontWeight: typography.weight.medium,
    color: 'rgba(255,255,255,0.9)',
  },
  shutterOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  shutterInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
