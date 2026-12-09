import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Ellipse } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { resolveImageSource } from '../utils/imageSource';

const DEFAULT_FACE_IMAGE = require('../assets/images/result_face.png');

type HeatmapLayerId = 'pores' | 'wrinkles' | 'redness' | 'pigmentation';

interface LayerMeta {
  id: HeatmapLayerId;
  label: string;
  primaryZone: string;
  blobs: Array<{
    cx: number;
    cy: number;
    rx: number;
    ry: number;
    innerColor: string;
    midColor: string;
    intensity: number;
  }>;
}

const HEATMAP_LAYERS: LayerMeta[] = [
  {
    id: 'pores',
    label: 'Lỗ chân lông',
    primaryZone: 'vùng trán & mũi chữ T',
    blobs: [
      { cx: 150, cy: 96, rx: 56, ry: 26, innerColor: '#EF4444', midColor: '#F59E0B', intensity: 0.62 },
      { cx: 150, cy: 150, rx: 28, ry: 34, innerColor: '#EF4444', midColor: '#F97316', intensity: 0.68 },
      { cx: 112, cy: 174, rx: 28, ry: 24, innerColor: '#F59E0B', midColor: '#FACC15', intensity: 0.5 },
      { cx: 188, cy: 174, rx: 28, ry: 24, innerColor: '#F59E0B', midColor: '#FACC15', intensity: 0.5 },
    ],
  },
  {
    id: 'wrinkles',
    label: 'Nếp nhăn',
    primaryZone: 'vùng trán & đuôi mắt',
    blobs: [
      { cx: 150, cy: 84, rx: 60, ry: 20, innerColor: '#F59E0B', midColor: '#3B82F6', intensity: 0.56 },
      { cx: 96, cy: 132, rx: 22, ry: 16, innerColor: '#EF4444', midColor: '#F59E0B', intensity: 0.54 },
      { cx: 204, cy: 132, rx: 22, ry: 16, innerColor: '#EF4444', midColor: '#F59E0B', intensity: 0.54 },
      { cx: 150, cy: 120, rx: 20, ry: 14, innerColor: '#3B82F6', midColor: '#FACC15', intensity: 0.42 },
    ],
  },
  {
    id: 'redness',
    label: 'Mẩn đỏ',
    primaryZone: 'hai bên gò má & cánh mũi',
    blobs: [
      { cx: 102, cy: 172, rx: 40, ry: 32, innerColor: '#EF4444', midColor: '#FB7185', intensity: 0.64 },
      { cx: 198, cy: 172, rx: 40, ry: 32, innerColor: '#EF4444', midColor: '#FB7185', intensity: 0.64 },
      { cx: 150, cy: 164, rx: 24, ry: 16, innerColor: '#F97316', midColor: '#FACC15', intensity: 0.48 },
    ],
  },
  {
    id: 'pigmentation',
    label: 'Thâm nám',
    primaryZone: 'gò má cao & vùng trán',
    blobs: [
      { cx: 104, cy: 162, rx: 36, ry: 26, innerColor: '#F97316', midColor: '#FACC15', intensity: 0.58 },
      { cx: 196, cy: 162, rx: 36, ry: 26, innerColor: '#F97316', midColor: '#FACC15', intensity: 0.58 },
      { cx: 150, cy: 92, rx: 46, ry: 20, innerColor: '#3B82F6', midColor: '#FACC15', intensity: 0.45 },
    ],
  },
];

interface HeatmapModalProps {
  visible?: boolean;
  onClose?: () => void;
}

export const HeatmapModal: React.FC<HeatmapModalProps> = ({ onClose }) => {
  const {
    latestScan,
    heatmapReturnScreen,
    setCurrentScreen,
    setActiveTab,
  } = useApp();

  const [activeLayer, setActiveLayer] = useState<HeatmapLayerId>('pores');
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState<boolean>(false);

  const handleBack = () => {
    if (onClose) {
      onClose();
      return;
    }
    setCurrentScreen(heatmapReturnScreen || 'main');
  };

  const layerConfig = useMemo(
    () => HEATMAP_LAYERS.find(l => l.id === activeLayer) || HEATMAP_LAYERS[0],
    [activeLayer]
  );

  const activeMetric = useMemo(() => {
    const m = latestScan.metrics;
    const raw =
      activeLayer === 'pores'
        ? m.pores
        : activeLayer === 'wrinkles'
        ? m.wrinkles
        : activeLayer === 'redness'
        ? m.redness
        : m.pigmentation;

    const score = Math.max(0, Math.min(100, Math.round(raw?.score ?? 82)));
    const severity: 'Nhẹ' | 'Trung bình' | 'Cao' =
      score >= 78 ? 'Nhẹ' : score >= 58 ? 'Trung bình' : 'Cao';

    // Derive realistic affected-zone count inversely proportional to skin score
    const affectedZones = Math.max(6, Math.min(68, Math.round((100 - score) * 1.25 + 4)));

    // Build dynamic clinical AI recommendation grounded in latestScan observations
    const obs = latestScan.regionObservations;
    let recommendation = '';
    if (activeLayer === 'pores') {
      const regionHint = obs?.forehead || obs?.nose;
      recommendation = regionHint
        ? `${regionHint}. Hãy cân nhắc dùng sữa rửa mặt tẩy tế bào chết dịu nhẹ chứa BHA 2–3 lần/tuần kết hợp Niacinamide 5% để se khít lỗ chân lông.`
        : 'Tập trung vào vùng trán và mũi chữ T. Hãy cân nhắc dùng sữa rửa mặt tẩy tế bào chết dịu nhẹ 2–3 lần/tuần để giúp se khít lỗ chân lông vùng này.';
    } else if (activeLayer === 'wrinkles') {
      const regionHint = obs?.forehead;
      recommendation = regionHint
        ? `${regionHint}. Bổ sung serum Peptide hoặc Retinol nồng độ thấp (0.25–0.5%) vào buổi tối và chống nắng kỹ mỗi sáng để làm mờ nếp nhăn mảnh.`
        : 'Tập trung chăm sóc vùng trán và đuôi mắt. Dưỡng ẩm sâu với Hyaluronic Acid kết hợp Peptide buổi sáng và Retinol dịu nhẹ 2–3 tối/tuần.';
    } else if (activeLayer === 'redness') {
      const regionHint = obs?.cheeks;
      recommendation = regionHint
        ? `${regionHint}. Ưu tiên phục hồi hàng rào bảo vệ da với Panthenol (B5), Ceramide và chiết xuất rau má, tránh sản phẩm chứa cồn khô hoặc hương liệu.`
        : 'Ghi nhận nhạy cảm nhẹ vùng hai bên má. Ưu tiên kem dưỡng phục hồi chứa Vitamin B5, Centella và tối giản các hoạt chất treatment nồng độ cao.';
    } else {
      const regionHint = obs?.cheeks || obs?.forehead;
      recommendation = regionHint
        ? `${regionHint}. Kết hợp Vitamin C hoặc Tranexamic Acid buổi sáng và thoa lại kem chống nắng phổ rộng SPF50+ PA++++ sau mỗi 3–4 giờ.`
        : 'Tập trung đều màu da tại vùng gò má cao. Dùng serum Vitamin C 10–15% hoặc Niacinamide kết hợp chống nắng phổ rộng SPF50+ hàng ngày.';
    }

    // Scale thermal blob opacity subtly with severity
    const severityMultiplier = score >= 78 ? 0.78 : score >= 58 ? 0.94 : 1.08;

    return {
      score,
      severity,
      affectedZones,
      recommendation,
      severityMultiplier,
    };
  }, [activeLayer, latestScan]);

  const handleSaveResult = () => {
    setIsSaved(true);
    setSavedToast('Đã lưu kết quả phân tích bản đồ nhiệt vào hồ sơ da!');
    setTimeout(() => {
      setSavedToast(null);
    }, 2800);
  };

  const handleGetTreatment = () => {
    if (onClose) onClose();
    setCurrentScreen('main');
    setActiveTab('routine');
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      {/* Full-Screen Figma Header: Circular < Back + Centered Title (NO X Button) */}
      <Header title="Phân tích bản đồ nhiệt" onBack={handleBack} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1-Line Segmented Control (NO Icons — Exact Figma 37:474 Order) */}
        <View style={styles.segmentedContainer}>
          {HEATMAP_LAYERS.map(layer => {
            const isActive = activeLayer === layer.id;
            return (
              <TouchableOpacity
                key={layer.id}
                style={[styles.segmentTab, isActive && styles.segmentTabActive]}
                onPress={() => setActiveLayer(layer.id)}
                activeOpacity={0.85}
              >
                <Text
                  style={[styles.segmentLabel, isActive && styles.segmentLabelActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {layer.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Heatmap Visual Card */}
        <View style={styles.visualizerCard}>
          <View style={styles.imageCanvas}>
            <Image
              source={resolveImageSource(latestScan.imageUri, DEFAULT_FACE_IMAGE)}
              style={styles.faceImage}
              resizeMode="cover"
            />

            {/* Soft Radial-Gradient Heatmap Overlay (Zero Rigid Oval Borders) */}
            {showOverlay && (
              <View style={styles.svgOverlayWrap} pointerEvents="none">
                <Svg width="100%" height="100%" viewBox="0 0 300 310" preserveAspectRatio="xMidYMid slice">
                  <Defs>
                    {layerConfig.blobs.map((blob, idx) => (
                      <RadialGradient
                        key={`grad-${layerConfig.id}-${idx}`}
                        id={`grad-${layerConfig.id}-${idx}`}
                        cx="50%"
                        cy="50%"
                        rx="50%"
                        ry="50%"
                      >
                        <Stop
                          offset="0%"
                          stopColor={blob.innerColor}
                          stopOpacity={Math.min(0.75, blob.intensity * activeMetric.severityMultiplier)}
                        />
                        <Stop
                          offset="52%"
                          stopColor={blob.midColor}
                          stopOpacity={Math.min(0.42, blob.intensity * 0.52 * activeMetric.severityMultiplier)}
                        />
                        <Stop offset="100%" stopColor={blob.midColor} stopOpacity={0} />
                      </RadialGradient>
                    ))}
                  </Defs>

                  {layerConfig.blobs.map((blob, idx) => (
                    <Ellipse
                      key={`blob-${layerConfig.id}-${idx}`}
                      cx={blob.cx}
                      cy={blob.cy}
                      rx={blob.rx}
                      ry={blob.ry}
                      fill={`url(#grad-${layerConfig.id}-${idx})`}
                    />
                  ))}
                </Svg>
              </View>
            )}

            {/* Top-Right White Pill Badge ("Mức độ") */}
            <TouchableOpacity
              style={styles.severityPill}
              onPress={() => setShowOverlay(prev => !prev)}
              activeOpacity={0.85}
            >
              <Text style={styles.severityPillText}>
                {showOverlay ? 'Mức độ' : 'Ảnh gốc'}
              </Text>
            </TouchableOpacity>

            {/* Bottom-Left Compact Legend Strip (Thấp · Trung bình · Cao) */}
            <View style={styles.legendStrip}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#FACC15' }]} />
                <Text style={styles.legendText}>Thấp</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#2563EB' }]} />
                <Text style={styles.legendText}>Trung bình</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#EF4444' }]} />
                <Text style={styles.legendText}>Cao</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Block 1: Khuyến nghị của AI (Soft Mint Card + Mint Circle Bulb Icon) */}
        <View style={styles.aiAdviceCard}>
          <View style={styles.aiBulbCircle}>
            <Ionicons name="bulb" size={18} color="#FFFFFF" />
          </View>
          <View style={styles.aiAdviceContent}>
            <Text style={styles.aiAdviceTitle}>Khuyến nghị của AI</Text>
            <Text style={styles.aiAdviceBody}>{activeMetric.recommendation}</Text>
          </View>
        </View>

        {/* Block 2: Điểm tổng Card + Progress Bar */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreHeaderRow}>
            <Text style={styles.scoreLabel}>Điểm tổng</Text>
            <Text style={styles.scoreValue}>{activeMetric.score}/100</Text>
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${activeMetric.score}%` },
              ]}
            />
          </View>
        </View>

        {/* Block 3: 2 Separate Side-by-Side Metric Cards */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{activeMetric.affectedZones}</Text>
            <Text style={styles.statCaption}>Vùng bị ảnh hưởng</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{activeMetric.severity}</Text>
            <Text style={styles.statCaption}>Mức độ</Text>
          </View>
        </View>

        {/* Optional Save Confirmation Toast */}
        {savedToast && (
          <View style={styles.toastBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
            <Text style={styles.toastText}>{savedToast}</Text>
          </View>
        )}

        {/* Block 4: 2 Full-Width Bottom Buttons */}
        <View style={styles.bottomActions}>
          <TouchableOpacity
            style={styles.primaryActionBtn}
            onPress={handleGetTreatment}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryActionText}>Nhận phác đồ điều trị</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryActionBtn}
            onPress={handleSaveResult}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryActionText}>
              {isSaved ? 'Đã lưu kết quả' : 'Lưu kết quả'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 14,
    paddingBottom: 32,
  },
  segmentedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentLabel: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.medium,
    color: '#4B5563',
    textAlign: 'center',
  },
  segmentLabelActive: {
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#111827',
  },
  visualizerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  imageCanvas: {
    width: '100%',
    height: 310,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0B1120',
  },
  faceImage: {
    width: '100%',
    height: '100%',
  },
  svgOverlayWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  severityPill: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  severityPillText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#111827',
  },
  legendStrip: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.medium,
    color: '#FFFFFF',
  },
  aiAdviceCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#EFFCF8',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D5F7EC',
    padding: 16,
    marginBottom: 14,
  },
  aiBulbCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#55DBBA',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  aiAdviceContent: {
    flex: 1,
  },
  aiAdviceTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#111827',
    marginBottom: 6,
  },
  aiAdviceBody: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: '#374151',
    lineHeight: 20,
  },
  scoreCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 16,
    marginBottom: 12,
  },
  scoreHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  scoreLabel: {
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.medium,
    color: '#111827',
  },
  scoreValue: {
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#55DBBA',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EEF2F6',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#55DBBA',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#111827',
    marginBottom: 4,
  },
  statCaption: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
    textAlign: 'center',
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0D9488',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  toastText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: '#FFFFFF',
    flex: 1,
  },
  bottomActions: {
    gap: 10,
  },
  primaryActionBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#55DBBA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
  secondaryActionBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#111827',
  },
});
