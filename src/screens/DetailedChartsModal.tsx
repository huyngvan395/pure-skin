import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import Svg, { Path, Circle, Defs, LinearGradient as SvgGrad, Stop, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';

const SCREEN_W =
  Platform.OS === 'web'
    ? Math.min(Dimensions.get('window').width, 412)
    : Dimensions.get('window').width;
const CHART_W = Math.max(240, SCREEN_W - 112);
const CHART_H = 164;
const PAD_X = 12;
const PAD_Y = 14;

type DeepTab = 'redness' | 'hydration' | 'sleep' | 'steps';

interface DetailedChartsModalProps {
  visible: boolean;
  onClose: () => void;
}

const TABS: { id: DeepTab; label: string; unit: string; color: string; title: string }[] = [
  { id: 'redness', label: 'Mẩn đỏ', unit: '%', color: '#EF4444', title: 'Tiến trình dịu da & giảm mẩn đỏ' },
  { id: 'hydration', label: 'Độ ẩm', unit: '%', color: '#55DBBA', title: 'Tiến trình giữ ẩm tầng sâu' },
  { id: 'sleep', label: 'Giấc ngủ', unit: 'h', color: '#6366F1', title: 'Thời lượng giấc ngủ từ Nhật ký' },
  { id: 'steps', label: 'Bước', unit: '%', color: '#0D9488', title: 'Tỉ lệ hoàn thành chu trình' },
];

export const DetailedChartsModal: React.FC<DetailedChartsModalProps> = ({
  visible,
  onClose,
}) => {
  const { scanHistory, journalEntries, complianceLogs } = useApp();
  const [activeTab, setActiveTab] = useState<DeepTab>('redness');
  const [periodDays, setPeriodDays] = useState<7 | 30 | 90>(30);

  const tabMeta = TABS.find(t => t.id === activeTab) || TABS[0];

  const series = useMemo(() => {
    const limit = periodDays === 7 ? 7 : periodDays === 30 ? 12 : 18;
    if (activeTab === 'redness' || activeTab === 'hydration') {
      const scans = [...scanHistory].slice(0, limit).reverse();
      return scans.map((s, i) => ({
        label: s.date || `Lần ${i + 1}`,
        value: activeTab === 'redness' ? s.metrics.redness.score : s.metrics.hydration.score,
      }));
    }
    if (activeTab === 'sleep') {
      const logs = [...journalEntries].slice(0, limit).reverse();
      return logs.map((j, i) => ({
        label: j.date || `Ngày ${i + 1}`,
        value: Number(j.sleepHours || 7),
      }));
    }
    const comp = [...complianceLogs].slice(0, limit).reverse();
    return comp.map((c, i) => ({
      label: c.date.slice(5) || `Ngày ${i + 1}`,
      value: Math.round(((c.morningDone ? 1 : 0) + (c.nightDone ? 1 : 0)) * 50),
    }));
  }, [activeTab, periodDays, scanHistory, journalEntries, complianceLogs]);

  const stats = useMemo(() => {
    if (series.length === 0) return { avg: 0, max: 0, min: 0, delta: 0 };
    const vals = series.map(s => s.value);
    const sum = vals.reduce((a, b) => a + b, 0);
    return {
      avg: Number((sum / vals.length).toFixed(1)),
      max: Math.max(...vals),
      min: Math.min(...vals),
      delta: Number((vals[vals.length - 1] - vals[0]).toFixed(1)),
    };
  }, [series]);

  const yMin = activeTab === 'sleep' ? 0 : Math.max(0, Math.floor((stats.min - 10) / 10) * 10);
  const yMax = activeTab === 'sleep' ? 10 : Math.min(100, Math.ceil((stats.max + 10) / 10) * 10 || 100);
  const ySpan = Math.max(1, yMax - yMin);
  const yTicks = [yMax, Math.round(yMin + ySpan * 0.66), Math.round(yMin + ySpan * 0.33), yMin];

  const points = series.map((pt, idx) => {
    const ratioX = series.length <= 1 ? 0.5 : idx / (series.length - 1);
    const x = PAD_X + ratioX * (CHART_W - PAD_X * 2);
    const ratioY = (pt.value - yMin) / ySpan;
    const y = CHART_H - PAD_Y - Math.max(0, Math.min(1, ratioY)) * (CHART_H - PAD_Y * 2);
    return { x, y, value: pt.value, label: pt.label };
  });

  const linePath = points.reduce((acc, p, idx) => {
    if (idx === 0) return `M ${p.x} ${p.y}`;
    const prev = points[idx - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
  }, '');

  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x} ${CHART_H - PAD_Y} L ${points[0].x} ${CHART_H - PAD_Y} Z`
      : '';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header title="Biểu đồ chi tiết" subtitle={`${periodDays} ngày qua`} onBack={onClose} />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* 4 Metric Tabs (Synced with Figma 37:1379) */}
          <View style={styles.tabStrip}>
            {TABS.map(t => {
              const active = activeTab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                  onPress={() => setActiveTab(t.id)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[styles.tabText, active && styles.tabTextActive]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Period Pills */}
          <View style={styles.periodRow}>
            {([7, 30, 90] as const).map(days => {
              const active = periodDays === days;
              return (
                <TouchableOpacity
                  key={days}
                  style={[styles.periodPill, active && styles.periodPillActive]}
                  onPress={() => setPeriodDays(days)}
                >
                  <Text style={[styles.periodText, active && styles.periodTextActive]}>
                    {days} ngày qua
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Chart Card with Y-Axis & Gridlines */}
          <Card style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.chartTitle}>{tabMeta.title}</Text>
                <Text style={styles.chartSub}>
                  Dữ liệu thực tế ({series.length} điểm đo)
                </Text>
              </View>
              {series.length >= 2 && (
                <View style={[styles.deltaBadge, { backgroundColor: stats.delta >= 0 ? colors.softMint : '#FEF2F2' }]}>
                  <Text style={[styles.deltaText, { color: stats.delta >= 0 ? colors.teal : '#DC2626' }]}>
                    {stats.delta >= 0 ? `+${stats.delta}` : stats.delta}{tabMeta.unit}
                  </Text>
                </View>
              )}
            </View>

            {series.length < 2 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="analytics-outline" size={30} color={colors.text.light} />
                <Text style={styles.emptyText}>
                  Cần tối thiểu 2 bản ghi thật cho mục &ldquo;{tabMeta.label}&rdquo; để vẽ đường xu hướng chi tiết.
                </Text>
              </View>
            ) : (
              <View style={styles.chartWrap}>
                <View style={styles.yAxisCol}>
                  {yTicks.map((tk, i) => (
                    <Text key={`yt-${i}`} style={styles.yTickText}>
                      {tk}
                    </Text>
                  ))}
                </View>

                <View style={{ flex: 1 }}>
                  <Svg width={CHART_W} height={CHART_H}>
                    <Defs>
                      <SvgGrad id="deepAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={tabMeta.color} stopOpacity="0.26" />
                        <Stop offset="1" stopColor={tabMeta.color} stopOpacity="0.02" />
                      </SvgGrad>
                    </Defs>

                    {yTicks.map((_, idx) => {
                      const gy = PAD_Y + (idx / (yTicks.length - 1)) * (CHART_H - PAD_Y * 2);
                      return (
                        <Line
                          key={`gl-${idx}`}
                          x1={PAD_X}
                          y1={gy}
                          x2={CHART_W - PAD_X}
                          y2={gy}
                          stroke="#EEF2F6"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                        />
                      );
                    })}

                    <Path d={areaPath} fill="url(#deepAreaGrad)" />
                    <Path
                      d={linePath}
                      fill="none"
                      stroke={tabMeta.color}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    {points.map((p, idx) => (
                      <Circle
                        key={`pt-${idx}`}
                        cx={p.x}
                        cy={p.y}
                        r="4.5"
                        fill="#FFFFFF"
                        stroke={tabMeta.color}
                        strokeWidth="2.5"
                      />
                    ))}
                  </Svg>

                  <View style={styles.xAxisRow}>
                    <Text style={styles.xTickText}>{series[0]?.label}</Text>
                    {series.length > 2 && (
                      <Text style={styles.xTickText}>
                        {series[Math.floor(series.length / 2)]?.label}
                      </Text>
                    )}
                    <Text style={styles.xTickText}>{series[series.length - 1]?.label}</Text>
                  </View>
                </View>
              </View>
            )}
          </Card>

          {/* 3 Summary Stat Cards */}
          <View style={styles.kpiRow}>
            <Card style={styles.kpiCard}>
              <Text style={styles.kpiVal}>{stats.avg}{tabMeta.unit}</Text>
              <Text style={styles.kpiLbl}>Trung bình</Text>
            </Card>
            <Card style={styles.kpiCard}>
              <Text style={[styles.kpiVal, { color: colors.teal }]}>{stats.max}{tabMeta.unit}</Text>
              <Text style={styles.kpiLbl}>Cao nhất</Text>
            </Card>
            <Card style={styles.kpiCard}>
              <Text style={styles.kpiVal}>{stats.min}{tabMeta.unit}</Text>
              <Text style={styles.kpiLbl}>Thấp nhất</Text>
            </Card>
          </View>
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 14,
    paddingBottom: 32,
  },
  tabStrip: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabPillActive: {
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  tabText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: '#4B5563',
  },
  tabTextActive: {
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#111827',
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  periodPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: '#F3F4F6',
  },
  periodPillActive: {
    backgroundColor: colors.softMint,
  },
  periodText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  periodTextActive: {
    color: colors.teal,
    fontFamily: typography.fontFamily.semibold,
  },
  chartCard: {
    padding: 16,
    marginBottom: 14,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  chartTitle: {
    fontSize: 15.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  chartSub: {
    fontSize: 12,
    color: colors.text.subtle,
    marginTop: 2,
  },
  deltaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  deltaText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  chartWrap: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  yAxisCol: {
    width: 30,
    height: CHART_H,
    justifyContent: 'space-between',
    paddingVertical: PAD_Y - 5,
    alignItems: 'flex-end',
    paddingRight: 6,
  },
  yTickText: {
    fontSize: 10.5,
    color: colors.text.light,
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: PAD_X,
    marginTop: 4,
  },
  xTickText: {
    fontSize: 10.5,
    color: colors.text.subtle,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 30,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 19,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  kpiVal: {
    fontSize: 19,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  kpiLbl: {
    fontSize: 11.5,
    color: colors.text.subtle,
    marginTop: 3,
  },
});
