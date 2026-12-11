import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop, Circle, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';
import { ScanResult } from '../types';
import { JournalEntryModal } from './JournalEntryModal';
import { JournalCalendarModal } from './JournalCalendarModal';
import { TagJournalModal } from './TagJournalModal';
import { ComparePhotosModal } from './ComparePhotosModal';
import { DetailedChartsModal } from './DetailedChartsModal';
import { AiInsightModal } from './AiInsightModal';

const width =
  Platform.OS === 'web'
    ? Math.min(Dimensions.get('window').width, 412)
    : Dimensions.get('window').width;
const CHART_WIDTH = Math.max(200, width - 48 - 32 - 30);
const CHART_HEIGHT = 160;
const CHART_PAD_X = 14;
const CHART_PAD_Y = 14;

const getMetricScoreFromScan = (scan: ScanResult, metricName: string): number => {
  switch (metricName) {
    case 'Độ ẩm':
      return scan.metrics.hydration.score;
    case 'Lỗ chân lông':
      return scan.metrics.pores.score;
    case 'Mẩn đỏ':
      return scan.metrics.redness?.score ?? scan.overallScore;
    case 'Thâm nám':
      return scan.metrics.pigmentation?.score ?? scan.overallScore;
    default:
      return scan.overallScore;
  }
};

export const ProgressScreen: React.FC = () => {
  const { setCurrentScreen, journalEntries, scanHistory, hasCompletedRealScan } = useApp();
  const [selectedMetric, setSelectedMetric] = useState<string>('Tổng thể');
  const [periodDays, setPeriodDays] = useState<7 | 30 | 90>(30);
  const [showJournalModal, setShowJournalModal] = useState<boolean>(false);
  const [showJournalCalendar, setShowJournalCalendar] = useState<boolean>(false);
  const [showTagFilter, setShowTagFilter] = useState<boolean>(false);
  const [showComparePhotos, setShowComparePhotos] = useState<boolean>(false);
  const [showDetailedCharts, setShowDetailedCharts] = useState<boolean>(false);
  const [showAiInsight, setShowAiInsight] = useState<boolean>(false);
  const [activeFilterTags, setActiveFilterTags] = useState<string[]>([]);

  const filteredJournals =
    activeFilterTags.length === 0
      ? journalEntries
      : journalEntries.filter(e =>
          (e.tags || []).some(t => activeFilterTags.includes(t))
        );

  const metricTabs = ['Tổng thể', 'Độ ẩm', 'Mẩn đỏ', 'Lỗ chân lông', 'Thâm nám'];

  // Build real chronological series from actual scans filtered by period count
  const maxPoints = periodDays === 7 ? 7 : periodDays === 30 ? 12 : 20;
  const chronologicalScans = [...scanHistory].slice(0, maxPoints).reverse();
  const realHistory = chronologicalScans.map((scan, idx) => ({
    label: scan.date || `Lần ${idx + 1}`,
    score: getMetricScoreFromScan(scan, selectedMetric),
  }));

  const latestRealScore = realHistory[realHistory.length - 1]?.score ?? 0;
  const firstRealScore = realHistory[0]?.score ?? latestRealScore;
  const scoreDelta = latestRealScore - firstRealScore;

  const hasTrendLine = realHistory.length >= 2;
  const yTicks = [100, 75, 50, 25, 0];
  const points = hasTrendLine
    ? realHistory.map((item, index) => {
        const x =
          CHART_PAD_X +
          (index / Math.max(1, realHistory.length - 1)) * (CHART_WIDTH - CHART_PAD_X * 2);
        const clampedScore = Math.min(100, Math.max(0, item.score));
        const y =
          CHART_HEIGHT -
          CHART_PAD_Y -
          (clampedScore / 100) * (CHART_HEIGHT - CHART_PAD_Y * 2);
        return { x, y, score: item.score, label: item.label };
      })
    : [];

  const pathData = points.reduce((acc, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const prev = points[index - 1];
    const cpX1 = prev.x + (point.x - prev.x) / 2;
    const cpX2 = cpX1;
    return `${acc} C ${cpX1} ${prev.y}, ${cpX2} ${point.y}, ${point.x} ${point.y}`;
  }, '');

  const areaPath = hasTrendLine
    ? `${pathData} L ${points[points.length - 1].x} ${CHART_HEIGHT - CHART_PAD_Y} L ${points[0].x} ${CHART_HEIGHT - CHART_PAD_Y} Z`
    : '';

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Tổng quan tiến trình</Text>
        <TouchableOpacity
          style={styles.logBtn}
          onPress={() => setShowJournalModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={18} color={colors.text.white} />
          <Text style={styles.logBtnText}>Nhật ký</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!hasCompletedRealScan ? (
          /* Clean Empty State for New Users (Zero fake PROGRESS_HISTORY mock data) */
          <Card style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="analytics-outline" size={34} color={colors.teal} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có dữ liệu tiến trình da</Text>
            <Text style={styles.emptyBody}>
              Hãy thực hiện lần quét khuôn mặt thật đầu tiên để hệ thống ghi nhận điểm nền da và vẽ biểu đồ tiến trình cải thiện thực tế của riêng bạn.
            </Text>
            <Button
              title="Quét khuôn mặt lần đầu ngay"
              size="lg"
              onPress={() => setCurrentScreen('camera_scan')}
              style={{ width: '100%' }}
            />
          </Card>
        ) : (
          <>
            {/* Main Skin Score Card */}
            <Card style={styles.scoreCard}>
              <View style={styles.scoreInfo}>
                <Text style={styles.scoreTitle}>Điểm da AI ({selectedMetric})</Text>
                <Text style={styles.scoreSubtitle}>
                  Tổng hợp từ {scanHistory.length} lần quét khuôn mặt thật đã lưu
                </Text>
              </View>

              <View style={styles.circleScoreContainer}>
                <View style={styles.radialRing}>
                  <Text style={styles.radialScoreText}>{latestRealScore}</Text>
                </View>
                <View style={styles.trendRow}>
                  <Ionicons
                    name={scoreDelta >= 0 ? 'arrow-up' : 'arrow-down'}
                    size={14}
                    color={scoreDelta >= 0 ? colors.teal : colors.status.error}
                  />
                  <Text
                    style={[
                      styles.trendText,
                      scoreDelta < 0 && { color: colors.status.error },
                    ]}
                  >
                    {hasTrendLine
                      ? `${scoreDelta >= 0 ? '+' : ''}${scoreDelta} điểm`
                      : 'Mốc đầu tiên'}
                  </Text>
                </View>
              </View>
            </Card>

            {/* Metric Filter Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.metricTabsContainer}
            >
              {metricTabs.map(tab => {
                const isSelected = selectedMetric === tab;
                return (
                  <TouchableOpacity
                    key={tab}
                    activeOpacity={0.8}
                    onPress={() => setSelectedMetric(tab)}
                    style={[
                      styles.metricTabPill,
                      isSelected && styles.metricTabPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.metricTabText,
                        isSelected && styles.metricTabTextActive,
                      ]}
                    >
                      {tab}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Period Filter Pills: 7 ngày | 30 ngày | 90 ngày (Synced with Figma 114:800) */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {([7, 30, 90] as const).map(days => {
                const isSelected = periodDays === days;
                return (
                  <TouchableOpacity
                    key={days}
                    onPress={() => setPeriodDays(days)}
                    activeOpacity={0.8}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: borderRadius.full,
                      backgroundColor: isSelected ? colors.softMint : '#F3F4F6',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: isSelected ? '700' : '500',
                        color: isSelected ? colors.teal : colors.text.subtle,
                      }}
                    >
                      {days} ngày qua
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Real Trend Chart Card with Y-Axis & Gridlines (No Clipped Edge Dots) */}
            <Card style={styles.chartCard}>
              <Text style={styles.chartTitle}>
                Tiến trình điểm da – {periodDays} ngày qua ({selectedMetric})
              </Text>

              {hasTrendLine ? (
                <View style={styles.svgWrapper}>
                  <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
                    <View
                      style={{
                        width: 28,
                        height: CHART_HEIGHT,
                        justifyContent: 'space-between',
                        paddingVertical: CHART_PAD_Y - 5,
                        alignItems: 'flex-end',
                        paddingRight: 6,
                      }}
                    >
                      {yTicks.map(t => (
                        <Text key={`yt-${t}`} style={{ fontSize: 10, color: colors.text.light }}>
                          {t}
                        </Text>
                      ))}
                    </View>

                    <View style={{ flex: 1 }}>
                      <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
                        <Defs>
                          <SvgGradient id="gradientFill" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.32" />
                            <Stop offset="100%" stopColor={colors.primary} stopOpacity="0.02" />
                          </SvgGradient>
                        </Defs>

                        {yTicks.map((_, idx) => {
                          const gy =
                            CHART_PAD_Y +
                            (idx / (yTicks.length - 1)) * (CHART_HEIGHT - CHART_PAD_Y * 2);
                          return (
                            <Line
                              key={`gl-${idx}`}
                              x1={CHART_PAD_X}
                              y1={gy}
                              x2={CHART_WIDTH - CHART_PAD_X}
                              y2={gy}
                              stroke="#EEF2F6"
                              strokeWidth="1"
                              strokeDasharray="4 4"
                            />
                          );
                        })}

                        <Path d={areaPath} fill="url(#gradientFill)" />
                        <Path
                          d={pathData}
                          fill="none"
                          stroke={colors.primary}
                          strokeWidth="3"
                          strokeLinecap="round"
                        />

                        {points.map((pt, i) => (
                          <Circle
                            key={`pt_${i}`}
                            cx={pt.x}
                            cy={pt.y}
                            r="4.5"
                            fill={colors.background.white}
                            stroke={colors.teal}
                            strokeWidth="2.5"
                          />
                        ))}
                      </Svg>

                      <View style={[styles.dayLabelsRow, { paddingHorizontal: CHART_PAD_X }]}>
                        <Text style={styles.dayLabel}>{realHistory[0]?.label}</Text>
                        {realHistory.length > 2 && (
                          <Text style={styles.dayLabel}>
                            {realHistory[Math.floor(realHistory.length / 2)]?.label}
                          </Text>
                        )}
                        <Text style={styles.dayLabel}>
                          {realHistory[realHistory.length - 1]?.label}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              ) : (
                <View style={styles.singleScanBox}>
                  <Ionicons name="sparkles-outline" size={22} color={colors.teal} />
                  <Text style={styles.singleScanText}>
                    Bạn đã lưu mốc đầu tiên ({latestRealScore}/100). Hãy thực hiện thêm ít nhất 1 lần quét nữa để vẽ đường xu hướng thay đổi làn da.
                  </Text>
                  <TouchableOpacity
                    style={styles.quickScanLinkBtn}
                    onPress={() => setCurrentScreen('camera_scan')}
                  >
                    <Text style={styles.quickScanLinkText}>Quét thêm lần mới →</Text>
                  </TouchableOpacity>
                </View>
              )}
            </Card>

            {/* Comparison CTA Card */}
            <Card style={styles.compareCard}>
              <View style={styles.compareHeader}>
                <View style={styles.compareIconBox}>
                  <Ionicons name="images-outline" size={22} color={colors.teal} />
                </View>
                <View style={styles.compareTextContainer}>
                  <Text style={styles.compareTitle}>So sánh ảnh trước / sau</Text>
                  <Text style={styles.compareSubtitle}>
                    Đối chiếu trực quan sự thay đổi của làn da giữa các lần quét
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.compareButton}
                activeOpacity={0.8}
                onPress={() => setShowComparePhotos(true)}
              >
                <Text style={styles.compareBtnText}>Mở so sánh ảnh Trước / Sau</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.teal} />
              </TouchableOpacity>
            </Card>
          </>
        )}

        {/* Skin Journal Timeline + Calendar / Tag Filter / Photo Compare Shortcuts */}
        <View style={styles.journalSection}>
          <View style={styles.journalHeaderRow}>
            <Text style={styles.journalSectionTitle}>Nhật ký làn da</Text>
            <TouchableOpacity onPress={() => setShowJournalModal(true)}>
              <Text style={styles.addJournalLink}>+ Thêm ghi nhận</Text>
            </TouchableOpacity>
          </View>

          {/* P3 Quick Action Pills: Journal Calendar (37:1771), Tag Filter (37:1673), Compare Photos (394:1693) */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: colors.softMint,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: borderRadius.full,
              }}
              onPress={() => setShowJournalCalendar(true)}
            >
              <Ionicons name="calendar-outline" size={14} color={colors.teal} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.teal }}>
                Lịch nhật ký
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor:
                  activeFilterTags.length > 0 ? colors.primary : colors.background.subtle,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: borderRadius.full,
              }}
              onPress={() => setShowTagFilter(true)}
            >
              <Ionicons
                name="pricetag-outline"
                size={14}
                color={activeFilterTags.length > 0 ? colors.text.slateDark : colors.text.secondary}
              />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color:
                    activeFilterTags.length > 0 ? colors.text.slateDark : colors.text.secondary,
                }}
              >
                {activeFilterTags.length > 0
                  ? `Lọc thẻ (${activeFilterTags.length})`
                  : 'Lọc theo thẻ'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: colors.background.subtle,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: borderRadius.full,
              }}
              onPress={() => setShowComparePhotos(true)}
            >
              <Ionicons name="images-outline" size={14} color={colors.text.secondary} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text.secondary }}>
                So sánh ảnh
              </Text>
            </TouchableOpacity>
          </View>

          {filteredJournals.length === 0 ? (
            <View style={styles.emptyJournalBox}>
              <Text style={styles.emptyJournalText}>
                {activeFilterTags.length > 0
                  ? `Không có bản ghi nhật ký nào chứa thẻ: ${activeFilterTags.join(', ')}.`
                  : 'Chưa có ghi nhận nhật ký nào. Bấm "+ Thêm ghi nhận" để lưu cảm nhận làn da, lượng nước uống và giấc ngủ hôm nay.'}
              </Text>
            </View>
          ) : (
            <View style={styles.journalList}>
              {filteredJournals.map(entry => (
                <View key={entry.id} style={styles.journalCard}>
                  <View style={styles.journalTopRow}>
                    <Text style={styles.journalDate}>{entry.date}</Text>
                    <View style={styles.conditionPill}>
                      <Text style={styles.conditionText}>{entry.skinCondition}</Text>
                    </View>
                  </View>

                  <Text style={styles.journalNote}>{entry.note}</Text>

                  {entry.tags && entry.tags.length > 0 && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                      {entry.tags.map((t, idx) => (
                        <View
                          key={`${t}_${idx}`}
                          style={{
                            backgroundColor: colors.background.subtle,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: borderRadius.full,
                          }}
                        >
                          <Text style={{ fontSize: 11, color: colors.text.slate }}>#{t}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <View style={styles.journalMetaRow}>
                    <View style={styles.journalMetaItem}>
                      <Ionicons name="water" size={14} color={colors.status.info} />
                      <Text style={styles.journalMetaText}>{entry.waterIntake}L nước</Text>
                    </View>
                    <View style={styles.journalMetaItem}>
                      <Ionicons name="moon" size={14} color={colors.status.purple} />
                      <Text style={styles.journalMetaText}>{entry.sleepHours}h ngủ</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
        {/* Bottom Deep Analytics CTAs (Synced with Figma 114:800: Detailed Charts, Compare Photos, AI Insight) */}
        <View style={{ gap: 10, marginTop: 18 }}>
          <Button
            title="Xem báo cáo chi tiết"
            size="lg"
            onPress={() => setShowDetailedCharts(true)}
          />
          <TouchableOpacity
            style={{
              height: 48,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: '#E5E7EB',
              backgroundColor: '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={() => setShowComparePhotos(true)}
            activeOpacity={0.85}
          >
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text.primary }}>
              So sánh ảnh
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{ alignItems: 'center', paddingVertical: 8 }}
            onPress={() => setShowAiInsight(true)}
            activeOpacity={0.75}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.teal }}>
              Xem nhận định AI
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Detailed Charts Modal (Figma 37:1379) */}
      <DetailedChartsModal
        visible={showDetailedCharts}
        onClose={() => setShowDetailedCharts(false)}
      />

      {/* AI Insight Correlation Modal (Figma 37:2058) */}
      <AiInsightModal
        visible={showAiInsight}
        onClose={() => setShowAiInsight(false)}
      />

      {/* Journal Entry Modal */}
      <JournalEntryModal
        visible={showJournalModal}
        onClose={() => setShowJournalModal(false)}
      />

      {/* Journal Calendar Modal (Figma 37:1771) */}
      <JournalCalendarModal
        visible={showJournalCalendar}
        onClose={() => setShowJournalCalendar(false)}
        onAddNewEntry={() => setShowJournalModal(true)}
      />

      {/* Tag Journal Filter Modal (Figma 37:1673) */}
      <TagJournalModal
        visible={showTagFilter}
        mode="filter"
        initialSelectedTags={activeFilterTags}
        onClose={() => setShowTagFilter(false)}
        onConfirmTags={setActiveFilterTags}
      />

      {/* Compare Photos Modal (Figma 394:1693) */}
      <ComparePhotosModal
        visible={showComparePhotos}
        onClose={() => setShowComparePhotos(false)}
        onStartScan={() => setCurrentScreen('camera_scan')}
      />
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
    backgroundColor: colors.background.white,
  },
  headerTitle: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  logBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.white,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 40,
  },
  emptyCard: {
    alignItems: 'center',
    padding: spacing.xl,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
    backgroundColor: colors.mintTint,
    gap: 10,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 6,
  },
  scoreCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  scoreInfo: {
    flex: 1,
    paddingRight: 12,
  },
  scoreTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  scoreSubtitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 4,
  },
  circleScoreContainer: {
    alignItems: 'center',
  },
  radialRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 4,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.softMint,
  },
  radialScoreText: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  trendText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.teal,
    marginLeft: 2,
  },
  metricTabsContainer: {
    paddingBottom: spacing.md,
    gap: 8,
  },
  metricTabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.subtle,
  },
  metricTabPillActive: {
    backgroundColor: colors.text.primary,
  },
  metricTabText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  metricTabTextActive: {
    color: colors.text.white,
    fontWeight: typography.weight.bold,
  },
  chartCard: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  chartTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  svgWrapper: {
    alignItems: 'center',
  },
  dayLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 8,
  },
  dayLabel: {
    fontSize: 11,
    color: colors.text.light,
  },
  singleScanBox: {
    backgroundColor: colors.canvas,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.slate,
    padding: spacing.md,
    alignItems: 'center',
    gap: 8,
  },
  singleScanText: {
    fontSize: typography.size.xs,
    color: colors.text.slate,
    textAlign: 'center',
    lineHeight: 19,
  },
  quickScanLinkBtn: {
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: borderRadius.full,
    backgroundColor: colors.softMint,
  },
  quickScanLinkText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  compareCard: {
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  compareHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  compareIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  compareTextContainer: {
    flex: 1,
  },
  compareTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  compareSubtitle: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    marginTop: 2,
  },
  compareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.softMint,
    paddingVertical: 11,
    borderRadius: borderRadius.md,
    gap: 4,
  },
  compareBtnText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  journalSection: {
    marginBottom: spacing.xl,
  },
  journalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  journalSectionTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  addJournalLink: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  emptyJournalBox: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border.slate,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  emptyJournalText: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    lineHeight: 19,
  },
  journalList: {
    gap: 12,
  },
  journalCard: {
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.medium,
    padding: spacing.md,
  },
  journalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  journalDate: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.subtle,
  },
  conditionPill: {
    backgroundColor: colors.softMint,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  conditionText: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  journalNote: {
    fontSize: typography.size.sm,
    color: colors.text.body,
    lineHeight: 20,
    marginBottom: 10,
  },
  journalMetaRow: {
    flexDirection: 'row',
    gap: 16,
  },
  journalMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  journalMetaText: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
  },
});
