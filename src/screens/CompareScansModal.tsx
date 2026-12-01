import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';

export const CompareScansModal: React.FC = () => {
  const { setCurrentScreen, scanHistory, latestScan } = useApp();
  const [activeTab, setActiveTab] = useState<'sideBySide' | 'delta'>('sideBySide');

  const currentScan = scanHistory[0] || latestScan;
  const [selectedOldIdx, setSelectedOldIdx] = useState<number>(
    scanHistory.length > 1 ? 1 : 0
  );
  const previousScan = scanHistory[selectedOldIdx] || currentScan;

  const scoreDiff = currentScan.overallScore - previousScan.overallScore;
  const hydrationDiff =
    currentScan.metrics.hydration.score - previousScan.metrics.hydration.score;
  const poresDiff =
    currentScan.metrics.pores.score - previousScan.metrics.pores.score;
  const rednessDiff =
    (currentScan.metrics.redness?.score ?? 80) -
    (previousScan.metrics.redness?.score ?? 80);

  const formatDelta = (diff: number, unit = '%') => {
    const sign = diff >= 0 ? '+' : '';
    return `${sign}${diff}${unit}`;
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setCurrentScreen('main')}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>So sánh kết quả quét</Text>
        <TouchableOpacity
          style={styles.scanNewBtn}
          onPress={() => setCurrentScreen('camera_scan')}
        >
          <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
          <Text style={styles.scanNewText}>Quét thêm</Text>
        </TouchableOpacity>
      </View>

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
            {/* Toggle View */}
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
                  Bạn hiện có 1 lần quét khuôn mặt. Hãy nhấn "Quét thêm" để tạo mốc so sánh Trước / Sau!
                </Text>
              </View>
            )}

            {activeTab === 'sideBySide' ? (
              /* Side-by-Side Photos */
              <View style={styles.compareImagesRow}>
                <View style={styles.imageBox}>
                  <Image
                    source={previousScan.imageUri}
                    style={styles.facePhoto}
                    resizeMode="cover"
                  />
                  <View style={styles.labelTag}>
                    <Text style={styles.tagText}>
                      {scanHistory.length > 1 ? `${previousScan.date} ${previousScan.time}` : 'Mốc ban đầu'}
                    </Text>
                  </View>
                  <Text style={styles.photoScore}>Điểm: {previousScan.overallScore}</Text>
                </View>

                <View style={styles.dividerArrow}>
                  <Ionicons name="arrow-forward" size={20} color={colors.primary} />
                </View>

                <View style={styles.imageBox}>
                  <Image
                    source={currentScan.imageUri}
                    style={styles.facePhoto}
                    resizeMode="cover"
                  />
                  <View style={[styles.labelTag, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.tagText, { color: '#FFFFFF' }]}>
                      Mới nhất ({currentScan.time})
                    </Text>
                  </View>
                  <Text style={[styles.photoScore, { color: colors.primaryDark }]}>
                    Điểm: {currentScan.overallScore}
                  </Text>
                </View>
              </View>
            ) : (
              /* Detailed Bar Comparison */
              <Card style={styles.detailedCompareCard}>
                <Text style={styles.deltaCardTitle}>Biểu đồ đối chiếu các chỉ số (%)</Text>

                {[
                  {
                    label: 'Độ ẩm tầng sâu',
                    oldVal: previousScan.metrics.hydration.score,
                    newVal: currentScan.metrics.hydration.score,
                  },
                  {
                    label: 'Độ đàn hồi',
                    oldVal: previousScan.metrics.elasticity.score,
                    newVal: currentScan.metrics.elasticity.score,
                  },
                  {
                    label: 'Lỗ chân lông',
                    oldVal: previousScan.metrics.pores.score,
                    newVal: currentScan.metrics.pores.score,
                  },
                  {
                    label: 'Sắc tố & Đều màu',
                    oldVal: previousScan.metrics.pigmentation.score,
                    newVal: currentScan.metrics.pigmentation.score,
                  },
                  {
                    label: 'Độ dịu da (Ít mẩn đỏ)',
                    oldVal: previousScan.metrics.redness?.score ?? 78,
                    newVal: currentScan.metrics.redness?.score ?? 82,
                  },
                ].map((row, idx) => (
                  <View key={idx} style={styles.barGroup}>
                    <View style={styles.barHeaderRow}>
                      <Text style={styles.barLabel}>{row.label}</Text>
                      <Text style={styles.barValuesText}>
                        {row.oldVal}% →{' '}
                        <Text style={{ color: colors.primaryDark, fontWeight: '700' }}>
                          {row.newVal}%
                        </Text>
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View style={[styles.barOld, { width: `${row.oldVal}%` }]} />
                      <View style={[styles.barNew, { width: `${row.newVal}%` }]} />
                    </View>
                  </View>
                ))}
              </Card>
            )}

            {/* Metric Comparison Card */}
            <Card style={styles.deltaCard}>
              <Text style={styles.deltaCardTitle}>
                Chênh lệch chỉ số giữa 2 lần quét
              </Text>

              <View style={styles.deltaRow}>
                <View style={styles.deltaItem}>
                  <Text style={styles.deltaLabel}>Điểm tổng</Text>
                  <Text style={styles.deltaPositive}>
                    {formatDelta(scoreDiff, 'đ')}
                  </Text>
                </View>
                <View style={styles.deltaItem}>
                  <Text style={styles.deltaLabel}>Độ ẩm</Text>
                  <Text style={styles.deltaPositive}>{formatDelta(hydrationDiff)}</Text>
                </View>
                <View style={styles.deltaItem}>
                  <Text style={styles.deltaLabel}>Lỗ chân lông</Text>
                  <Text style={styles.deltaPositive}>{formatDelta(poresDiff)}</Text>
                </View>
                <View style={styles.deltaItem}>
                  <Text style={styles.deltaLabel}>Độ dịu da</Text>
                  <Text style={styles.deltaPositive}>{formatDelta(rednessDiff)}</Text>
                </View>
              </View>
            </Card>

            {/* Insights Card */}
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
    padding: spacing.xs,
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
  compareImagesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xxl,
  },
  imageBox: {
    width: '44%',
    alignItems: 'center',
  },
  facePhoto: {
    width: '100%',
    height: 170,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
  },
  labelTag: {
    backgroundColor: colors.background.subtle,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginBottom: 4,
  },
  tagText: {
    fontSize: 11,
    fontWeight: typography.weight.medium,
    color: colors.text.body,
  },
  photoScore: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  dividerArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailedCompareCard: {
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  barGroup: {
    marginBottom: spacing.md,
  },
  barHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  barLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.text.secondary,
  },
  barValuesText: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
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
    opacity: 0.85,
  },
  deltaCard: {
    padding: spacing.xl,
    marginBottom: spacing.xl,
  },
  deltaCardTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: spacing.lg,
  },
  deltaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  deltaItem: {
    alignItems: 'center',
    flex: 1,
  },
  deltaLabel: {
    fontSize: 11,
    color: colors.text.subtle,
    marginBottom: 4,
  },
  deltaPositive: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  summaryCard: {
    padding: spacing.xl,
    backgroundColor: colors.primaryLightest,
    borderWidth: 1,
    borderColor: 'rgba(85, 219, 186, 0.2)',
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
    lineHeight: 22,
    color: colors.text.body,
  },
});
