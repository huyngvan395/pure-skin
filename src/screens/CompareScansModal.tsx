import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';
import { resolveImageSource } from '../utils/imageSource';

const DEFAULT_FACE_IMAGE = require('../assets/images/result_face.png');

interface MetricComparisonItem {
  id: string;
  label: string;
  shortLabel: string;
  oldVal: number;
  newVal: number;
  unit: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
}

export const CompareScansModal: React.FC = () => {
  const { setCurrentScreen, scanHistory, latestScan } = useApp();
  const [activeTab, setActiveTab] = useState<'sideBySide' | 'delta'>('sideBySide');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const currentScan = scanHistory[0] || latestScan;
  const [selectedOldIdx, setSelectedOldIdx] = useState<number>(
    scanHistory.length > 1 ? 1 : 0
  );
  const previousScan = scanHistory[selectedOldIdx] || currentScan;

  const scoreDiff = currentScan.overallScore - previousScan.overallScore;
  const pctChange =
    previousScan.overallScore > 0
      ? Math.round((scoreDiff / previousScan.overallScore) * 100)
      : 0;

  // 5 synced core metrics (identical order & labels to Figma 37:774)
  const coreMetrics: MetricComparisonItem[] = [
    {
      id: 'hydration',
      label: 'Độ ẩm',
      shortLabel: 'Độ ẩm',
      oldVal: previousScan.metrics.hydration.score,
      newVal: currentScan.metrics.hydration.score,
      unit: '%',
      icon: 'water-outline',
      iconBg: '#EFF6FF',
      iconColor: '#2563EB',
    },
    {
      id: 'pores',
      label: 'Lỗ chân lông',
      shortLabel: 'Lỗ chân\nlông',
      oldVal: previousScan.metrics.pores.score,
      newVal: currentScan.metrics.pores.score,
      unit: '%',
      icon: 'grid-outline',
      iconBg: '#FFF7ED',
      iconColor: '#EA580C',
    },
    {
      id: 'redness',
      label: 'Độ dịu da',
      shortLabel: 'Độ dịu\nda',
      oldVal: previousScan.metrics.redness?.score ?? 78,
      newVal: currentScan.metrics.redness?.score ?? 80,
      unit: '%',
      icon: 'flame-outline',
      iconBg: '#FEF2F2',
      iconColor: '#DC2626',
    },
    {
      id: 'elasticity',
      label: 'Độ đàn hồi',
      shortLabel: 'Đàn hồi',
      oldVal: previousScan.metrics.elasticity.score,
      newVal: currentScan.metrics.elasticity.score,
      unit: '%',
      icon: 'pulse-outline',
      iconBg: '#F3E8FF',
      iconColor: '#7E22CE',
    },
    {
      id: 'overall',
      label: 'Tổng thể',
      shortLabel: 'Tổng thể',
      oldVal: previousScan.overallScore,
      newVal: currentScan.overallScore,
      unit: 'đ',
      icon: 'shield-checkmark-outline',
      iconBg: '#E6FAF5',
      iconColor: '#0F766E',
    },
  ];

  // Extended 7+ metrics for "Chỉ số thay đổi" tab
  const allMetrics: MetricComparisonItem[] = [
    ...coreMetrics,
    {
      id: 'pigmentation',
      label: 'Sắc tố & Đều màu',
      shortLabel: 'Sắc tố',
      oldVal: previousScan.metrics.pigmentation.score,
      newVal: currentScan.metrics.pigmentation.score,
      unit: '%',
      icon: 'color-palette-outline',
      iconBg: '#FEF9C3',
      iconColor: '#CA8A04',
    },
    {
      id: 'wrinkles',
      label: 'Độ mịn & Nếp nhăn',
      shortLabel: 'Nếp nhăn',
      oldVal: previousScan.metrics.wrinkles?.score ?? 80,
      newVal: currentScan.metrics.wrinkles?.score ?? 82,
      unit: '%',
      icon: 'sparkles-outline',
      iconBg: '#ECFDF5',
      iconColor: '#059669',
    },
    {
      id: 'uvDamage',
      label: 'Chống tổn thương UV',
      shortLabel: 'Tia UV',
      oldVal: previousScan.metrics.uvDamage?.score ?? 75,
      newVal: currentScan.metrics.uvDamage?.score ?? 78,
      unit: '%',
      icon: 'sunny-outline',
      iconBg: '#FFFBEB',
      iconColor: '#D97706',
    },
  ];

  const formatDelta = (diff: number, unit = '%') => {
    const sign = diff > 0 ? '+' : '';
    return `${sign}${diff}${unit}`;
  };

  const getDeltaColor = (diff: number) => {
    if (diff > 0) return '#059669';
    if (diff < 0) return '#DC2626';
    return '#6B7280';
  };

  const handleSaveReport = () => {
    setSavedNotice('Đã lưu báo cáo so sánh tiến trình da vào hồ sơ!');
    setTimeout(() => setSavedNotice(null), 3000);
  };

  // SVG Vertical Grouped Bar Chart geometry
  const chartW = 304;
  const chartH = 166;
  const padLeft = 28;
  const padRight = 8;
  const padTop = 20;
  const padBottom = 34;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const yTicks = [0, 25, 50, 75, 100];

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setCurrentScreen('main')}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>So sánh các lần quét</Text>
        <TouchableOpacity
          style={styles.scanNewBtn}
          onPress={() => setCurrentScreen('camera_scan')}
        >
          <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
          <Text style={styles.scanNewText}>Quét thêm</Text>
        </TouchableOpacity>
      </View>

      {savedNotice && (
        <View style={styles.savedToast}>
          <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
          <Text style={styles.savedToastText}>{savedNotice}</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {scanHistory.length === 0 ? (
          <Card style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="git-compare-outline" size={38} color={colors.primaryDark} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có ảnh quét để đối chiếu</Text>
            <Text style={styles.emptyBody}>
              Hãy thực hiện ít nhất 1-2 lần quét khuôn mặt thật để hệ thống đối chiếu sự thay đổi của 7 chỉ số da theo thời gian.
            </Text>
            <Button
              title="Quét khuôn mặt thật ngay"
              size="lg"
              onPress={() => setCurrentScreen('camera_scan')}
              style={{ width: '100%' }}
            />
          </Card>
        ) : (
          <>
            {/* Segmented Toggle */}
            <View style={styles.tabToggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, activeTab === 'sideBySide' && styles.toggleBtnActive]}
                onPress={() => setActiveTab('sideBySide')}
              >
                <Text
                  style={[
                    styles.toggleBtnText,
                    activeTab === 'sideBySide' && styles.toggleBtnTextActive,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  Hình ảnh trực quan
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, activeTab === 'delta' && styles.toggleBtnActive]}
                onPress={() => setActiveTab('delta')}
              >
                <Text
                  style={[
                    styles.toggleBtnText,
                    activeTab === 'delta' && styles.toggleBtnTextActive,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  Chỉ số thay đổi
                </Text>
              </TouchableOpacity>
            </View>

            {/* Baseline Scan Selector */}
            {scanHistory.length > 1 ? (
              <View style={styles.selectorSection}>
                <Text style={styles.selectorLabel}>Chọn mốc quét trước để đối chiếu:</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.selectorRow}
                >
                  {scanHistory.slice(1).map((scan, idx) => {
                    const actualIdx = idx + 1;
                    const isSelected = selectedOldIdx === actualIdx;
                    return (
                      <TouchableOpacity
                        key={scan.id}
                        style={[
                          styles.selectorChip,
                          isSelected && styles.selectorChipActive,
                        ]}
                        onPress={() => setSelectedOldIdx(actualIdx)}
                      >
                        <Text
                          style={[
                            styles.selectorChipText,
                            isSelected && styles.selectorChipTextActive,
                          ]}
                        >
                          {scan.date} {scan.time} ({scan.overallScore}đ)
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            ) : (
              <View style={styles.singleScanNotice}>
                <Ionicons name="information-circle-outline" size={18} color="#0D9488" />
                <Text style={styles.singleScanNoticeText}>
                  Bạn hiện có 1 lần quét khuôn mặt. Hãy nhấn &ldquo;Quét thêm&rdquo; để tạo mốc so sánh Trước / Sau!
                </Text>
              </View>
            )}

            {activeTab === 'sideBySide' ? (
              <>
                {/* Visual Comparison Card (Synced with Figma 37:774) */}
                <Card style={styles.visualCard}>
                  <Text style={styles.visualCardTitle}>So sánh trực quan</Text>

                  <View style={styles.compareImagesRow}>
                    <View style={styles.imageBox}>
                      <Image
                        source={resolveImageSource(previousScan.imageUri, DEFAULT_FACE_IMAGE)}
                        style={styles.facePhoto}
                        resizeMode="cover"
                      />
                      <View style={styles.labelTag}>
                        <Text style={styles.tagText} numberOfLines={1}>
                          {scanHistory.length > 1
                            ? `${previousScan.date} ${previousScan.time}`
                            : 'Mốc ban đầu'}
                        </Text>
                      </View>
                      <Text style={styles.photoScore}>Điểm: {previousScan.overallScore}</Text>
                    </View>

                    <View style={styles.dividerArrow}>
                      <Ionicons name="arrow-forward" size={18} color={colors.primaryDark} />
                    </View>

                    <View style={styles.imageBox}>
                      <Image
                        source={resolveImageSource(currentScan.imageUri, DEFAULT_FACE_IMAGE)}
                        style={styles.facePhoto}
                        resizeMode="cover"
                      />
                      <View style={[styles.labelTag, { backgroundColor: colors.primary }]}>
                        <Text style={[styles.tagText, { color: '#FFFFFF' }]} numberOfLines={1}>
                          Mới nhất ({currentScan.time})
                        </Text>
                      </View>
                      <Text style={[styles.photoScore, { color: colors.primaryDark }]}>
                        Điểm: {currentScan.overallScore}
                      </Text>
                    </View>
                  </View>

                  {/* Summary Delta Pill */}
                  <View
                    style={[
                      styles.improveBanner,
                      scoreDiff < 0 && styles.improveBannerDown,
                    ]}
                  >
                    <View
                      style={[
                        styles.improveIconCircle,
                        scoreDiff < 0 && { backgroundColor: '#FEE2E2' },
                      ]}
                    >
                      <Ionicons
                        name={scoreDiff >= 0 ? 'arrow-up' : 'arrow-down'}
                        size={16}
                        color={scoreDiff >= 0 ? '#059669' : '#DC2626'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.improveTitle,
                          scoreDiff < 0 && { color: '#DC2626' },
                        ]}
                      >
                        {formatDelta(scoreDiff, ' điểm')}{' '}
                        {scoreDiff >= 0 ? 'cải thiện' : 'biến động'}
                      </Text>
                      <Text style={styles.improveSub}>
                        Sức khỏe làn da {pctChange >= 0 ? `tốt hơn ${pctChange}%` : `giảm ${Math.abs(pctChange)}%`} so với mốc trước
                      </Text>
                    </View>
                  </View>
                </Card>

                {/* SVG 5-Bar Chart Card: Biến động điểm số (Synced with Figma 37:774) */}
                <Card style={styles.chartCard}>
                  <View style={styles.chartHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionCardTitle}>Biến động điểm số</Text>
                      <Text style={styles.sectionCardSub}>
                        Theo dõi tiến trình sức khỏe làn da
                      </Text>
                    </View>
                    <View style={styles.legendWrap}>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: '#CBD5E1' }]} />
                        <Text style={styles.legendText}>Trước</Text>
                      </View>
                      <View style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
                        <Text style={styles.legendText}>Mới</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.svgChartBox}>
                    <Svg
                      width="100%"
                      height={chartH}
                      viewBox={`0 0 ${chartW} ${chartH}`}
                    >
                      {/* Horizontal gridlines + Y labels */}
                      {yTicks.map(tick => {
                        const y = padTop + plotH - (tick / 100) * plotH;
                        return (
                          <React.Fragment key={tick}>
                            <Line
                              x1={padLeft}
                              y1={y}
                              x2={chartW - padRight}
                              y2={y}
                              stroke={tick === 0 ? '#D1D5DB' : '#F1F5F9'}
                              strokeWidth={1}
                            />
                            <SvgText
                              x={padLeft - 6}
                              y={y + 3.5}
                              fontSize={9.5}
                              fill="#9CA3AF"
                              textAnchor="end"
                            >
                              {tick}
                            </SvgText>
                          </React.Fragment>
                        );
                      })}

                      {/* 5 Paired Bars (Before vs Latest) */}
                      {coreMetrics.map((m, i) => {
                        const groupW = plotW / coreMetrics.length;
                        const cx = padLeft + groupW * i + groupW / 2;
                        const barW = 14;
                        const gap = 3;
                        const oldH = Math.max(4, (Math.min(100, m.oldVal) / 100) * plotH);
                        const newH = Math.max(4, (Math.min(100, m.newVal) / 100) * plotH);
                        const oldY = padTop + plotH - oldH;
                        const newY = padTop + plotH - newH;
                        const topY = Math.min(oldY, newY);
                        const diff = m.newVal - m.oldVal;
                        const labelLines = m.shortLabel.split('\n');

                        return (
                          <React.Fragment key={m.id}>
                            <Rect
                              x={cx - barW - gap / 2}
                              y={oldY}
                              width={barW}
                              height={oldH}
                              rx={4}
                              fill="#CBD5E1"
                            />
                            <Rect
                              x={cx + gap / 2}
                              y={newY}
                              width={barW}
                              height={newH}
                              rx={4}
                              fill={colors.primary}
                            />
                            <SvgText
                              x={cx}
                              y={Math.max(11, topY - 5)}
                              fontSize={9}
                              fontWeight="700"
                              fill={getDeltaColor(diff)}
                              textAnchor="middle"
                            >
                              {formatDelta(diff, m.unit)}
                            </SvgText>
                            {labelLines.map((line, lineIdx) => (
                              <SvgText
                                key={lineIdx}
                                x={cx}
                                y={padTop + plotH + 14 + lineIdx * 11}
                                fontSize={9.5}
                                fontWeight="500"
                                fill="#4B5563"
                                textAnchor="middle"
                              >
                                {line}
                              </SvgText>
                            ))}
                          </React.Fragment>
                        );
                      })}
                    </Svg>
                  </View>
                </Card>

                {/* Detailed Metrics List (Synced 5 Core Metrics with Figma 37:774) */}
                <Text style={styles.sectionHeading}>Chỉ số chi tiết</Text>
                <View style={styles.detailList}>
                  {coreMetrics.map(m => {
                    const diff = m.newVal - m.oldVal;
                    const deltaColor = getDeltaColor(diff);
                    return (
                      <View key={m.id} style={styles.metricRowCard}>
                        <View style={[styles.metricIconBox, { backgroundColor: m.iconBg }]}>
                          <Ionicons name={m.icon} size={18} color={m.iconColor} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.metricRowTitle}>{m.label}</Text>
                          <Text style={styles.metricRowSub}>
                            {m.oldVal}
                            {m.unit} →{' '}
                            <Text style={{ fontWeight: '700', color: colors.text.primary }}>
                              {m.newVal}
                              {m.unit}
                            </Text>
                          </Text>
                        </View>
                        <View style={styles.metricDeltaRight}>
                          <Text style={[styles.metricDeltaText, { color: deltaColor }]}>
                            {formatDelta(diff, m.unit)}
                          </Text>
                          <View style={[styles.metricDeltaDot, { backgroundColor: deltaColor }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </>
            ) : (
              /* Tab 2: Detailed 7+ Metrics Bar & Delta Comparison */
              <Card style={styles.detailedCompareCard}>
                <Text style={styles.sectionCardTitle}>Chỉ số chi tiết (7 chỉ số da)</Text>
                <Text style={[styles.sectionCardSub, { marginBottom: 16 }]}>
                  Đối chiếu giá trị mốc trước và lần quét mới nhất
                </Text>

                {allMetrics.map(row => {
                  const diff = row.newVal - row.oldVal;
                  const deltaColor = getDeltaColor(diff);
                  return (
                    <View key={row.id} style={styles.barGroup}>
                      <View style={styles.barHeaderRow}>
                        <View style={styles.barTitleWrap}>
                          <View style={[styles.miniDotIcon, { backgroundColor: row.iconBg }]}>
                            <Ionicons name={row.icon} size={13} color={row.iconColor} />
                          </View>
                          <Text style={styles.barLabel}>{row.label}</Text>
                        </View>
                        <View style={styles.barValRight}>
                          <Text style={styles.barValuesText}>
                            {row.oldVal}
                            {row.unit} →{' '}
                            <Text style={{ color: colors.text.primary, fontWeight: '700' }}>
                              {row.newVal}
                              {row.unit}
                            </Text>
                          </Text>
                          <View
                            style={[
                              styles.deltaPillSmall,
                              {
                                backgroundColor:
                                  diff > 0 ? '#ECFDF5' : diff < 0 ? '#FEF2F2' : '#F3F4F6',
                              },
                            ]}
                          >
                            <Text style={[styles.deltaPillSmallText, { color: deltaColor }]}>
                              {formatDelta(diff, row.unit)}
                            </Text>
                          </View>
                        </View>
                      </View>
                      <View style={styles.barTrack}>
                        <View style={[styles.barOld, { width: `${Math.min(100, row.oldVal)}%` }]} />
                        <View style={[styles.barNew, { width: `${Math.min(100, row.newVal)}%` }]} />
                      </View>
                    </View>
                  );
                })}
              </Card>
            )}

            {/* AI Expert Evaluation Card */}
            <Card style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Ionicons
                  name="sparkles"
                  size={18}
                  color={colors.primaryDark}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.summaryTitle}>Đánh giá chuyên gia AI</Text>
              </View>
              <Text style={styles.summaryBody}>{currentScan.aiInsight}</Text>
            </Card>

            {/* Primary Save Comparison Report CTA (Synced with Figma 37:774) */}
            <Button
              title="Lưu báo cáo so sánh"
              size="lg"
              onPress={handleSaveReport}
              style={styles.saveReportBtn}
            />
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  scanNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  scanNewText: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
  savedToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0F766E',
    marginHorizontal: spacing.screenPadding,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  savedToastText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: typography.weight.semibold,
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  emptyCard: {
    padding: spacing.xl,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: typography.size.sm,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: spacing.lg,
  },
  singleScanNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  singleScanNoticeText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: '#0D9488',
    lineHeight: 18,
  },
  tabToggleRow: {
    flexDirection: 'row',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: 4,
    marginBottom: spacing.lg,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: borderRadius.md,
  },
  toggleBtnActive: {
    backgroundColor: colors.background.white,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  toggleBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.text.muted,
  },
  toggleBtnTextActive: {
    color: colors.primaryDark,
    fontWeight: typography.weight.bold,
  },
  selectorSection: {
    marginBottom: spacing.lg,
  },
  selectorLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.text.subtle,
    marginBottom: 8,
  },
  selectorRow: {
    gap: 8,
  },
  selectorChip: {
    backgroundColor: colors.background.subtle,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  selectorChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  selectorChipText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.text.subtle,
  },
  selectorChipTextActive: {
    color: colors.primaryDark,
    fontWeight: typography.weight.bold,
  },
  visualCard: {
    padding: 16,
    marginBottom: 16,
  },
  visualCardTitle: {
    fontSize: 15,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: 14,
  },
  compareImagesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  imageBox: {
    width: '43%',
    alignItems: 'center',
  },
  facePhoto: {
    width: '100%',
    height: 156,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
  },
  labelTag: {
    backgroundColor: colors.background.subtle,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginBottom: 4,
    maxWidth: '100%',
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: typography.weight.medium,
    color: colors.text.body,
  },
  photoScore: {
    fontSize: 14.5,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  dividerArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  improveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  improveBannerDown: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  improveIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  improveTitle: {
    fontSize: 13.5,
    fontWeight: typography.weight.bold,
    color: '#059669',
  },
  improveSub: {
    fontSize: 11.5,
    color: colors.text.subtle,
    marginTop: 1,
  },
  chartCard: {
    padding: 16,
    marginBottom: 18,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  sectionCardTitle: {
    fontSize: 15.5,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  sectionCardSub: {
    fontSize: 12,
    color: colors.text.subtle,
    marginTop: 2,
  },
  legendWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: colors.text.subtle,
    fontWeight: typography.weight.medium,
  },
  svgChartBox: {
    width: '100%',
    alignItems: 'center',
  },
  sectionHeading: {
    fontSize: 15.5,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 10,
  },
  detailList: {
    gap: 10,
    marginBottom: 18,
  },
  metricRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  metricIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricRowTitle: {
    fontSize: 14,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  metricRowSub: {
    fontSize: 12,
    color: colors.text.subtle,
    marginTop: 2,
  },
  metricDeltaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricDeltaText: {
    fontSize: 13.5,
    fontWeight: typography.weight.bold,
  },
  metricDeltaDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  detailedCompareCard: {
    padding: 16,
    marginBottom: 18,
  },
  barGroup: {
    marginBottom: 14,
  },
  barHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  barTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  miniDotIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barLabel: {
    fontSize: 13,
    fontWeight: typography.weight.semibold,
    color: colors.text.secondary,
    flexShrink: 1,
  },
  barValRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  barValuesText: {
    fontSize: 12,
    color: colors.text.subtle,
  },
  deltaPillSmall: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  deltaPillSmallText: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
  },
  barTrack: {
    height: 10,
    backgroundColor: colors.background.subtle,
    borderRadius: 5,
    overflow: 'hidden',
    position: 'relative',
  },
  barOld: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#CBD5E1',
    borderRadius: 5,
  },
  barNew: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.primary,
    borderRadius: 5,
    opacity: 0.88,
  },
  summaryCard: {
    padding: 16,
    backgroundColor: colors.primaryLightest,
    borderWidth: 1,
    borderColor: 'rgba(85, 219, 186, 0.28)',
    marginBottom: 16,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  summaryTitle: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  summaryBody: {
    fontSize: typography.size.sm,
    lineHeight: 21,
    color: colors.text.body,
  },
  saveReportBtn: {
    width: '100%',
    marginBottom: 8,
  },
});
