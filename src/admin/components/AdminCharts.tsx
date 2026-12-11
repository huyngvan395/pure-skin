import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { adminColors, adminFont, adminRadius } from '../theme/adminTheme';
import { DistributionSlice, TrendPoint } from '../types';

// ============================================================================
// SCREEN 01: SCAN & NEW USER TREND CHART (Synced with Figma 01: Mint + Rose Dashed)
// ============================================================================
export const ScanTrendChart: React.FC<{ data: TrendPoint[]; rangeLabel?: string }> = ({
  data,
  rangeLabel = '7 ngày',
}) => {
  const width = 680;
  const height = 216;
  const padL = 24;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const safeData = data.length > 0 ? data : [{ label: '--', dateKey: '', scans: 0, newUsers: 0 }];
  const maxVal = Math.max(4, ...safeData.map(d => Math.max(d.scans, d.newUsers)));
  const yCeiling = Math.ceil(maxVal / 4) * 4;

  const stepX = safeData.length > 1 ? plotW / (safeData.length - 1) : 0;
  const toX = (i: number) => padL + (safeData.length > 1 ? i * stepX : plotW / 2);
  const toY = (v: number) => padT + plotH - (v / yCeiling) * plotH;

  const buildSmoothPath = (values: number[]) => {
    if (values.length === 0) return '';
    if (values.length === 1) return `M ${toX(0)} ${toY(values[0])}`;
    let d = `M ${toX(0)} ${toY(values[0])}`;
    for (let i = 0; i < values.length - 1; i++) {
      const x1 = toX(i);
      const y1 = toY(values[i]);
      const x2 = toX(i + 1);
      const y2 = toY(values[i + 1]);
      const cx = (x1 + x2) / 2;
      d += ` C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
    }
    return d;
  };

  const scanVals = safeData.map(d => d.scans);
  const userVals = safeData.map(d => d.newUsers);
  const scanLine = buildSmoothPath(scanVals);
  const userLine = buildSmoothPath(userVals);

  const areaPath =
    safeData.length > 1
      ? `${scanLine} L ${toX(safeData.length - 1)} ${padT + plotH} L ${toX(0)} ${padT + plotH} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(r => Math.round(yCeiling * r));
  const labelStride = safeData.length > 10 ? Math.ceil(safeData.length / 7) : 1;

  // Compute peak day and total scans for Figma footer bar
  let peakIdx = 0;
  let totalScans = 0;
  safeData.forEach((pt, idx) => {
    totalScans += pt.scans;
    if (pt.scans >= safeData[peakIdx].scans) peakIdx = idx;
  });
  const peakPoint = safeData[peakIdx];
  const avgScans = safeData.length > 0 ? totalScans / safeData.length : 0;
  const peakDeltaPct =
    avgScans > 0 && peakPoint && peakPoint.scans > avgScans
      ? (((peakPoint.scans - avgScans) / avgScans) * 100).toFixed(1)
      : null;

  return (
    <View style={{ width: '100%', gap: 10 }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="scanMintFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={adminColors.primary} stopOpacity="0.28" />
            <Stop offset="100%" stopColor={adminColors.primary} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>

        {yTicks.map((tick, idx) => {
          const y = toY(tick);
          return (
            <Line
              key={idx}
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke={adminColors.borderSubtle}
              strokeWidth="1"
            />
          );
        })}

        {/* Vertical highlight guide at peak */}
        {safeData.length > 1 ? (
          <Line
            x1={toX(peakIdx)}
            y1={padT}
            x2={toX(peakIdx)}
            y2={padT + plotH}
            stroke={adminColors.primary}
            strokeWidth="1"
            strokeDasharray="4,4"
            opacity="0.6"
          />
        ) : null}

        {areaPath ? <Path d={areaPath} fill="url(#scanMintFill)" /> : null}
        {scanLine ? (
          <Path
            d={scanLine}
            fill="none"
            stroke={adminColors.teal}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        ) : null}
        {userLine ? (
          <Path
            d={userLine}
            fill="none"
            stroke={adminColors.rosePink}
            strokeWidth="2"
            strokeDasharray="5,4"
            strokeLinecap="round"
          />
        ) : null}

        {safeData.map((pt, i) => {
          const showPoint =
            safeData.length <= 10 || i === safeData.length - 1 || i % labelStride === 0;
          const x = toX(i);
          const isPeak = i === peakIdx;
          return (
            <React.Fragment key={pt.dateKey || i}>
              {showPoint ? (
                <>
                  <Circle
                    cx={x}
                    cy={toY(pt.scans)}
                    r={isPeak ? '4.5' : '3.5'}
                    fill={isPeak ? adminColors.primary : adminColors.surface}
                    stroke={isPeak ? adminColors.surface : adminColors.teal}
                    strokeWidth="2"
                  />
                  <SvgText
                    x={x}
                    y={height - 8}
                    fontSize="11"
                    fontWeight={isPeak ? '700' : '400'}
                    fill={isPeak ? adminColors.teal : adminColors.textLight}
                    textAnchor="middle"
                  >
                    {pt.label}
                  </SvgText>
                </>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>

      {/* Figma Footer Summary Pill Bar */}
      <View style={styles.summaryBar}>
        <Text style={styles.summaryLeft}>
          Đỉnh điểm kỳ: {peakPoint?.label || '--'} — {(peakPoint?.scans ?? 0).toLocaleString('vi-VN')} lượt scan
          {peakDeltaPct ? ` (+${peakDeltaPct}% so với trung bình)` : ''}
        </Text>
        <Text style={styles.summaryRight}>
          Tổng {rangeLabel}: {totalScans.toLocaleString('vi-VN')} lượt scan
        </Text>
      </View>
    </View>
  );
};

// ============================================================================
// SCREEN 01: SKIN TYPE DONUT + TOP 3 CONCERNS (Synced with Figma Palette)
// ============================================================================
const FIGMA_SKIN_DONUT_COLORS: Record<string, string> = {
  'Da hỗn hợp': adminColors.primary,
  'Da dầu': adminColors.info,
  'Da khô': adminColors.warning,
  'Da nhạy cảm': adminColors.rose,
  'Da thường': adminColors.purple,
};

const CONCERN_BAR_COLORS = [adminColors.primary, adminColors.info, adminColors.rose];

export const SkinDonutChart: React.FC<{
  slices: DistributionSlice[];
  totalUsers: number;
  topConcerns: DistributionSlice[];
}> = ({ slices, totalUsers, topConcerns }) => {
  const size = 144;
  const radius = 50;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  const coloredSlices = slices.map(s => ({
    ...s,
    color: FIGMA_SKIN_DONUT_COLORS[s.label] || s.color,
  }));

  const nonZero = coloredSlices.filter(s => s.count > 0);
  const total = nonZero.reduce((acc, s) => acc + s.count, 0) || 1;
  const donutSegments = nonZero.reduce<
    { label: string; color: string; dashLength: number; offset: number; endRatio: number }[]
  >((acc, slice) => {
    const startRatio = acc.length > 0 ? acc[acc.length - 1].endRatio : 0;
    const ratio = slice.count / total;
    acc.push({
      label: slice.label,
      color: slice.color,
      dashLength: Math.max(2, ratio * circumference - 2),
      offset: -startRatio * circumference,
      endRatio: startRatio + ratio,
    });
    return acc;
  }, []);

  return (
    <View style={{ gap: 18 }}>
      <View style={styles.donutWrap}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={adminColors.surfaceMuted}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {donutSegments.map(seg => (
              <Circle
                key={seg.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={seg.color}
                strokeWidth={strokeWidth}
                fill="none"
                strokeDasharray={`${seg.dashLength} ${circumference}`}
                strokeDashoffset={seg.offset}
                rotation="-90"
                origin={`${size / 2}, ${size / 2}`}
              />
            ))}
          </Svg>
          <View style={styles.donutCenter}>
            <Text style={styles.donutTotal}>
              {totalUsers >= 1000
                ? `${(totalUsers / 1000).toFixed(1)}k`
                : totalUsers.toLocaleString('vi-VN')}
            </Text>
            <Text style={styles.donutCenterSub}>Hồ sơ da</Text>
          </View>
        </View>

        <View style={styles.donutLegend}>
          {coloredSlices.slice(0, 5).map(s => (
            <View key={s.label} style={styles.donutLegendRow}>
              <View style={styles.donutLegendLeft}>
                <View style={[styles.dot, { backgroundColor: s.color }]} />
                <Text style={styles.donutLabel}>{s.label}</Text>
              </View>
              <Text style={styles.donutPct}>{s.percent}%</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.concernsDivider} />

      <View style={{ gap: 10 }}>
        <Text style={styles.subHeading}>Vấn đề da phổ biến</Text>
        {topConcerns.length === 0 ? (
          <Text style={styles.mutedSmall}>Chưa có dữ liệu vấn đề da từ người dùng.</Text>
        ) : (
          topConcerns.map((c, idx) => (
            <View key={c.label} style={{ gap: 5 }}>
              <View style={styles.barHeader}>
                <Text style={styles.barLabel}>{c.label}</Text>
                <Text style={styles.barPct}>{c.percent}%</Text>
              </View>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.max(8, c.percent)}%` as any,
                      backgroundColor: CONCERN_BAR_COLORS[idx] || adminColors.primary,
                    },
                  ]}
                />
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );
};

// ============================================================================
// SCREEN 03: AI CALL VOLUME & LATENCY CHART (Synced with Figma 03: Mint Bars + Dark Teal Line)
// ============================================================================
export const AiLatencyChart: React.FC<{
  buckets: { hourLabel: string; count: number; avgLatencySec: number }[];
}> = ({ buckets }) => {
  const width = 620;
  const height = 216;
  const padL = 20;
  const padR = 20;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const safe = buckets.length > 0 ? buckets : [{ hourLabel: '00h', count: 0, avgLatencySec: 1 }];
  const maxCount = Math.max(4, ...safe.map(b => b.count));
  const maxLatency = Math.max(2.5, ...safe.map(b => b.avgLatencySec));

  let peakIdx = 0;
  safe.forEach((b, idx) => {
    if (b.count >= safe[peakIdx].count) peakIdx = idx;
  });

  const slotW = plotW / safe.length;
  const barW = Math.min(34, slotW * 0.44);

  const latencyPath = safe
    .map((b, i) => {
      const x = padL + i * slotW + slotW / 2;
      const y = padT + plotH - (b.avgLatencySec / maxLatency) * plotH * 0.85;
      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  return (
    <View style={{ width: '100%' }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {[0, 0.33, 0.66, 1].map((r, idx) => {
          const y = padT + plotH - r * plotH;
          return (
            <Line
              key={idx}
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke={adminColors.borderSubtle}
              strokeWidth="1"
            />
          );
        })}

        {safe.map((b, i) => {
          const cx = padL + i * slotW + slotW / 2;
          const ratio = b.count / maxCount;
          const barH = Math.max(14, ratio * plotH);
          const y = padT + plotH - barH;
          const isPeak = i === peakIdx && b.count > 0;
          const fillCol = isPeak
            ? adminColors.success
            : ratio > 0.45
            ? adminColors.primary
            : adminColors.mintBorderStrong;
          return (
            <React.Fragment key={b.hourLabel}>
              <Rect
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={barH}
                rx="7"
                fill={fillCol}
              />
              <SvgText
                x={cx}
                y={height - 8}
                fontSize="11"
                fontWeight={isPeak ? '700' : '400'}
                fill={isPeak ? adminColors.teal : adminColors.textLight}
                textAnchor="middle"
              >
                {b.hourLabel}
              </SvgText>
            </React.Fragment>
          );
        })}

        {latencyPath ? (
          <Path
            d={latencyPath}
            fill="none"
            stroke={adminColors.tealDark}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {safe.map((b, i) => {
          if (i !== peakIdx && i !== Math.floor(safe.length / 2)) return null;
          const cx = padL + i * slotW + slotW / 2;
          const cy = padT + plotH - (b.avgLatencySec / maxLatency) * plotH * 0.85;
          return (
            <Circle
              key={`dot-${b.hourLabel}`}
              cx={cx}
              cy={cy}
              r="4.5"
              fill={adminColors.tealDark}
              stroke={adminColors.surface}
              strokeWidth="2"
            />
          );
        })}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: adminColors.canvas,
    borderRadius: adminRadius.input,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  summaryLeft: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '500',
    color: adminColors.textSecondary,
  },
  summaryRight: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '700',
    color: adminColors.teal,
  },
  donutWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutTotal: {
    fontFamily: adminFont.family,
    fontSize: 20,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  donutCenterSub: {
    fontFamily: adminFont.family,
    fontSize: 11,
    color: adminColors.textSubtle,
  },
  donutLegend: {
    flex: 1,
    gap: 8,
  },
  donutLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  donutLegendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  donutLabel: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSecondary,
    fontWeight: '500',
  },
  donutPct: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  concernsDivider: {
    height: 1,
    backgroundColor: adminColors.borderSubtle,
  },
  subHeading: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  mutedSmall: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSubtle,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  barLabel: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: adminColors.textSecondary,
  },
  barPct: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: adminColors.surfaceMuted,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
});
