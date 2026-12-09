import React, { useMemo, useState } from 'react';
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
import { Header } from '../components/common/Header';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';
import { ScanResult } from '../types';
import { resolveImageSource } from '../utils/imageSource';

const DEFAULT_FACE_IMAGE = require('../assets/images/result_face.png');

type TimeFilter = 'all' | 'week' | 'month';
type SortMode = 'newest' | 'highest' | 'lowest';

function parseScanDaysAgo(dateStr: string): number {
  const lower = (dateStr || '').toLowerCase().trim();
  if (!lower || lower.includes('hôm nay') || lower.includes('vừa xong')) return 0;
  if (lower.includes('hôm qua')) return 1;
  // Parse dd/mm/yyyy or dd thg mm
  const slashMatch = lower.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (slashMatch) {
    const d = parseInt(slashMatch[1], 10);
    const m = parseInt(slashMatch[2], 10) - 1;
    const y = slashMatch[3]
      ? slashMatch[3].length === 2
        ? 2000 + parseInt(slashMatch[3], 10)
        : parseInt(slashMatch[3], 10)
      : new Date().getFullYear();
    const parsed = new Date(y, m, d);
    const diff = Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
    return Number.isNaN(diff) ? 0 : Math.max(0, diff);
  }
  return 0;
}

function getScoreTier(score: number) {
  if (score >= 80) {
    return { label: 'Xuất sắc', color: '#55DBBA', barColor: '#55DBBA' };
  }
  if (score >= 68) {
    return { label: 'Tốt', color: '#EAB308', barColor: '#FACC15' };
  }
  return { label: 'Trung bình', color: '#F97316', barColor: '#F97316' };
}

function getHydrationMeta(score: number) {
  if (score >= 80) return { label: 'Tốt', color: '#55DBBA' };
  if (score >= 65) return { label: 'Khá', color: '#EAB308' };
  return { label: 'Thấp', color: '#F97316' };
}

function getUvMeta(score: number) {
  // uvDamage: lower is safer
  if (score <= 35) return { label: 'Thấp', color: '#FDA4AF' };
  if (score <= 65) return { label: 'Trung bình', color: '#F59E0B' };
  return { label: 'Cao', color: '#EF4444' };
}

export const HistoryListModal: React.FC = () => {
  const { setCurrentScreen, scanHistory, saveNewScan } = useApp();

  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const cycleSortMode = () => {
    setSortMode(prev =>
      prev === 'newest' ? 'highest' : prev === 'highest' ? 'lowest' : 'newest'
    );
  };

  const sortLabel =
    sortMode === 'newest' ? 'Lọc' : sortMode === 'highest' ? 'Điểm cao' : 'Cần chú ý';

  const filteredScans = useMemo<ScanResult[]>(() => {
    const byTime = scanHistory.filter(item => {
      if (timeFilter === 'all') return true;
      const daysAgo = parseScanDaysAgo(item.date);
      if (timeFilter === 'week') return daysAgo <= 7;
      return daysAgo <= 30;
    });

    if (sortMode === 'highest') {
      return [...byTime].sort((a, b) => b.overallScore - a.overallScore);
    }
    if (sortMode === 'lowest') {
      return [...byTime].sort((a, b) => a.overallScore - b.overallScore);
    }
    return byTime;
  }, [scanHistory, timeFilter, sortMode]);

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      {/* Standardized Figma Header (37:575): Circular < Back + Centered Title */}
      <Header
        title="Lịch sử quét"
        onBack={() => setCurrentScreen('main')}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Filter Section Header (Synced with Figma 37:575) */}
        <View style={styles.filterHeaderRow}>
          <Text style={styles.sectionTitle}>Lần quét gần đây</Text>
          <TouchableOpacity
            style={styles.filterActionBtn}
            onPress={cycleSortMode}
            activeOpacity={0.75}
          >
            <Ionicons name="funnel" size={14} color={colors.primary} />
            <Text style={styles.filterActionText}>{sortLabel}</Text>
          </TouchableOpacity>
        </View>

        {/* Time Filter Pills: Tất cả | Tuần này | Tháng này */}
        <View style={styles.filterPillsRow}>
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'week', label: 'Tuần này' },
              { id: 'month', label: 'Tháng này' },
            ] as const
          ).map(pill => {
            const isActive = timeFilter === pill.id;
            return (
              <TouchableOpacity
                key={pill.id}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setTimeFilter(pill.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.filterPillText, isActive && styles.filterPillTextActive]}
                  numberOfLines={1}
                >
                  {pill.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {scanHistory.length === 0 ? (
          <Card style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="scan-outline" size={36} color={colors.primaryDark} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có lịch sử quét khuôn mặt</Text>
            <Text style={styles.emptyBody}>
              Mỗi lần bạn quét khuôn mặt thật, 7 chỉ số sinh học da và phác đồ điều trị sẽ được lưu trữ tại đây để đối chiếu tiến trình.
            </Text>
            <Button
              title="Bắt đầu quét khuôn mặt thật"
              size="lg"
              onPress={() => setCurrentScreen('camera_scan')}
              style={{ width: '100%' }}
            />
          </Card>
        ) : filteredScans.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="calendar-outline" size={32} color={colors.text.light} style={{ marginBottom: 10 }} />
            <Text style={styles.emptyTitle}>Không có lần quét trong khoảng thời gian này</Text>
            <Text style={styles.emptyBody}>
              Hãy chọn "Tất cả" để xem đầy đủ {scanHistory.length} lần quét đã lưu.
            </Text>
            <Button
              title="Xem tất cả lần quét"
              variant="outline"
              size="md"
              onPress={() => setTimeFilter('all')}
            />
          </Card>
        ) : (
          <View style={styles.historyList}>
            {filteredScans.map((entry, idx) => {
              const tier = getScoreTier(entry.overallScore);
              const hydration = getHydrationMeta(entry.metrics.hydration.score);
              const uv = getUvMeta(entry.metrics.uvDamage.score);
              const clampedScore = Math.max(0, Math.min(100, Math.round(entry.overallScore)));

              return (
                <TouchableOpacity
                  key={entry.id}
                  activeOpacity={0.82}
                  onPress={() => {
                    if (idx !== 0 || scanHistory[0]?.id !== entry.id) {
                      saveNewScan(entry);
                    }
                    setCurrentScreen('scan_result');
                  }}
                >
                  <View style={styles.historyCard}>
                    <Image
                      source={resolveImageSource(entry.imageUri, DEFAULT_FACE_IMAGE)}
                      style={styles.historyThumb}
                      resizeMode="cover"
                    />

                    <View style={styles.historyInfo}>
                      {/* Row 1: Date/Time + Status Dot & Label */}
                      <View style={styles.topMetaRow}>
                        <Text style={styles.historyDate} numberOfLines={1}>
                          {entry.date}, {entry.time}
                        </Text>
                        <View style={styles.statusInline}>
                          <View style={[styles.statusDot, { backgroundColor: tier.color }]} />
                          <Text style={[styles.statusLabel, { color: tier.color }]} numberOfLines={1}>
                            {tier.label}
                          </Text>
                        </View>
                      </View>

                      {/* Row 2: Large Score + Color-Coded Horizontal Progress Bar */}
                      <View style={styles.scoreBarRow}>
                        <Text style={styles.scoreBig}>{clampedScore}</Text>
                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${clampedScore}%`,
                                backgroundColor: tier.barColor,
                              },
                            ]}
                          />
                        </View>
                      </View>

                      {/* Row 3: 2 Sub-Metrics (Độ ẩm & UV — Synced with Figma 37:575) */}
                      <View style={styles.subMetricsRow}>
                        <View style={styles.subMetricItem}>
                          <Ionicons name="water" size={13} color={hydration.color} />
                          <Text
                            style={styles.subMetricText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}
                          >
                            Độ ẩm: {hydration.label}
                          </Text>
                        </View>

                        <View style={styles.subMetricItem}>
                          <Ionicons name="sunny" size={13} color={uv.color} />
                          <Text
                            style={styles.subMetricText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}
                          >
                            UV: {uv.label}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Bottom Sticky CTA Button (Synced with Figma 37:575) */}
      <View style={styles.footerBar}>
        <TouchableOpacity
          style={[
            styles.compareCtaBtn,
            scanHistory.length === 0 && styles.compareCtaBtnDisabled,
          ]}
          activeOpacity={0.85}
          onPress={() =>
            setCurrentScreen(scanHistory.length > 0 ? 'compare_scans' : 'camera_scan')
          }
        >
          <Ionicons
            name={scanHistory.length > 0 ? 'git-compare-outline' : 'camera-outline'}
            size={18}
            color="#FFFFFF"
          />
          <Text style={styles.compareCtaText}>
            {scanHistory.length > 0 ? 'So sánh các lần quét' : 'Quét khuôn mặt ngay'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 16,
    paddingBottom: 24,
  },
  filterHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  filterActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  filterActionText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  filterPillActive: {
    backgroundColor: '#E6FDF8',
  },
  filterPillText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.medium,
    color: '#4B5563',
  },
  filterPillTextActive: {
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#0D9488',
  },
  historyList: {
    gap: 12,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  historyThumb: {
    width: 64,
    height: 64,
    borderRadius: 14,
    marginRight: 14,
    backgroundColor: '#0F172A',
  },
  historyInfo: {
    flex: 1,
    minWidth: 0,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  historyDate: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
    flex: 1,
  },
  statusInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
  },
  scoreBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  scoreBig: {
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#111827',
    minWidth: 30,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  subMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  subMetricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  subMetricText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
    flexShrink: 1,
  },
  emptyCard: {
    padding: spacing.xl,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: typography.size.sm,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  footerBar: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  compareCtaBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  compareCtaBtnDisabled: {
    opacity: 0.85,
  },
  compareCtaText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
});
