import React from 'react';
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

export const HistoryListModal: React.FC = () => {
  const { setCurrentScreen, scanHistory, saveNewScan } = useApp();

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
        <Text style={styles.headerTitle}>Lịch sử phân tích da</Text>
        <TouchableOpacity
          style={styles.scanNewBtn}
          onPress={() => setCurrentScreen('camera_scan')}
        >
          <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
          <Text style={styles.scanNewText}>Quét mới</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {scanHistory.length === 0 ? (
          <Card style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="scan-outline" size={38} color={colors.primaryDark} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có lịch sử quét khuôn mặt</Text>
            <Text style={styles.emptyBody}>
              Mỗi lần bạn chụp hoặc tải ảnh khuôn mặt thật lên, kết quả 7 chỉ số sinh học da và phác đồ điều trị sẽ được lưu trữ tại đây để theo dõi tiến trình.
            </Text>
            <Button
              title="Bắt đầu quét khuôn mặt thật"
              size="lg"
              onPress={() => setCurrentScreen('camera_scan')}
              style={{ width: '100%' }}
            />
          </Card>
        ) : (
          <>
            <View style={styles.topSummaryRow}>
              <Text style={styles.historyCountText}>
                Tổng cộng {scanHistory.length} lần quét đã lưu
              </Text>
              <TouchableOpacity onPress={() => setCurrentScreen('compare_scans')}>
                <Text style={styles.compareLinkText}>So sánh tiến trình →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.historyList}>
              {scanHistory.map((entry, idx) => (
                <TouchableOpacity
                  key={entry.id}
                  activeOpacity={0.8}
                  onPress={() => {
                    if (idx !== 0) {
                      saveNewScan(entry);
                    }
                    setCurrentScreen('scan_result');
                  }}
                >
                  <Card style={styles.historyCard}>
                    <Image
                      source={entry.imageUri}
                      style={styles.historyThumb}
                      resizeMode="cover"
                    />

                    <View style={styles.historyInfo}>
                      <View style={styles.dateRow}>
                        <View style={styles.dateLabelWrap}>
                          <Text style={styles.historyDate}>
                            {entry.date}, {entry.time}
                          </Text>
                          {idx === 0 && (
                            <View style={styles.latestBadge}>
                              <Text style={styles.latestBadgeText}>Mới nhất</Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.scoreBadge}>
                          <Text style={styles.scoreText}>{entry.overallScore}</Text>
                        </View>
                      </View>

                      <Text style={styles.historyStatus}>
                        {entry.detectedSkinType || entry.statusText}
                      </Text>
                      <Text style={styles.historyMetrics} numberOfLines={1}>
                        Độ ẩm {entry.metrics.hydration.score}% · Lỗ chân lông {entry.metrics.pores.score}% · Dịu da {entry.metrics.redness.score}%
                      </Text>
                    </View>

                    <Ionicons name="chevron-forward" size={18} color={colors.text.light} />
                  </Card>
                </TouchableOpacity>
              ))}
            </View>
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
  topSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  historyCountText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.text.subtle,
  },
  compareLinkText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  historyList: {
    gap: spacing.md,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  historyThumb: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.md,
    marginRight: spacing.md,
  },
  historyInfo: {
    flex: 1,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  dateLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  historyDate: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  latestBadge: {
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  latestBadgeText: {
    fontSize: 10,
    fontWeight: typography.weight.bold,
    color: '#0D9488',
  },
  scoreBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primaryLight,
  },
  scoreText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  historyStatus: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primaryDark,
    marginBottom: 2,
  },
  historyMetrics: {
    fontSize: 11,
    color: colors.text.subtle,
  },
});
