import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView, 
  Dimensions 
} from 'react-native';
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { PROGRESS_HISTORY } from '../constants/mockData';
import { useApp } from '../store/AppContext';
import { JournalEntryModal } from './JournalEntryModal';

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 48 - 32;
const CHART_HEIGHT = 160;

export const ProgressScreen: React.FC = () => {
  const { setCurrentScreen, journalEntries, latestScan, scanHistory } = useApp();
  const [selectedMetric, setSelectedMetric] = useState<string>('Tổng thể');
  const [showJournalModal, setShowJournalModal] = useState<boolean>(false);

  const metricTabs = ['Tổng thể', 'Độ ẩm', 'Mẩn đỏ', 'Lỗ chân lông', 'Thâm nám'];

  const metricOffsets: Record<string, number> = {
    'Tổng thể': 0,
    'Độ ẩm': 6,
    'Mẩn đỏ': 2,
    'Lỗ chân lông': -4,
    'Thâm nám': 3,
  };

  // Generate SVG path for progress curve dynamically based on selectedMetric and latestScan
  const dynamicHistory = PROGRESS_HISTORY.map((item, idx) => {
    const isLast = idx === PROGRESS_HISTORY.length - 1;
    const baseScore = isLast
      ? selectedMetric === 'Độ ẩm'
        ? latestScan.metrics.hydration.score
        : selectedMetric === 'Lỗ chân lông'
        ? latestScan.metrics.pores.score
        : selectedMetric === 'Mẩn đỏ'
        ? latestScan.metrics.redness?.score ?? 85
        : selectedMetric === 'Thâm nám'
        ? latestScan.metrics.pigmentation?.score ?? 84
        : latestScan.overallScore
      : Math.min(98, Math.max(62, item.score + (metricOffsets[selectedMetric] || 0)));
    return { day: item.day, score: baseScore };
  });

  const points = dynamicHistory.map((item, index) => {
    const x = (index / (dynamicHistory.length - 1)) * CHART_WIDTH;
    const clampedScore = Math.min(98, Math.max(60, item.score));
    const y = CHART_HEIGHT - ((clampedScore - 58) / 42) * CHART_HEIGHT;
    return { x, y, score: item.score, day: item.day };
  });

  const pathData = points.reduce((acc, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const prev = points[index - 1];
    const cpX1 = prev.x + (point.x - prev.x) / 2;
    const cpX2 = cpX1;
    return `${acc} C ${cpX1} ${prev.y}, ${cpX2} ${point.y}, ${point.x} ${point.y}`;
  }, '');

  const areaPath = `${pathData} L ${CHART_WIDTH} ${CHART_HEIGHT} L 0 ${CHART_HEIGHT} Z`;

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Tiến trình</Text>
        <TouchableOpacity 
          style={styles.logBtn}
          onPress={() => setShowJournalModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.logBtnText}>Nhật ký</Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Main Skin Score Card */}
        <Card style={styles.scoreCard}>
          <View style={styles.scoreInfo}>
            <Text style={styles.scoreTitle}>Điểm da AI ({selectedMetric})</Text>
            <Text style={styles.scoreSubtitle}>
              Phân tích từ {scanHistory.length} lần quét đã lưu
            </Text>
          </View>

          <View style={styles.circleScoreContainer}>
            <View style={styles.radialRing}>
              <Text style={styles.radialScoreText}>
                {points[points.length - 1]?.score ?? latestScan.overallScore}
              </Text>
            </View>
            <View style={styles.trendRow}>
              <Ionicons name="arrow-up" size={14} color={colors.primary} />
              <Text style={styles.trendText}>+14% tháng này</Text>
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

        {/* 30-Day Trend Chart Card */}
        <Card style={styles.chartCard}>
          <Text style={styles.chartTitle}>Tiến trình điểm da – 30 ngày qua</Text>

          <View style={styles.svgWrapper}>
            <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
              <Defs>
                <SvgGradient id="gradientFill" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.35" />
                  <Stop offset="100%" stopColor={colors.primary} stopOpacity="0.0" />
                </SvgGradient>
              </Defs>

              {/* Area fill */}
              <Path d={areaPath} fill="url(#gradientFill)" />

              {/* Curve Stroke */}
              <Path 
                d={pathData} 
                fill="none" 
                stroke={colors.primary} 
                strokeWidth="3.5" 
              />

              {/* Score Points */}
              {points.map((pt, i) => (
                <Circle
                  key={`pt_${i}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="4.5"
                  fill="#FFFFFF"
                  stroke={colors.primary}
                  strokeWidth="2.5"
                />
              ))}
            </Svg>

            {/* X-Axis Day Labels */}
            <View style={styles.dayLabelsRow}>
              <Text style={styles.dayLabel}>Ngày 1</Text>
              <Text style={styles.dayLabel}>Ngày 10</Text>
              <Text style={styles.dayLabel}>Ngày 20</Text>
              <Text style={styles.dayLabel}>Ngày 30</Text>
            </View>
          </View>
        </Card>

        {/* Comparison CTA Card */}
        <Card style={styles.compareCard}>
          <View style={styles.compareHeader}>
            <View style={styles.compareIconBox}>
              <Ionicons name="images-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.compareTextContainer}>
              <Text style={styles.compareTitle}>So sánh ảnh trước / sau</Text>
              <Text style={styles.compareSubtitle}>Xem sự thay đổi rõ rệt của làn da sau 30 ngày</Text>
            </View>
          </View>

          <TouchableOpacity 
            style={styles.compareButton}
            activeOpacity={0.8}
            onPress={() => setCurrentScreen('compare_scans')}
          >
            <Text style={styles.compareBtnText}>Mở so sánh trực quan</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primaryDark} />
          </TouchableOpacity>
        </Card>

        {/* Skin Journal Timeline (Figma 26:4 & 37:1771) */}
        <View style={styles.journalSection}>
          <View style={styles.journalHeaderRow}>
            <Text style={styles.journalSectionTitle}>Nhật ký làn da</Text>
            <TouchableOpacity onPress={() => setShowJournalModal(true)}>
              <Text style={styles.addJournalLink}>+ Thêm ghi nhận</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.journalList}>
            {journalEntries.map(entry => (
              <View key={entry.id} style={styles.journalCard}>
                <View style={styles.journalTopRow}>
                  <Text style={styles.journalDate}>{entry.date}</Text>
                  <View style={styles.conditionPill}>
                    <Text style={styles.conditionText}>{entry.skinCondition}</Text>
                  </View>
                </View>

                <Text style={styles.journalNote}>{entry.note}</Text>

                <View style={styles.journalMetaRow}>
                  <View style={styles.journalMetaItem}>
                    <Ionicons name="water" size={14} color="#3B82F6" />
                    <Text style={styles.journalMetaText}>{entry.waterIntake}L nước</Text>
                  </View>
                  <View style={styles.journalMetaItem}>
                    <Ionicons name="moon" size={14} color="#8B5CF6" />
                    <Text style={styles.journalMetaText}>{entry.sleepHours}h ngủ</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Journal Entry Modal */}
      <JournalEntryModal
        visible={showJournalModal}
        onClose={() => setShowJournalModal(false)}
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
    color: colors.text.secondary,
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
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 40,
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
  },
  scoreTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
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
    backgroundColor: colors.primarySoft,
  },
  radialScoreText: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  trendText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
    marginLeft: 2,
  },
  metricTabsContainer: {
    paddingBottom: spacing.md,
    gap: 8,
  },
  metricTabPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.subtle,
    marginRight: 6,
  },
  metricTabPillActive: {
    backgroundColor: colors.primary,
  },
  metricTabText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.medium,
    color: colors.text.subtle,
  },
  metricTabTextActive: {
    color: colors.background.white,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  chartCard: {
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  chartTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: spacing.md,
  },
  svgWrapper: {
    alignItems: 'center',
  },
  dayLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: CHART_WIDTH,
    marginTop: spacing.sm,
  },
  dayLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
  },
  compareCard: {
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  compareHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  compareIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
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
    color: colors.text.secondary,
  },
  compareSubtitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  compareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.subtle,
    height: 44,
    borderRadius: borderRadius.md,
    gap: 6,
  },
  compareBtnText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  journalSection: {
    marginBottom: spacing.xl,
  },
  journalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  journalSectionTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  addJournalLink: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.primary,
  },
  journalList: {
    gap: spacing.sm,
  },
  journalCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  journalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  journalDate: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  conditionPill: {
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  conditionText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  journalNote: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 8,
  },
  journalMetaRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  journalMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  journalMetaText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
});
