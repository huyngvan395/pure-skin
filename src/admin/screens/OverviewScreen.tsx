import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { ScanTrendChart, SkinDonutChart } from '../components/AdminCharts';
import {
  IconCheckCircle,
  IconScan,
  IconSettings,
  IconUsers,
} from '../components/AdminIcons';
import {
  AdminButton,
  AdminCard,
  AiStatusBadge,
  EmptyState,
  ErrorBanner,
  KpiCard,
  SkeletonBlock,
  SkinTypeTag,
} from '../components/AdminUI';
import { fetchOverviewStats } from '../services/adminService';
import {
  adminColors,
  adminFont,
  adminRadius,
  getAvatarPalette,
  getInitials,
} from '../theme/adminTheme';
import { AdminRoute, AdminSessionUser, OverviewStatsPayload } from '../types';
import { exportToCsv, formatRelativeTimeVi } from '../utils/csvExport';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

export interface OverviewScreenProps {
  sessionUser: AdminSessionUser;
  globalSearch: string;
  syncVersion?: number;
  onNavigate: (route: AdminRoute) => void;
  onRegisterExporter: (fn: () => void) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const OverviewScreen: React.FC<OverviewScreenProps> = ({
  sessionUser,
  globalSearch,
  syncVersion = 0,
  onNavigate,
  onRegisterExporter,
  onToast,
}) => {
  const [range, setRange] = useState<'today' | '7d' | '30d'>('7d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<OverviewStatsPayload | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchOverviewStats();
    setData(res.data);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchOverviewStats().then(res => {
      if (cancelled) return;
      setData(res.data);
      setError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (syncVersion <= 0) return;
    let cancelled = false;
    fetchOverviewStats().then(res => {
      if (cancelled) return;
      setData(res.data);
      setError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [syncVersion]);

  useEffect(() => {
    onRegisterExporter(() => {
      if (!data) return;
      const rows = data.recentScans.map(s => [
        s.shortCode,
        s.userName,
        s.userEmail,
        s.detectedSkinType,
        s.detectedConcerns.join('; '),
        s.overallScore,
        s.aiStatus,
        s.createdAt,
      ]);
      exportToCsv(
        `pureskin-tong-quan-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          'Mã phiên',
          'Người dùng',
          'Email',
          'Loại da phát hiện',
          'Vấn đề chính',
          'Điểm da',
          'Trạng thái',
          'Thời gian',
        ],
        rows
      );
      onToast('success', 'Đã xuất báo cáo tổng quan (CSV UTF-8).');
    });
  }, [data, onRegisterExporter, onToast]);

  const q = globalSearch.trim().toLowerCase();
  const filteredRecentScans = (data?.recentScans || []).filter(s => {
    if (!q) return true;
    return (
      s.shortCode.toLowerCase().includes(q) ||
      s.userName.toLowerCase().includes(q) ||
      s.detectedSkinType.toLowerCase().includes(q) ||
      s.aiStatus.toLowerCase().includes(q)
    );
  });

  const activeTrendData =
    !data
      ? []
      : range === '30d'
      ? data.trend30d
      : range === 'today'
      ? data.trend7d.slice(-2)
      : data.trend7d;

  const rangeTitle = range === '30d' ? '30 ngày' : range === 'today' ? 'hôm nay' : '7 ngày';

  return (
    <View style={styles.page}>
      {/* Greeting & 3-Way Range Switcher (1:1 Figma Screen 01) */}
      <View style={styles.topRow}>
        <View style={{ gap: 3 }}>
          <Text style={styles.greeting}>Xin chào, {sessionUser.name || 'Huy Nguyễn'}</Text>
          <Text style={styles.greetingSub}>
            Cập nhật hôm nay · Theo dõi người dùng, lượt phân tích da và hệ thống
          </Text>
        </View>

        <View style={styles.segmented}>
          {(
            [
              { key: 'today', label: 'Hôm nay' },
              { key: '7d', label: '7 ngày' },
              { key: '30d', label: '30 ngày' },
            ] as const
          ).map(opt => {
            const active = range === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setRange(opt.key)}
                style={[styles.segmentBtn, active && styles.segmentBtnActive, webPointer]}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}

      {/* 4 KPI Cards (Icon Top-Left, Delta Top-Right — 1:1 Figma Screen 01) */}
      {loading && !data ? (
        <View style={styles.kpiGrid}>
          {[0, 1, 2, 3].map(i => (
            <AdminCard key={i} style={{ flex: 1, minWidth: 220, gap: 12 }}>
              <SkeletonBlock width="45%" height={24} />
              <SkeletonBlock width="50%" height={30} />
              <SkeletonBlock width="70%" height={12} />
            </AdminCard>
          ))}
        </View>
      ) : data ? (
        <View style={styles.kpiGrid}>
          <KpiCard
            title="Tổng người dùng"
            value={data.totalUsers.toLocaleString('vi-VN')}
            badgeText={`+${data.newUsersThisWeek} mới`}
            badgeTone="mint"
            subtitle={`+${data.newUsersThisWeek} tài khoản tuần này`}
            icon={<IconUsers size={17} color={adminColors.teal} />}
            iconBg={adminColors.softMint}
          />
          <KpiCard
            title="Người dùng hoạt động"
            value={data.activeUsers7d.toLocaleString('vi-VN')}
            badgeText={`${data.activeUsersPercent}%`}
            badgeTone="mint"
            subtitle={`${data.activeUsersPercent}% hoạt động 7 ngày`}
            icon={<IconScan size={17} color={adminColors.infoDark} />}
            iconBg={adminColors.infoBg}
          />
          <KpiCard
            title="Lượt scan trong ngày"
            value={data.scansToday.toLocaleString('vi-VN')}
            badgeText={`TB ${data.avgScoreToday}đ`}
            badgeTone="mint"
            subtitle={`TB 7 chỉ số · ${data.avgScoreToday}đ`}
            icon={<IconCheckCircle size={17} color={adminColors.purpleDark} />}
            iconBg={adminColors.purpleBg}
          />
          <KpiCard
            title="Tỉ lệ AI xử lý thành công"
            value={`${data.aiSuccessRate}%`}
            badgeText={data.errorRatePercent > 2 ? 'Cảnh báo' : 'Ổn định'}
            badgeTone={data.errorRatePercent > 2 ? 'warning' : 'mint'}
            subtitle={`Độ trễ TB ${data.avgLatencySec}s · ${data.errorRatePercent}% lỗi`}
            icon={<IconSettings size={17} color={adminColors.teal} />}
            iconBg={adminColors.softMint}
          />
        </View>
      ) : null}

      {/* Main Charts Row */}
      {data ? (
        <View style={styles.chartsRow}>
          <AdminCard style={styles.chartCardLarge}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Xu hướng lượt Scan da & Người dùng mới</Text>
                <Text style={styles.cardSub}>
                  So sánh {rangeTitle} gần nhất trên toàn hệ thống
                </Text>
              </View>
              <View style={styles.topLegend}>
                <View style={styles.topLegendItem}>
                  <View style={[styles.legendDot, { backgroundColor: adminColors.primary }]} />
                  <Text style={styles.legendText}>Lượt Scan da</Text>
                </View>
                <View style={styles.topLegendItem}>
                  <View style={[styles.legendDot, { backgroundColor: adminColors.rosePink }]} />
                  <Text style={styles.legendText}>Người dùng mới</Text>
                </View>
              </View>
            </View>
            <ScanTrendChart data={activeTrendData} rangeLabel={rangeTitle} />
          </AdminCard>

          <AdminCard style={styles.chartCardSide}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Phân bổ loại da & Vấn đề chính</Text>
                <Text style={styles.cardSub}>
                  Phân bổ trên tổng {data.totalUsers.toLocaleString('vi-VN')} hồ sơ người dùng
                </Text>
              </View>
            </View>
            <SkinDonutChart
              slices={data.skinDistribution}
              totalUsers={data.totalUsers}
              topConcerns={data.topConcerns}
            />
          </AdminCard>
        </View>
      ) : null}

      {/* Recent Skin Scans Table (7 columns matching Figma 01) */}
      <AdminCard style={{ padding: 0, overflow: 'hidden' }}>
        <View style={styles.tableTopBar}>
          <View>
            <Text style={styles.cardTitle}>Hoạt động phân tích da gần đây</Text>
            <Text style={styles.cardSub}>
              {filteredRecentScans.length} phiên phân tích mới nhất
            </Text>
          </View>
          <AdminButton
            label="Xem tất cả phiên scan →"
            variant="mintOutline"
            size="sm"
            onPress={() => onNavigate('ai_monitoring')}
          />
        </View>

        <View style={styles.tableHeader}>
          <Text style={[styles.th, { width: 105 }]}>MÃ PHIÊN</Text>
          <Text style={[styles.th, { flex: 1.5 }]}>NGƯỜI DÙNG</Text>
          <Text style={[styles.th, { flex: 1 }]}>LOẠI DA PHÁT HIỆN</Text>
          <Text style={[styles.th, { flex: 1.3 }]}>VẤN ĐỀ CHÍNH</Text>
          <Text style={[styles.th, { width: 98 }]}>ĐIỂM DA</Text>
          <Text style={[styles.th, { width: 128 }]}>TRẠNG THÁI</Text>
          <Text style={[styles.th, { width: 112, textAlign: 'right' }]}>THỜI GIAN</Text>
        </View>

        {loading && !data ? (
          <View style={{ padding: 20, gap: 12 }}>
            {[0, 1, 2, 3].map(i => (
              <SkeletonBlock key={i} height={38} />
            ))}
          </View>
        ) : filteredRecentScans.length === 0 ? (
          <EmptyState
            title="Chưa có phiên phân tích da nào"
            description="Khi người dùng thực hiện quét da trên ứng dụng PureSkin, dữ liệu sẽ hiển thị tại đây."
          />
        ) : (
          filteredRecentScans.map(scan => {
            const palette = getAvatarPalette(scan.userId);
            const scoreCol =
              scan.overallScore >= 78
                ? adminColors.successDark
                : scan.overallScore >= 65
                ? adminColors.warningDark
                : adminColors.errorDark;

            return (
              <View key={scan.id} style={styles.tr}>
                <Text style={[styles.codeCell, { width: 105 }]}>{scan.shortCode}</Text>
                <View style={[styles.userCell, { flex: 1.5 }]}>
                  <View style={[styles.miniAvatar, { backgroundColor: palette.bg }]}>
                    <Text style={[styles.miniAvatarText, { color: palette.fg }]}>
                      {getInitials(scan.userName)}
                    </Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.cellBold} numberOfLines={1}>
                      {scan.userName}
                    </Text>
                    <Text style={styles.cellSub} numberOfLines={1}>
                      {scan.userEmail}
                    </Text>
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <SkinTypeTag label={scan.detectedSkinType} />
                </View>
                <Text style={[styles.cellRegular, { flex: 1.3 }]} numberOfLines={1}>
                  {scan.detectedConcerns.slice(0, 2).join(', ') || 'Ổn định'}
                </Text>
                <Text style={[styles.scoreNum, { width: 98, color: scoreCol }]}>
                  {scan.overallScore} / 100
                </Text>
                <View style={{ width: 128 }}>
                  <AiStatusBadge status={scan.aiStatus} />
                </View>
                <Text style={[styles.cellSub, { width: 112, textAlign: 'right' }]}>
                  {formatRelativeTimeVi(scan.createdAt)}
                </Text>
              </View>
            );
          })
        )}
      </AdminCard>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    gap: 20,
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
  },
  greeting: {
    fontFamily: adminFont.family,
    fontSize: 22,
    fontWeight: '700',
    color: adminColors.textPrimary,
    letterSpacing: -0.4,
  },
  greetingSub: {
    fontFamily: adminFont.family,
    fontSize: 13,
    color: adminColors.textSubtle,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: adminColors.surface,
    borderWidth: 1,
    borderColor: adminColors.border,
    borderRadius: adminRadius.input,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 7,
  },
  segmentBtnActive: {
    backgroundColor: adminColors.softMint,
  },
  segmentText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: adminColors.textSubtle,
  },
  segmentTextActive: {
    color: adminColors.teal,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  chartsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  chartCardLarge: {
    flex: 1.65,
    minWidth: 460,
    gap: 14,
  },
  chartCardSide: {
    flex: 1,
    minWidth: 320,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  cardTitle: {
    fontFamily: adminFont.family,
    fontSize: 15.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  cardSub: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSubtle,
    marginTop: 2,
  },
  topLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  topLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '500',
    color: adminColors.textSubtle,
  },
  tableTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.border,
    gap: 12,
  },
  th: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '700',
    color: adminColors.textSubtle,
    letterSpacing: 0.4,
  },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
  },
  codeCell: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  userCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  miniAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '700',
  },
  cellBold: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '600',
    color: adminColors.textPrimary,
  },
  cellRegular: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSecondary,
  },
  cellSub: {
    fontFamily: adminFont.family,
    fontSize: 12,
    color: adminColors.textSubtle,
  },
  scoreNum: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '700',
  },
});
