import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Dimensions,
  Image,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import {
  analyzeFaceWithAI,
  FaceAnalysisError,
  sanitizeBase64Image,
} from '../services/aiService';

const SCREEN_WIDTH =
  Platform.OS === 'web'
    ? Math.min(Dimensions.get('window').width, 412)
    : Dimensions.get('window').width;
const MAX_CAPTURE_EDGE = 1600; // High resolution to keep pores, acne, blackheads and fine skin texture razor-sharp
const JPEG_QUALITY = 0.96; // Near-lossless JPEG so micro-texture is never softened
const THUMBNAIL_MAX_EDGE = 480; // Compact cross-platform data URI (~25-40KB) persisted to Supabase & AsyncStorage
const THUMBNAIL_JPEG_QUALITY = 0.82;

type CameraFacing = 'front' | 'back';
type ScanStage = 'capture' | 'preview' | 'analyzing' | 'error';

interface CapturedFacePhoto {
  uri: string;
  storedUri: string;
  base64: string;
  mimeType: string;
  width?: number;
  height?: number;
  sizeKB: number;
  sourceLabel: string;
}

interface ScanErrorState {
  title: string;
  message: string;
  retryable: boolean;
  isFaceRejection: boolean;
}

const resizeImageOnWeb = (
  src: string,
  maxEdge: number,
  quality: number
): Promise<{ uri: string; base64: string; width: number; height: number }> =>
  new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;
        const scale = Math.min(1, maxEdge / Math.max(origW, origH, 1));
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không thể khởi tạo bộ xử lý ảnh trên trình duyệt.'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const { cleanBase64 } = sanitizeBase64Image(dataUrl);
        resolve({ uri: dataUrl, base64: cleanBase64, width: targetW, height: targetH });
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('Không thể đọc dữ liệu hình ảnh đã chọn.'));
    img.src = src;
  });

export const CameraScanModal: React.FC = () => {
  const { setCurrentScreen, saveNewScan, user, scanHistory, systemSettings } = useApp();

  const [stage, setStage] = useState<ScanStage>('capture');
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>('front');
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedFacePhoto | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Căn khuôn mặt vào khung oval nơi đủ sáng tự nhiên'
  );
  const [errorState, setErrorState] = useState<ScanErrorState | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState<boolean>(false);

  // Native Raw Hardware Camera (expo-camera — bypasses Xiaomi/OPPO/Samsung OEM beauty filters)
  const [camPermission, requestCamPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const hasAutoRequestedCamRef = useRef<boolean>(false);
  const [isNativeCameraReady, setIsNativeCameraReady] = useState<boolean>(false);
  const [nativeCameraError, setNativeCameraError] = useState<string | null>(null);
  const [torchEnabled, setTorchEnabled] = useState<boolean>(false);

  // Web Live Camera Refs & State
  const videoRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isWebCameraActive, setIsWebCameraActive] = useState<boolean>(false);
  const [webCameraError, setWebCameraError] = useState<string | null>(null);

  const [scanLineAnim] = useState(() => new Animated.Value(0));

  // Automatically ask for raw camera permission once on native mount
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (!camPermission || camPermission.granted || hasAutoRequestedCamRef.current) return;
    if (camPermission.canAskAgain) {
      hasAutoRequestedCamRef.current = true;
      void requestCamPermission();
    }
  }, [camPermission, requestCamPermission]);

  // Animated laser beam during analyzing stage
  useEffect(() => {
    let anim: Animated.CompositeAnimation | null = null;
    if (stage === 'analyzing') {
      scanLineAnim.setValue(0);
      anim = Animated.loop(
        Animated.sequence([
          Animated.timing(scanLineAnim, {
            toValue: 1,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(scanLineAnim, {
            toValue: 0,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      anim.start();
    }
    return () => {
      if (anim) anim.stop();
    };
  }, [stage, scanLineAnim]);

  const stopWebCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsWebCameraActive(false);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || stage !== 'capture') {
      return;
    }

    let cancelled = false;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({
          video: {
            facingMode: cameraFacing === 'back' ? 'environment' : 'user',
            width: { ideal: MAX_CAPTURE_EDGE },
            height: { ideal: MAX_CAPTURE_EDGE },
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
          setWebCameraError(null);
          setTimeout(() => {
            if (videoRef.current) {
              videoRef.current.srcObject = stream;
              videoRef.current.play?.().catch(() => {});
            }
          }, 80);
        })
        .catch(() => {
          if (!cancelled) {
            setIsWebCameraActive(false);
            setWebCameraError(
              'Chưa cấp quyền Camera trên trình duyệt. Bạn có thể cấp quyền hoặc tải ảnh khuôn mặt trực tiếp.'
            );
          }
        });
    } else {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setWebCameraError(
            'Trình duyệt không hỗ trợ webcam trực tiếp. Hãy chọn "Tải ảnh rõ nét từ máy".'
          );
        }
      });
    }

    return () => {
      cancelled = true;
      stopWebCamera();
    };
  }, [cameraFacing, stage, stopWebCamera]);

  const handleToggleCameraFacing = () => {
    setTorchEnabled(false);
    setIsNativeCameraReady(false);
    setCameraFacing(prev => (prev === 'front' ? 'back' : 'front'));
  };

  const handleSelectFacing = (nextFacing: CameraFacing) => {
    if (nextFacing === cameraFacing) return;
    setTorchEnabled(false);
    setIsNativeCameraReady(false);
    setCameraFacing(nextFacing);
  };

  /**
   * Preserves sharp skin details (pores, acne, texture) by avoiding square crop re-encoding
   * and only downscaling oversized photos (e.g. 12MP) to max 1440px long edge at 0.92 JPEG.
   */
  const prepareSharpFacePhoto = async (
    asset: ImagePicker.ImagePickerAsset,
    sourceLabel: string
  ): Promise<CapturedFacePhoto> => {
    const origW = asset.width || 0;
    const origH = asset.height || 0;
    const longEdge = Math.max(origW, origH);
    const mimeRaw = asset.mimeType || 'image/jpeg';
    const isStandardWebMime = /^image\/(jpeg|jpg|png)$/i.test(mimeRaw);

    if (Platform.OS !== 'web') {
      const needsResizeOrConvert =
        longEdge > MAX_CAPTURE_EDGE || !asset.base64 || !isStandardWebMime;

      const buildNativeThumbnailDataUri = async (
        sourceUri: string,
        srcW: number,
        srcH: number,
        fallbackBase64: string,
        fallbackMime: string
      ): Promise<string> => {
        try {
          const thumbCtx = ImageManipulator.manipulate(sourceUri);
          const maxDim = Math.max(srcW, srcH);
          if (maxDim > THUMBNAIL_MAX_EDGE) {
            if (srcW >= srcH) {
              thumbCtx.resize({ width: THUMBNAIL_MAX_EDGE });
            } else {
              thumbCtx.resize({ height: THUMBNAIL_MAX_EDGE });
            }
          }
          const thumbRendered = await thumbCtx.renderAsync();
          const thumbSaved = await thumbRendered.saveAsync({
            format: SaveFormat.JPEG,
            compress: THUMBNAIL_JPEG_QUALITY,
            base64: true,
          });
          const { cleanBase64: cleanThumb } = sanitizeBase64Image(thumbSaved.base64);
          if (cleanThumb) {
            return `data:image/jpeg;base64,${cleanThumb}`;
          }
        } catch {
          // Fall back to existing base64 payload below
        }
        return fallbackBase64 ? `data:${fallbackMime};base64,${fallbackBase64}` : sourceUri;
      };

      if (needsResizeOrConvert) {
        const context = ImageManipulator.manipulate(asset.uri);
        if (longEdge > MAX_CAPTURE_EDGE) {
          if (origW >= origH) {
            context.resize({ width: MAX_CAPTURE_EDGE });
          } else {
            context.resize({ height: MAX_CAPTURE_EDGE });
          }
        }
        const rendered = await context.renderAsync();
        const saved = await rendered.saveAsync({
          format: SaveFormat.JPEG,
          compress: JPEG_QUALITY,
          base64: true,
        });
        const { cleanBase64, approxBytes } = sanitizeBase64Image(saved.base64);
        const storedUri = await buildNativeThumbnailDataUri(
          saved.uri,
          saved.width || origW,
          saved.height || origH,
          cleanBase64,
          'image/jpeg'
        );
        return {
          uri: saved.uri,
          storedUri,
          base64: cleanBase64,
          mimeType: 'image/jpeg',
          width: saved.width,
          height: saved.height,
          sizeKB: Math.round(approxBytes / 1024),
          sourceLabel,
        };
      }

      const { cleanBase64, approxBytes } = sanitizeBase64Image(asset.base64 || undefined);
      const finalMime = mimeRaw === 'image/jpg' ? 'image/jpeg' : mimeRaw;
      const storedUri = await buildNativeThumbnailDataUri(
        asset.uri,
        origW,
        origH,
        cleanBase64,
        finalMime
      );
      return {
        uri: asset.uri,
        storedUri,
        base64: cleanBase64,
        mimeType: finalMime,
        width: origW || undefined,
        height: origH || undefined,
        sizeKB: Math.round(approxBytes / 1024),
        sourceLabel,
      };
    }

    // Web gallery photo normalization via high-quality offscreen canvas
    const src =
      asset.uri ||
      (asset.base64 ? `data:${mimeRaw};base64,${sanitizeBase64Image(asset.base64).cleanBase64}` : '');
    const resized = await resizeImageOnWeb(src, MAX_CAPTURE_EDGE, JPEG_QUALITY);
    const thumb = await resizeImageOnWeb(resized.uri, THUMBNAIL_MAX_EDGE, THUMBNAIL_JPEG_QUALITY);
    const { cleanBase64, approxBytes } = sanitizeBase64Image(resized.base64);
    return {
      uri: resized.uri,
      storedUri: thumb.uri,
      base64: cleanBase64,
      mimeType: 'image/jpeg',
      width: resized.width,
      height: resized.height,
      sizeKB: Math.round(approxBytes / 1024),
      sourceLabel,
    };
  };

  const enterPreviewWithPhoto = (photo: CapturedFacePhoto) => {
    stopWebCamera();
    setErrorState(null);
    setCapturedPhoto(photo);
    setStage('preview');
    setStatusMessage('Kiểm tra độ nét ảnh khuôn mặt trước khi gửi phân tích');
  };

  const handleRetakePhoto = () => {
    setErrorState(null);
    setCapturedPhoto(null);
    setIsNativeCameraReady(false);
    setStage('capture');
    setStatusMessage('Căn khuôn mặt vào khung oval nơi đủ sáng tự nhiên');
  };

  const handleCaptureFromWebCamera = () => {
    if (!videoRef.current || !isWebCameraActive) {
      handlePickFromGallery();
      return;
    }
    try {
      const video = videoRef.current as HTMLVideoElement;
      const rawW = video.videoWidth || 1280;
      const rawH = video.videoHeight || 960;
      const scale = Math.min(1, MAX_CAPTURE_EDGE / Math.max(rawW, rawH, 1));
      const targetW = Math.max(1, Math.round(rawW * scale));
      const targetH = Math.max(1, Math.round(rawH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Không thể chụp khung hình từ camera.');
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (cameraFacing === 'front') {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, targetW, targetH);

      const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
      const { cleanBase64, approxBytes } = sanitizeBase64Image(dataUrl);

      // Build compact persistent thumbnail (~25-40KB) for Supabase & AsyncStorage
      const thumbScale = Math.min(1, THUMBNAIL_MAX_EDGE / Math.max(targetW, targetH, 1));
      const thumbW = Math.max(1, Math.round(targetW * thumbScale));
      const thumbH = Math.max(1, Math.round(targetH * thumbScale));
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = thumbW;
      thumbCanvas.height = thumbH;
      const thumbCtx = thumbCanvas.getContext('2d');
      let storedUri = dataUrl;
      if (thumbCtx) {
        thumbCtx.imageSmoothingEnabled = true;
        thumbCtx.imageSmoothingQuality = 'high';
        thumbCtx.drawImage(canvas, 0, 0, thumbW, thumbH);
        storedUri = thumbCanvas.toDataURL('image/jpeg', THUMBNAIL_JPEG_QUALITY);
      }

      enterPreviewWithPhoto({
        uri: dataUrl,
        storedUri,
        base64: cleanBase64,
        mimeType: 'image/jpeg',
        width: targetW,
        height: targetH,
        sizeKB: Math.round(approxBytes / 1024),
        sourceLabel: cameraFacing === 'back' ? 'Camera sau' : 'Camera trước',
      });
    } catch (err: any) {
      setErrorState({
        title: 'Không thể chụp ảnh từ webcam',
        message: err?.message || 'Vui lòng thử chụp lại hoặc tải ảnh rõ nét từ thư viện.',
        retryable: false,
        isFaceRejection: false,
      });
      setStage('error');
    }
  };

  const handleCapturePhoto = async () => {
    if (Platform.OS === 'web') {
      handleCaptureFromWebCamera();
      return;
    }

    // Request camera permission if not granted yet
    if (!camPermission?.granted) {
      const grantedRes = await requestCamPermission();
      if (!grantedRes.granted) {
        setErrorState({
          title: 'Cần cấp quyền truy cập Camera',
          message:
            'Vui lòng cho phép PureSkin sử dụng Camera trong cài đặt thiết bị hoặc chọn ảnh khuôn mặt rõ nét từ thư viện.',
          retryable: false,
          isFaceRejection: false,
        });
        setStage('error');
        return;
      }
      return;
    }

    if (!cameraRef.current || !isNativeCameraReady) {
      setStatusMessage('Camera gốc đang khởi động, vui lòng đợi 1 giây rồi chụp...');
      return;
    }

    setIsProcessingPhoto(true);
    try {
      // Capture directly from raw CameraX/AVFoundation hardware sensor (NO OEM beauty/smoothing!)
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        base64: true,
        exif: false,
        skipProcessing: false,
        shutterSound: true,
      });

      if (!photo?.uri) {
        throw new Error('Không thu được khung hình từ cảm biến camera. Vui lòng thử chụp lại.');
      }

      const rawAsset: ImagePicker.ImagePickerAsset = {
        uri: photo.uri,
        width: photo.width || 0,
        height: photo.height || 0,
        base64: photo.base64,
        mimeType: 'image/jpeg',
        assetId: null,
        fileName: 'raw_face_scan.jpg',
        fileSize: undefined,
        duration: null,
        type: 'image',
      };

      const prepared = await prepareSharpFacePhoto(
        rawAsset,
        cameraFacing === 'back' ? 'Camera sau · Ảnh gốc' : 'Camera trước · Ảnh gốc'
      );
      setTorchEnabled(false);
      enterPreviewWithPhoto(prepared);
    } catch (err: any) {
      setErrorState({
        title: 'Không chụp được ảnh từ Camera gốc',
        message: err?.message || 'Vui lòng giữ chắc tay thử chụp lại hoặc chọn ảnh từ thư viện.',
        retryable: false,
        isFaceRejection: false,
      });
      setStage('error');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handlePickFromGallery = async () => {
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setErrorState({
            title: 'Cần cấp quyền Thư viện ảnh',
            message: 'Vui lòng cấp quyền truy cập thư viện ảnh để chọn ảnh khuôn mặt rõ nét.',
            retryable: false,
            isFaceRejection: false,
          });
          setStage('error');
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false, // Keep native resolution & fine skin details intact
        quality: 0.95,
        base64: true,
        exif: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setIsProcessingPhoto(true);
        try {
          const prepared = await prepareSharpFacePhoto(result.assets[0], 'Thư viện ảnh');
          enterPreviewWithPhoto(prepared);
        } finally {
          setIsProcessingPhoto(false);
        }
      }
    } catch (err: any) {
      setIsProcessingPhoto(false);
      setErrorState({
        title: 'Không thể tải ảnh từ thư viện',
        message: err?.message || 'Vui lòng chọn lại một bức ảnh khuôn mặt rõ nét (JPEG/PNG).',
        retryable: false,
        isFaceRejection: false,
      });
      setStage('error');
    }
  };

  const handleStartAnalysis = async () => {
    if (!capturedPhoto) return;

    // Respect Admin System Settings daily scan quota if configured
    if (systemSettings.dailyScanLimit > 0) {
      const todayVi = new Date().toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      const scansToday = scanHistory.filter(s => s.date === todayVi).length;
      if (scansToday >= systemSettings.dailyScanLimit) {
        setErrorState({
          title: 'Đã đạt hạn mức quét hôm nay',
          message: `Hệ thống đang giới hạn tối đa ${systemSettings.dailyScanLimit} lượt quét khuôn mặt mỗi ngày. Bạn đã dùng hết hạn mức hôm nay — vui lòng thử lại vào ngày mai.`,
          retryable: false,
          isFaceRejection: false,
        });
        setStage('error');
        return;
      }
    }

    // Clear previous error & start fresh AI vision analysis
    setErrorState(null);
    setStage('analyzing');
    setStatusMessage('Đang kiểm tra độ nét khuôn mặt & đọc cấu trúc da...');

    const progressTimer = setTimeout(() => {
      setStatusMessage('Đang phân tích vùng trán, mũi, hai má, cằm & tính 7 chỉ số...');
    }, 1500);

    try {
      const result = await analyzeFaceWithAI({
        imageUri: capturedPhoto.storedUri || capturedPhoto.uri,
        base64Image: capturedPhoto.base64,
        mimeType: capturedPhoto.mimeType,
        userProfile: user,
      });

      clearTimeout(progressTimer);
      setStatusMessage('Hoàn tất chẩn đoán da! Đang mở báo cáo chi tiết...');
      saveNewScan(result);
      setTimeout(() => {
        setCurrentScreen('scan_result');
      }, 250);
    } catch (err: any) {
      clearTimeout(progressTimer);
      console.error('[CameraScanModal] Face analysis failed:', err);

      if (err instanceof FaceAnalysisError) {
        const isFaceRejection = err.code === 'INVALID_FACE' || err.code === 'INVALID_IMAGE';
        setErrorState({
          title: isFaceRejection
            ? 'Ảnh chưa đủ điều kiện phân tích'
            : 'Không thể hoàn tất phân tích AI',
          message: err.message,
          retryable: err.retryable,
          isFaceRejection,
        });
      } else {
        setErrorState({
          title: 'Lỗi phân tích khuôn mặt',
          message:
            err?.message ||
            'Đã xảy ra sự cố khi gửi ảnh phân tích. Vui lòng thử phân tích lại.',
          retryable: true,
          isFaceRejection: false,
        });
      }
      setStage('error');
    }
  };

  const translateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 270],
  });

  const handleClose = () => {
    stopWebCamera();
    setCurrentScreen('main');
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Top Header */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={handleClose}
            disabled={stage === 'analyzing'}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.headerBadge}>
            <View
              style={[
                styles.liveDot,
                stage === 'error' && { backgroundColor: '#F87171' },
                stage === 'preview' && { backgroundColor: '#38BDF8' },
              ]}
            />
            <Text style={styles.headerBadgeText}>
              {stage === 'analyzing'
                ? 'Đang phân tích da...'
                : stage === 'preview'
                ? 'Kiểm tra độ nét ảnh'
                : stage === 'error'
                ? 'Cần kiểm tra lại'
                : cameraFacing === 'back'
                ? 'Camera sau · Nét cao'
                : 'Camera trước'}
            </Text>
          </View>

          {stage === 'capture' ? (
            <TouchableOpacity
              style={styles.switchCamBtn}
              onPress={handleToggleCameraFacing}
              activeOpacity={0.8}
            >
              <Ionicons name="camera-reverse-outline" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>

        {/* Camera / Preview / Error Stage */}
        <ScrollView
          contentContainerStyle={styles.stageScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Lighting & Raw Anti-Beautify Tip Banner */}
          {stage === 'capture' && (
            <View style={styles.guidanceBanner}>
              <Ionicons name="scan-outline" size={16} color="#55DBBA" />
              <Text style={styles.guidanceText}>
                <Text style={styles.guidanceHighlight}>Chế độ Camera gốc (Không làm mịn):</Text> Chụp trực tiếp cảm biến thật để thấy rõ mụn, lỗ chân lông và sắc tố. Đứng nơi đủ sáng tự nhiên.
              </Text>
            </View>
          )}

          {/* Camera Toggle Pill on Capture Stage */}
          {stage === 'capture' && (
            <View style={styles.cameraSelectorRow}>
              <TouchableOpacity
                style={[
                  styles.cameraOptionPill,
                  cameraFacing === 'front' && styles.cameraOptionPillActive,
                ]}
                onPress={() => handleSelectFacing('front')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="person-circle-outline"
                  size={16}
                  color={cameraFacing === 'front' ? '#0F172A' : '#CBD5E1'}
                />
                <Text
                  style={[
                    styles.cameraOptionText,
                    cameraFacing === 'front' && styles.cameraOptionTextActive,
                  ]}
                >
                  Camera trước
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.cameraOptionPill,
                  cameraFacing === 'back' && styles.cameraOptionPillActive,
                ]}
                onPress={() => handleSelectFacing('back')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="aperture-outline"
                  size={16}
                  color={cameraFacing === 'back' ? '#0F172A' : '#CBD5E1'}
                />
                <Text
                  style={[
                    styles.cameraOptionText,
                    cameraFacing === 'back' && styles.cameraOptionTextActive,
                  ]}
                >
                  Camera sau (Nét cao)
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Main Viewfinder / Sharp Preview Frame */}
          <View style={styles.scannerStage}>
            <View
              style={[
                styles.viewfinderBox,
                stage === 'preview' && styles.viewfinderBoxPreview,
                stage === 'error' && styles.viewfinderBoxError,
              ]}
            >
              {capturedPhoto ? (
                <Image
                  source={{ uri: capturedPhoto.uri }}
                  style={styles.capturedImage}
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
                    transform: cameraFacing === 'front' ? 'scaleX(-1)' : 'none',
                  },
                })
              ) : Platform.OS !== 'web' && camPermission?.granted && !nativeCameraError ? (
                <CameraView
                  ref={cameraRef}
                  style={StyleSheet.absoluteFill}
                  facing={cameraFacing}
                  mode="picture"
                  autofocus="off"
                  enableTorch={torchEnabled && cameraFacing === 'back'}
                  mirror={false}
                  animateShutter={true}
                  onCameraReady={() => {
                    setIsNativeCameraReady(true);
                    setNativeCameraError(null);
                  }}
                  onMountError={ev => {
                    setIsNativeCameraReady(false);
                    setNativeCameraError(
                      ev?.message || 'Không thể khởi chạy cảm biến Camera trên thiết bị này.'
                    );
                  }}
                />
              ) : (
                <View style={styles.mobileCameraPlaceholder}>
                  <View style={styles.cameraIconCircle}>
                    <Ionicons
                      name={cameraFacing === 'back' ? 'aperture-outline' : 'camera-outline'}
                      size={44}
                      color={colors.primary}
                    />
                  </View>
                  <Text style={styles.placeholderTitle}>
                    {Platform.OS === 'web'
                      ? webCameraError || 'Đang khởi động camera...'
                      : nativeCameraError
                      ? 'Không khởi động được Camera'
                      : !camPermission
                      ? 'Đang kiểm tra quyền Camera...'
                      : 'Cần quyền Camera gốc để quét da'}
                  </Text>
                  <Text style={styles.placeholderSub}>
                    {Platform.OS === 'web'
                      ? 'Cấp quyền camera hoặc tải ảnh khuôn mặt rõ nét từ máy tính để phân tích.'
                      : nativeCameraError ||
                        'PureSkin dùng trực tiếp cảm biến Camera gốc (không qua app làm đẹp) để chụp rõ mụn, lỗ chân lông và kết cấu da thật.'}
                  </Text>
                </View>
              )}

              {/* Raw Camera Badge + Back Torch Toggle on Live Capture */}
              {stage === 'capture' && !capturedPhoto && (
                <View style={styles.rawOverlayTopRow}>
                  <View style={styles.rawBadgePill}>
                    <View style={styles.rawBadgeDot} />
                    <Text style={styles.rawBadgeText}>CAM GỐC · KHÔNG LÀM MỊN</Text>
                  </View>
                  {Platform.OS !== 'web' && cameraFacing === 'back' && camPermission?.granted && (
                    <TouchableOpacity
                      style={[styles.torchBtn, torchEnabled && styles.torchBtnActive]}
                      onPress={() => setTorchEnabled(prev => !prev)}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={torchEnabled ? 'flashlight' : 'flashlight-outline'}
                        size={16}
                        color={torchEnabled ? '#0F172A' : '#FFFFFF'}
                      />
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Oval Face Alignment Guide on Capture */}
              {stage === 'capture' && (
                <View style={styles.ovalOverlay} pointerEvents="none">
                  <View style={styles.faceOval} />
                </View>
              )}

              {/* Animated Scan Beam on Analyzing */}
              {stage === 'analyzing' && (
                <Animated.View
                  style={[styles.scanLaser, { transform: [{ translateY }] }]}
                  pointerEvents="none"
                />
              )}

              {/* Corner Brackets */}
              <View style={[styles.corner, styles.topLeft]} pointerEvents="none" />
              <View style={[styles.corner, styles.topRight]} pointerEvents="none" />
              <View style={[styles.corner, styles.bottomLeft]} pointerEvents="none" />
              <View style={[styles.corner, styles.bottomRight]} pointerEvents="none" />

              {/* Sharpness / Metadata Badge on Preview */}
              {capturedPhoto && (stage === 'preview' || stage === 'error') && (
                <View style={styles.photoMetaBadge}>
                  <Ionicons name="checkmark-circle" size={14} color="#55DBBA" />
                  <Text style={styles.photoMetaText}>
                    {capturedPhoto.sourceLabel}
                    {capturedPhoto.width && capturedPhoto.height
                      ? ` · ${capturedPhoto.width}×${capturedPhoto.height}`
                      : ''}
                    {capturedPhoto.sizeKB > 0 ? ` · ${capturedPhoto.sizeKB} KB` : ''}
                  </Text>
                </View>
              )}

              {/* Loading Overlay while preparing sharp photo */}
              {isProcessingPhoto && (
                <View style={styles.processingOverlay}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={styles.processingText}>Đang chuẩn hóa ảnh sắc nét...</Text>
                </View>
              )}
            </View>

            {/* Preview Checklist Note */}
            {stage === 'preview' && (
              <View style={styles.previewChecklist}>
                <Ionicons name="eye-outline" size={16} color="#55DBBA" />
                <Text style={styles.previewChecklistText}>
                  Kiểm tra xem ảnh có rõ chi tiết da, không bị mờ rung hay quá tối trước khi nhấn{' '}
                  <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>Phân tích ngay</Text>.
                </Text>
              </View>
            )}

            {/* Analyzing Progress Pill */}
            {stage === 'analyzing' && (
              <View style={styles.analyzingBox}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.analyzingText}>{statusMessage}</Text>
              </View>
            )}

            {/* Explicit Error Card (NO Silent Fallback!) */}
            {stage === 'error' && errorState && (
              <View style={styles.errorCard}>
                <View style={styles.errorHeaderRow}>
                  <Ionicons
                    name={errorState.isFaceRejection ? 'alert-circle' : 'cloud-offline'}
                    size={20}
                    color="#FCA5A5"
                  />
                  <Text style={styles.errorTitle}>{errorState.title}</Text>
                </View>
                <Text style={styles.errorMessage}>{errorState.message}</Text>
                {errorState.isFaceRejection && (
                  <Text style={styles.errorHint}>
                    Mẹo: Đứng trước nguồn sáng đều, bỏ kính/khẩu trang, giữ chắc tay hoặc chuyển sang Camera sau.
                  </Text>
                )}
              </View>
            )}
          </View>
        </ScrollView>

        {/* Bottom Action Controls */}
        <View style={styles.bottomControls}>
          {stage === 'capture' && (
            <>
              <TouchableOpacity
                style={styles.primaryCaptureBtn}
                onPress={handleCapturePhoto}
                disabled={isProcessingPhoto}
                activeOpacity={0.85}
              >
                <Ionicons name="camera" size={22} color="#0F172A" />
                <Text style={styles.primaryCaptureBtnText}>
                  {Platform.OS === 'web'
                    ? isWebCameraActive
                      ? 'Chụp ảnh khuôn mặt ngay'
                      : 'Chọn ảnh khuôn mặt từ máy'
                    : !camPermission?.granted
                    ? 'Cấp quyền mở Camera gốc'
                    : isNativeCameraReady
                    ? 'Chụp ảnh khuôn mặt ngay'
                    : 'Đang khởi động Camera gốc...'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={handlePickFromGallery}
                disabled={isProcessingPhoto}
                activeOpacity={0.8}
              >
                <Ionicons name="images-outline" size={18} color="#FFFFFF" />
                <Text style={styles.secondaryActionBtnText}>
                  Chọn ảnh chân dung rõ nét từ thư viện
                </Text>
              </TouchableOpacity>
            </>
          )}

          {stage === 'preview' && (
            <View style={styles.previewActionRow}>
              <TouchableOpacity
                style={styles.retakeBtn}
                onPress={handleRetakePhoto}
                activeOpacity={0.8}
              >
                <Ionicons name="refresh-outline" size={18} color="#FFFFFF" />
                <Text style={styles.retakeBtnText}>Chụp lại</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.analyzeNowBtn}
                onPress={handleStartAnalysis}
                activeOpacity={0.85}
              >
                <Ionicons name="sparkles" size={18} color="#0F172A" />
                <Text style={styles.analyzeNowBtnText}>Phân tích ngay</Text>
              </TouchableOpacity>
            </View>
          )}

          {stage === 'analyzing' && (
            <View style={styles.analyzingFooterNote}>
              <Text style={styles.analyzingFooterText}>
                Đang đọc trực tiếp hình ảnh khuôn mặt thật để chấm điểm 7 chỉ số da...
              </Text>
            </View>
          )}

          {stage === 'error' && errorState && (
            <View style={styles.errorActionCol}>
              {errorState.retryable && capturedPhoto ? (
                <TouchableOpacity
                  style={styles.primaryCaptureBtn}
                  onPress={handleStartAnalysis}
                  activeOpacity={0.85}
                >
                  <Ionicons name="refresh" size={20} color="#0F172A" />
                  <Text style={styles.primaryCaptureBtnText}>Thử phân tích lại</Text>
                </TouchableOpacity>
              ) : null}

              <View style={styles.previewActionRow}>
                <TouchableOpacity
                  style={styles.retakeBtn}
                  onPress={handleRetakePhoto}
                  activeOpacity={0.8}
                >
                  <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.retakeBtnText}>Chụp lại ảnh rõ nét</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.retakeBtn}
                  onPress={handlePickFromGallery}
                  activeOpacity={0.8}
                >
                  <Ionicons name="images-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.retakeBtnText}>Chọn ảnh khác</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
};

const FRAME_SIZE = Math.min(SCREEN_WIDTH - 48, 340);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.darkCanvas,
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchCamBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(85,219,186,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(85,219,186,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: borderRadius.full,
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  headerBadgeText: {
    color: colors.text.white,
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
  },
  stageScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  guidanceBanner: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(85,219,186,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(85,219,186,0.28)',
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: spacing.sm,
  },
  guidanceText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#D1FAE5',
  },
  guidanceHighlight: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cameraSelectorRow: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: borderRadius.full,
    padding: 4,
    marginBottom: spacing.md,
    gap: 4,
  },
  cameraOptionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: borderRadius.full,
    gap: 6,
  },
  cameraOptionPillActive: {
    backgroundColor: colors.primary,
  },
  cameraOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  cameraOptionTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  scannerStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinderBox: {
    width: FRAME_SIZE,
    height: Math.round(FRAME_SIZE * 1.18),
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: colors.background.darkSurface,
    borderWidth: 1.5,
    borderColor: 'rgba(85,219,186,0.35)',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewfinderBoxPreview: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  viewfinderBoxError: {
    borderColor: colors.status.errorLight,
    borderWidth: 2,
  },
  capturedImage: {
    width: '100%',
    height: '100%',
  },
  mobileCameraPlaceholder: {
    flex: 1,
    paddingHorizontal: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraIconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: 'rgba(85,219,186,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(85,219,186,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  placeholderTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  placeholderSub: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  ovalOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceOval: {
    width: FRAME_SIZE * 0.68,
    height: FRAME_SIZE * 0.88,
    borderRadius: FRAME_SIZE * 0.44,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(85,219,186,0.7)',
  },
  scanLaser: {
    position: 'absolute',
    top: 32,
    left: 16,
    right: 16,
    height: 3,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOpacity: 0.9,
    shadowRadius: 12,
    elevation: 6,
  },
  corner: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderColor: colors.primary,
  },
  topLeft: {
    top: 14,
    left: 14,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 8,
  },
  topRight: {
    top: 14,
    right: 14,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 8,
  },
  bottomLeft: {
    bottom: 14,
    left: 14,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 8,
  },
  bottomRight: {
    bottom: 14,
    right: 14,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  photoMetaBadge: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(10,16,25,0.82)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(85,219,186,0.4)',
  },
  photoMetaText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '600',
  },
  rawOverlayTopRow: {
    position: 'absolute',
    top: 16,
    left: 42,
    right: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 5,
  },
  rawBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10,16,25,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(85,219,186,0.45)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  rawBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#55DBBA',
  },
  rawBadgeText: {
    color: '#E6FDF8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  torchBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(10,16,25,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  torchBtnActive: {
    backgroundColor: '#FDE047',
    borderColor: '#FACC15',
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(10,16,25,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  processingText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  previewChecklist: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: borderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  previewChecklistText: {
    flex: 1,
    color: '#CBD5E1',
    fontSize: 12.5,
    lineHeight: 18,
  },
  analyzingBox: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 16,
    backgroundColor: 'rgba(85,219,186,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(85,219,186,0.35)',
    borderRadius: borderRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  analyzingText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  errorCard: {
    width: '100%',
    maxWidth: 400,
    marginTop: 14,
    backgroundColor: 'rgba(239,68,68,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.45)',
    borderRadius: borderRadius.lg,
    padding: 14,
    gap: 6,
  },
  errorHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorTitle: {
    color: '#FECACA',
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  errorMessage: {
    color: '#FEE2E2',
    fontSize: 13,
    lineHeight: 19,
  },
  errorHint: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  bottomControls: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: 10,
    alignItems: 'center',
  },
  primaryCaptureBtn: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.primary,
    paddingVertical: 15,
    borderRadius: borderRadius.full,
  },
  primaryCaptureBtnText: {
    color: colors.text.slateDark,
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingVertical: 13,
    borderRadius: borderRadius.full,
  },
  secondaryActionBtnText: {
    color: colors.text.white,
    fontSize: 13.5,
    fontWeight: '600',
  },
  previewActionRow: {
    width: '100%',
    maxWidth: 400,
    flexDirection: 'row',
    gap: 10,
  },
  retakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingVertical: 14,
    borderRadius: borderRadius.full,
  },
  retakeBtnText: {
    color: colors.text.white,
    fontSize: 14,
    fontWeight: '600',
  },
  analyzeNowBtn: {
    flex: 1.35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: borderRadius.full,
  },
  analyzeNowBtnText: {
    color: colors.text.slateDark,
    fontSize: 15,
    fontWeight: '700',
  },
  errorActionCol: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  analyzingFooterNote: {
    paddingVertical: 10,
  },
  analyzingFooterText: {
    color: '#94A3B8',
    fontSize: 12.5,
    textAlign: 'center',
  },
});
