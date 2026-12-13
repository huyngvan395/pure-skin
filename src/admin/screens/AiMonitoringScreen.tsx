import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { AiLatencyChart } from '../components/AdminCharts';
import {
  IconActivity,
  IconAlertTriangle,
  IconClock,
  IconRefresh,
  IconShield,
  IconTerminal,
} from '../components/AdminIcons';
import {
  AdminButton,
  AdminCard,
  AdminModal,
  AiStatusBadge,
  EmptyState,
  ErrorBanner,
  KpiCard,
  SkeletonBlock,
  SkinTypeTag,
} from '../components/AdminUI';
import { fetchAiMonitoring, retryAiScanSession } from '../services/adminService';
import {
  adminColors,
  adminFont,
  adminRadius,
  getAvatarPalette,
  getInitials,
} from '../theme/adminTheme';
import {
  AdminSessionUser,
  AdminSkinScanRecord,
  AiLogStatus,
  AiMonitoringPayload,
} from '../types';
import { exportToCsv, formatDateVi, formatTimeShortVi } from '../utils/csvExport';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

const LOG_TABS: ('Tất cả' | AiLogStatus)[] = [
  'Tất cả',
  'Thành công',
  'Đang xử lý',
  'Cảnh báo',
  'Lỗi AI',
];

export interface AiMonitoringScreenProps {
  sessionUser: AdminSessionUser;
  globalSearch: string;
  syncVersion?: number;
  onRegisterExporter: (fn: () => void) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AiMonitoringScreen: React.FC<AiMonitoringScreenProps> = ({
  sessionUser,
  globalSearch,
  syncVersion = 0,
  onRegisterExporter,
  onToast,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AiMonitoringPayload | null>(null);
  const [activeTab, setActiveTab] = useState<'Tất cả' | AiLogStatus>('Tất cả');
  const [inspectScan, setInspectScan] = useState<AdminSkinScanRecord | null>(null);
  const inspectScanRef = useRef<AdminSkinScanRecord | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  useEffect(() => {
    inspectScanRef.current = inspectScan;
  }, [inspectScan]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAiMonitoring();
    setData(res.data);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAiMonitoring().then(res => {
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
    fetchAiMonitoring().then(res => {
      if (cancelled) return;
      setData(res.data);
      setError(res.error);
      setLoading(false);
      const openScan = inspectScanRef.current;
      if (openScan) {
        const fresh = res.data.scans.find(s => s.id === openScan.id);
        if (fresh) setInspectScan(fresh);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [syncVersion]);

  const tabCounts = useMemo(() => {
    const scans = data?.scans || [];
    return {
      'Tất cả': scans.length,
      'Thành công': scans.filter(s => s.aiStatus === 'Thành công').length,
      'Đang xử lý': scans.filter(s => s.aiStatus === 'Đang xử lý').length,
      'Cảnh báo': scans.filter(s => s.aiStatus === 'Cảnh báo').length,
      'Lỗi AI': scans.filter(s => s.aiStatus === 'Lỗi AI').length,
    };
  }, [data]);

  const filteredScans = useMemo(() => {
    const list = data?.scans || [];
    const q = globalSearch.trim().toLowerCase();
    return list.filter(s => {
      if (activeTab !== 'Tất cả' && s.aiStatus !== activeTab) return false;
      if (q) {
        const hay = `${s.shortCode} ${s.userName} ${s.aiModel} ${s.detectedSkinType} ${s.aiStatus}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, activeTab, globalSearch]);

  useEffect(() => {
    onRegisterExporter(() => {
      const rows = filteredScans.map(s => [
        s.shortCode,
        s.userName,
        s.aiModel,
        `${s.overallScore}/100`,
        `${(s.aiLatencyMs / 1000).toFixed(2)}s`,
        `${s.aiConfidence}%`,
        s.aiStatus,
        s.aiErrorMessage || '',
        s.createdAt,
      ]);
      exportToCsv(
        `pureskin-nhat-ky-ai-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          'Mã phiên',
          'Người dùng',
          'Model xử lý',
          'Kết quả / Đầu ra',
          'Độ trễ',
          'Độ tin cậy',
          'Trạng thái',
          'Chi tiết lỗi',
          'Thời điểm',
        ],
        rows
      );
      onToast('success', `Đã xuất ${filteredScans.length} bản ghi nhật ký AI (CSV UTF-8).`);
    });
  }, [filteredScans, onRegisterExporter, onToast]);

  const handleRetryScan = async (scan: AdminSkinScanRecord) => {
    setRetryingId(scan.id);
    const res = await retryAiScanSession(scan, sessionUser.name);
    setRetryingId(null);

    if (!res.success) {
      onToast('error', res.error || 'Không thể chạy lại phiên phân tích AI.');
      return;
    }

    onToast('success', `Đã chạy lại phiên ${scan.shortCode} → Trạng thái: Thành công.`);
    if (inspectScan?.id === scan.id) {
      setInspectScan({ ...scan, aiStatus: 'Thành công', aiErrorMessage: null });
    }
    loadData();
  };

  const metricBars = data
    ? [
        { label: 'Độ ẩm', val: data.sevenMetricAverages.hydration, color: adminColors.primary },
        { label: 'Sắc tố', val: data.sevenMetricAverages.pigmentation, color: adminColors.purple },
        { label: 'Nếp nhăn', val: data.sevenMetricAverages.wrinkles, color: adminColors.success },
        { label: 'Độ đàn hồi', val: data.sevenMetricAverages.elasticity, color: adminColors.info },
        { label: 'Mẩn đỏ', val: data.sevenMetricAverages.redness, color: adminColors.rose },
        { label: 'Lỗ chân lông', val: data.sevenMetricAverages.pores, color: adminColors.warning },
        {
          label: 'Tổn thương UV',
          val: data.sevenMetricAverages.uvDamage,
          color: adminColors.teal,
          suffix: `% · ${
            data.sevenMetricAverages.uvDamage <= 30
              ? 'Thấp'
              : data.sevenMetricAverages.uvDamage <= 60
              ? 'Trung bình'
              : 'Cao'
          }`,
        },
      ]
    : [];

  return (
    <View style={styles.page}>
      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}

      {/* 4 AI Operations KPIs (1:1 Figma Screen 03) */}
      {loading && !data ? (
        <View style={styles.kpiGrid}>
          {[0, 1, 2, 3].map(i => (
            <AdminCard key={i} style={{ flex: 1, minWidth: 220, gap: 12 }}>
              <SkeletonBlock width="45%" height={24} />
              <SkeletonBlock width="45%" height={30} />
              <SkeletonBlock width="75%" height={12} />
            </AdminCard>
          ))}
        </View>
      ) : data ? (
        <View style={styles.kpiGrid}>
          <KpiCard
            title="Tổng lượt gọi AI (30 ngày)"
            value={data.totalCalls30d.toLocaleString('vi-VN')}
            badgeText="30 ngày"
            badgeTone="mint"
            subtitle={`${data.visionCalls30d} Vision · ${data.chatCalls30d} Chat AI`}
            icon={<IconActivity size={17} color={adminColors.teal} />}
            iconBg={adminColors.softMint}
          />
          <KpiCard
            title="Thời gian phản hồi TB"
            value={`${data.avgLatencySec}s`}
            badgeText="Ổn định"
            badgeTone="mint"
            subtitle={`P95: ${data.p95LatencySec}s · Mục tiêu < 2.5s`}
            icon={<IconClock size={17} color={adminColors.infoDark} />}
            iconBg={adminColors.infoBg}
          />
          <KpiCard
            title="Tỉ lệ lỗi API AI"
            value={`${data.errorRatePercent}%`}
            badgeText={data.errorCount === 0 ? '0 lỗi' : `${data.errorCount} lỗi`}
            badgeTone={data.errorRatePercent > 1.5 ? 'error' : 'mint'}
            subtitle={`${data.errorCount} / ${Math.max(data.scans.length, 1)} yêu cầu`}
            icon={<IconAlertTriangle size={17} color={adminColors.errorDark} />}
            iconBg={adminColors.errorSoft}
          />
          <KpiCard
            title="Phiên cảnh báo / Lỗi AI"
            value={`${data.warningOrErrorCount} phiên`}
            badgeText={data.warningOrErrorCount > 0 ? 'Cảnh báo' : 'Ổn định'}
            badgeTone={data.warningOrErrorCount > 0 ? 'warning' : 'mint'}
            subtitle={`${data.warningCount} cảnh báo ảnh · ${data.errorCount} lỗi AI`}
            icon={<IconShield size={17} color={adminColors.warningDark} />}
            iconBg={adminColors.warningBg}
          />
        </View>
      ) : null}

      {/* 24h Volume/Latency Chart + 7-Metric System Averages */}
      {data ? (
        <View style={styles.midRow}>
          <AdminCard style={{ flex: 1.55, minWidth: 440, gap: 12 }}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardTitle}>Lưu lượng gọi AI & Độ trễ theo giờ (24h)</Text>
                <Text style={styles.cardSub}>Tổng hợp lượt phân tích da và tư vấn AI</Text>
              </View>
              <View style={styles.topLegend}>
                <View style={styles.topLegendItem}>
                  <View style={[styles.legendDot, { backgroundColor: adminColors.primary }]} />
                  <Text style={styles.legendText}>Lượt gọi (cột)</Text>
                </View>
                <View style={styles.topLegendItem}>
                  <View style={[styles.legendDot, { backgroundColor: adminColors.tealDark }]} />
                  <Text style={styles.legendText}>Độ trễ TB (s)</Text>
                </View>
              </View>
            </View>
            <AiLatencyChart buckets={data.hourlyBuckets} />
          </AdminCard>

          <AdminCard style={{ flex: 1, minWidth: 320, gap: 14 }}>
            <View>
              <Text style={styles.cardTitle}>Trung bình 7 chỉ số da toàn hệ thống</Text>
              <Text style={styles.cardSub}>Trung bình 30 ngày gần nhất</Text>
            </View>
            <View style={{ gap: 11 }}>
              {metricBars.map(m => (
                <View key={m.label} style={styles.metricInlineRow}>
                  <Text style={styles.metricLabel}>{m.label}</Text>
                  <View style={styles.metricTrack}>
                    <View
                      style={[
                        styles.metricFill,
                        { width: `${Math.max(4, m.val)}%` as any, backgroundColor: m.color },
                      ]}
                    />
                  </View>
                  <Text style={styles.metricVal}>
                    {m.suffix ? `${m.val}${m.suffix}` : `${m.val} / 100`}
                  </Text>
                </View>
              ))}
            </View>
          </AdminCard>
        </View>
      ) : null}

      {/* AI Execution Log Table (1:1 Figma Screen 03) */}
      <AdminCard style={{ padding: 0, overflow: 'hidden' }}>
        <View style={styles.logHeaderBar}>
          <View style={styles.tabGroup}>
            {LOG_TABS.map(tab => {
              const active = activeTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  style={[styles.tabPill, active && styles.tabPillActive, webPointer]}
                >
                  <Text style={[styles.tabPillText, active && styles.tabPillTextActive]}>
                    {tab} ({tabCounts[tab]})
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.sortLabel}>Sắp xếp: Mới nhất ↓</Text>
        </View>

        <View style={styles.tableHeader}>
          <Text style={[styles.th, { width: 100 }]}>MÃ PHIÊN</Text>
          <Text style={[styles.th, { flex: 1.4 }]}>NGƯỜI DÙNG</Text>
          <Text style={[styles.th, { flex: 1.15 }]}>MODEL XỬ LÝ</Text>
          <Text style={[styles.th, { flex: 1.1 }]}>KẾT QUẢ / ĐẦU RA</Text>
          <Text style={[styles.th, { width: 104 }]}>PHẢN HỒI</Text>
          <Text style={[styles.th, { width: 124 }]}>TRẠNG THÁI</Text>
          <Text style={[styles.th, { width: 176, textAlign: 'right' }]}>HÀNH ĐỘNG</Text>
        </View>

        {loading && !data ? (
          <View style={{ padding: 20, gap: 12 }}>
            {[0, 1, 2, 3].map(i => (
              <SkeletonBlock key={i} height={40} />
            ))}
          </View>
        ) : filteredScans.length === 0 ? (
          <EmptyState
            title="Không có bản ghi nhật ký phù hợp"
            description="Thử chọn tab 'Tất cả' hoặc đợi người dùng thực hiện thêm phiên quét da mới."
          />
        ) : (
          filteredScans.slice(0, 30).map(scan => {
            const pal = getAvatarPalette(scan.userId);
            const resultColor =
              scan.aiStatus === 'Lỗi AI'
                ? adminColors.errorDark
                : scan.aiStatus === 'Cảnh báo'
                ? adminColors.warningDark
                : scan.aiStatus === 'Đang xử lý'
                ? adminColors.infoDark
                : adminColors.successDark;
            const resultText =
              scan.aiStatus === 'Lỗi AI'
                ? scan.aiErrorMessage || 'Lỗi kết nối Model'
                : scan.aiStatus === 'Cảnh báo'
                ? `Ảnh thiếu sáng (${scan.aiConfidence}%)`
                : scan.aiStatus === 'Đang xử lý'
                ? 'Đang trích xuất...'
                : `${scan.overallScore}/100 · Hợp lệ`;

            return (
              <View key={scan.id} style={styles.tr}>
                <Text style={[styles.codeCell, { width: 100 }]}>{scan.shortCode}</Text>
                <View style={[styles.userCell, { flex: 1.4 }]}>
                  <View style={[styles.miniAvatar, { backgroundColor: pal.bg }]}>
                    <Text style={[styles.miniAvatarText, { color: pal.fg }]}>
                      {getInitials(scan.userName)}
                    </Text>
                  </View>
                  <Text style={styles.cellBold} numberOfLines={1}>
                    {scan.userName}
                  </Text>
                </View>
                <View style={{ flex: 1.15, minWidth: 0 }}>
                  <Text style={styles.cellBold} numberOfLines={1}>
                    {scan.aiModel}
                  </Text>
                  <Text style={styles.cellSub} numberOfLines={1}>
                    Vision · 7 chỉ số
                  </Text>
                </View>
                <Text
                  style={[styles.resultCell, { flex: 1.1, color: resultColor }]}
                  numberOfLines={1}
                >
                  {resultText}
                </Text>
                <Text
                  style={[
                    styles.cellRegular,
                    { width: 104 },
                    scan.aiStatus === 'Lỗi AI' && { color: adminColors.errorDark },
                  ]}
                >
                  {formatTimeShortVi(scan.createdAt)} · {(scan.aiLatencyMs / 1000).toFixed(1)}s
                </Text>
                <View style={{ width: 124 }}>
                  <AiStatusBadge status={scan.aiStatus} />
                </View>
                <View style={styles.actionsCell}>
                  <AdminButton
                    label="Xem log"
                    variant="secondary"
                    size="xs"
                    onPress={() => setInspectScan(scan)}
                    leftIcon={<IconTerminal size={12} color={adminColors.textSecondary} />}
                  />
                  {scan.aiStatus !== 'Thành công' ? (
                    <AdminButton
                      label="Chạy lại"
                      variant="primary"
                      size="xs"
                      loading={retryingId === scan.id}
                      onPress={() => handleRetryScan(scan)}
                      leftIcon={<IconRefresh size={12} color={adminColors.textWhite} />}
                    />
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </AdminCard>

      {/* AI Log Inspection Modal (03b) */}
      <AdminModal
        visible={Boolean(inspectScan)}
        title={`Chi tiết kỹ thuật phiên ${inspectScan?.shortCode || ''}`}
        subtitle={
          inspectScan
            ? `${inspectScan.userName} · ${inspectScan.aiModel} · ${formatDateVi(
                inspectScan.createdAt
              )} ${formatTimeShortVi(inspectScan.createdAt)}`
            : ''
        }
        width={600}
        onClose={() => setInspectScan(null)}
        footer={
          inspectScan ? (
            <>
              <AdminButton
                label="Đóng"
                variant="secondary"
                onPress={() => setInspectScan(null)}
              />
              {inspectScan.aiStatus !== 'Thành công' ? (
                <AdminButton
                  label="Chạy lại phiên AI"
                  variant="primary"
                  loading={retryingId === inspectScan.id}
                  onPress={() => handleRetryScan(inspectScan)}
                />
              ) : null}
            </>
          ) : null
        }
      >
        {inspectScan ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <AiStatusBadge status={inspectScan.aiStatus} />
              <SkinTypeTag label={inspectScan.detectedSkinType} />
              <Text style={styles.cellSub}>
                Độ trễ: {(inspectScan.aiLatencyMs / 1000).toFixed(2)}s · Độ tin cậy:{' '}
                {inspectScan.aiConfidence}%
              </Text>
            </View>

            {inspectScan.aiErrorMessage || inspectScan.aiStatus === 'Cảnh báo' ? (
              <ErrorBanner
                tone={inspectScan.aiStatus === 'Cảnh báo' ? 'warning' : 'error'}
                message={
                  inspectScan.aiStatus === 'Cảnh báo'
                    ? inspectScan.aiErrorMessage ||
                      `Cảnh báo chất lượng ảnh đầu vào: Độ tin cậy ${inspectScan.aiConfidence}% (< ngưỡng 80%).`
                    : `Thông điệp lỗi AI: ${inspectScan.aiErrorMessage}`
                }
              />
            ) : null}

            <View style={styles.codeBlock}>
              <Text style={styles.codeText}>
                {JSON.stringify(
                  {
                    scan_id: inspectScan.id,
                    short_code: inspectScan.shortCode,
                    model: inspectScan.aiModel,
                    latency_ms: inspectScan.aiLatencyMs,
                    confidence_pct: inspectScan.aiConfidence,
                    status: inspectScan.aiStatus,
                    overall_score: inspectScan.overallScore,
                    detected_skin_type: inspectScan.detectedSkinType,
                    detected_concerns: inspectScan.detectedConcerns,
                    metrics: inspectScan.metrics,
                  },
                  null,
                  2
                )}
              </Text>
            </View>
          </View>
        ) : null}
      </AdminModal>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    gap: 18,
    paddingBottom: 32,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  midRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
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
  metricInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  metricLabel: {
    width: 102,
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: adminColors.textSecondary,
  },
  metricTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: adminColors.surfaceMuted,
    overflow: 'hidden',
  },
  metricFill: {
    height: '100%',
    borderRadius: 3,
  },
  metricVal: {
    width: 96,
    textAlign: 'right',
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  logHeaderBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
  },
  tabGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: adminRadius.full,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surface,
  },
  tabPillActive: {
    backgroundColor: adminColors.softMint,
    borderColor: adminColors.mintBorder,
  },
  tabPillText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '500',
    color: adminColors.textMuted,
  },
  tabPillTextActive: {
    color: adminColors.teal,
    fontWeight: '600',
  },
  sortLabel: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '500',
    color: adminColors.textSubtle,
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
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '700',
  },
  cellBold: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '600',
    color: adminColors.textPrimary,
  },
  resultCell: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '600',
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
  actionsCell: {
    width: 176,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
  },
  codeBlock: {
    backgroundColor: '#0F172A',
    borderRadius: adminRadius.lg,
    padding: 16,
  },
  codeText: {
    fontFamily: Platform.OS === 'web' ? 'monospace' : adminFont.family,
    fontSize: 12,
    color: '#E2E8F0',
    lineHeight: 18,
  },
});
