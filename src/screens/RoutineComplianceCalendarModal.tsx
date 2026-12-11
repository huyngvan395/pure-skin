import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';

interface RoutineComplianceCalendarModalProps {
  visible: boolean;
  onClose: () => void;
}

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const formatIso = (y: number, mZero: number, d: number) =>
  `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export const RoutineComplianceCalendarModal: React.FC<RoutineComplianceCalendarModalProps> = ({
  visible,
  onClose,
}) => {
  const { complianceLogs, toggleComplianceSlot } = useApp();
  const now = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-indexed
  const todayIso = formatIso(now.getFullYear(), now.getMonth(), now.getDate());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const logByDate = useMemo(() => {
    const map = new Map<string, (typeof complianceLogs)[number]>();
    for (const log of complianceLogs) {
      map.set(log.date, log);
    }
    return map;
  }, [complianceLogs]);

  const calendarCells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: { day: number | null; iso?: string }[] = [];
    for (let i = 0; i < firstDow; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: formatIso(viewYear, viewMonth, d) });
    }
    while (cells.length % 7 !== 0) cells.push({ day: null });
    return cells;
  }, [viewYear, viewMonth]);

  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const daysElapsed =
      viewYear === now.getFullYear() && viewMonth === now.getMonth()
        ? now.getDate()
        : new Date(viewYear, viewMonth + 1, 0).getDate();

    let fullDays = 0;
    let partialDays = 0;
    for (const log of complianceLogs) {
      if (!log.date.startsWith(prefix)) continue;
      if (log.morningDone && log.nightDone) fullDays += 1;
      else if (log.morningDone || log.nightDone) partialDays += 1;
    }

    // Calculate current consecutive streak up to today
    let streak = 0;
    const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    for (let i = 0; i < 90; i++) {
      const iso = formatIso(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      const rec = logByDate.get(iso);
      if (rec && (rec.morningDone || rec.nightDone)) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    const rate =
      daysElapsed > 0
        ? Math.min(100, Math.round(((fullDays + partialDays * 0.5) / daysElapsed) * 100))
        : 0;
    return { fullDays, partialDays, streak, rate };
  }, [complianceLogs, logByDate, viewYear, viewMonth, now]);

  const selectedLog = logByDate.get(selectedDate);

  const handleShiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor="#F8FAFC">
        <Header
          title="Lịch tuân thủ"
          subtitle="Theo dõi đều đặn Sáng & Tối mỗi ngày"
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Monthly KPI Hero (Figma 45:8 — Zero Streak Pill Overflow) */}
          <Card style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroLeftCol}>
                <Text style={styles.heroPercent}>{monthStats.rate}%</Text>
                <Text style={styles.heroLabel}>Mức độ đều đặn tháng này</Text>
              </View>
              <View style={styles.streakBadge}>
                <Ionicons name="flame" size={15} color={colors.status.warning} />
                <Text style={styles.streakText} numberOfLines={1}>
                  {monthStats.streak} ngày liên tiếp
                </Text>
              </View>
            </View>

            <View style={styles.summaryRow}>
              <View style={styles.summaryTile}>
                <Text style={styles.summaryNum}>{monthStats.fullDays}</Text>
                <Text style={styles.summarySub}>Ngày đủ Sáng & Tối</Text>
              </View>
              <View style={styles.summaryTile}>
                <Text style={styles.summaryNum}>{monthStats.partialDays}</Text>
                <Text style={styles.summarySub}>Ngày hoàn thành 1 buổi</Text>
              </View>
            </View>
          </Card>

          {/* Month Calendar Grid */}
          <Card style={styles.calendarCard}>
            <View style={styles.monthNavRow}>
              <TouchableOpacity onPress={() => handleShiftMonth(-1)} style={styles.monthNavBtn}>
                <Ionicons name="chevron-back" size={18} color={colors.text.primary} />
              </TouchableOpacity>
              <Text style={styles.monthTitle}>
                Tháng {viewMonth + 1}, {viewYear}
              </Text>
              <TouchableOpacity onPress={() => handleShiftMonth(1)} style={styles.monthNavBtn}>
                <Ionicons name="chevron-forward" size={18} color={colors.text.primary} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekHeaderRow}>
              {WEEKDAYS.map(w => (
                <Text key={w} style={styles.weekHeaderText}>
                  {w}
                </Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <View key={`empty_${idx}`} style={styles.dayCell} />;
                }
                const log = logByDate.get(cell.iso);
                const isFull = Boolean(log?.morningDone && log?.nightDone);
                const isPartial = Boolean(log && (log.morningDone || log.nightDone) && !isFull);
                const isSelected = selectedDate === cell.iso;
                const isToday = todayIso === cell.iso;

                return (
                  <TouchableOpacity
                    key={cell.iso}
                    style={[
                      styles.dayCell,
                      isFull && styles.dayCellFull,
                      isPartial && styles.dayCellPartial,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => setSelectedDate(cell.iso!)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        isFull && styles.dayNumFull,
                        isToday && !isFull && styles.dayNumToday,
                      ]}
                    >
                      {cell.day}
                    </Text>
                    <View style={styles.dotRow}>
                      {log?.morningDone && <View style={styles.dotMorning} />}
                      {log?.nightDone && <View style={styles.dotNight} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Legend */}
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendSwatch, { backgroundColor: colors.primary }]} />
                <Text style={styles.legendText}>Đủ Sáng & Tối</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendSwatch, { backgroundColor: colors.status.warningBg, borderWidth: 1, borderColor: colors.status.warning }]} />
                <Text style={styles.legendText}>1 buổi</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendSwatch, { backgroundColor: colors.background.subtle }]} />
                <Text style={styles.legendText}>Chưa ghi nhận</Text>
              </View>
            </View>
          </Card>

          {/* Selected Day Interactive Check-in Card */}
          <Card style={styles.dayDetailCard}>
            <Text style={styles.dayDetailTitle}>Chi tiết ngày {selectedDate}</Text>
            <Text style={styles.dayDetailSub}>
              Chạm để đánh dấu hoàn thành chu trình Sáng / Tối và đồng bộ Supabase
            </Text>

            <View style={styles.slotToggleRow}>
              <TouchableOpacity
                style={[
                  styles.slotBtn,
                  selectedLog?.morningDone && styles.slotBtnActive,
                ]}
                onPress={() => toggleComplianceSlot(selectedDate, 'morning')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={selectedLog?.morningDone ? 'checkmark-circle' : 'sunny-outline'}
                  size={20}
                  color={selectedLog?.morningDone ? colors.teal : colors.text.subtle}
                />
                <Text
                  style={[
                    styles.slotBtnText,
                    selectedLog?.morningDone && styles.slotBtnTextActive,
                  ]}
                >
                  Chu trình Sáng
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.slotBtn,
                  selectedLog?.nightDone && styles.slotBtnActive,
                ]}
                onPress={() => toggleComplianceSlot(selectedDate, 'night')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={selectedLog?.nightDone ? 'checkmark-circle' : 'moon-outline'}
                  size={20}
                  color={selectedLog?.nightDone ? colors.teal : colors.text.subtle}
                />
                <Text
                  style={[
                    styles.slotBtnText,
                    selectedLog?.nightDone && styles.slotBtnTextActive,
                  ]}
                >
                  Chu trình Tối
                </Text>
              </TouchableOpacity>
            </View>
          </Card>

          {complianceLogs.length === 0 && (
            <View style={styles.emptyHintBox}>
              <Ionicons name="information-circle-outline" size={18} color={colors.teal} />
              <Text style={styles.emptyHintText}>
                Bạn chưa có lịch sử tuân thủ nào. Khi bạn tích hoàn thành các bước ở màn Chu trình hoặc bấm đánh dấu ở trên, lịch tháng sẽ tự động cập nhật chuỗi ngày đều đặn.
              </Text>
            </View>
          )}
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  closeBtn: { padding: 6 },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 40,
    gap: 16,
  },
  heroCard: {
    padding: 16,
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
    gap: 14,
    overflow: 'hidden',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroLeftCol: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  heroPercent: {
    fontSize: 32,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
    lineHeight: 38,
  },
  heroLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
    marginTop: 2,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 5,
    backgroundColor: colors.background.white,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.status.warningBorder,
  },
  streakText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryTile: {
    flex: 1,
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  summaryNum: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  summarySub: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  calendarCard: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.slate,
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  monthNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  weekHeaderRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekHeaderText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.light,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    marginBottom: 4,
  },
  dayCellFull: {
    backgroundColor: colors.primary,
  },
  dayCellPartial: {
    backgroundColor: colors.status.warningBg,
  },
  dayCellSelected: {
    borderWidth: 2,
    borderColor: colors.teal,
  },
  dayNum: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.primary,
  },
  dayNumFull: {
    color: colors.text.slateDark,
    fontWeight: typography.weight.bold,
  },
  dayNumToday: {
    color: colors.teal,
    fontWeight: typography.weight.bold,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 3,
    marginTop: 2,
    height: 5,
  },
  dotMorning: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.teal,
  },
  dotNight: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.status.purple,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 11,
    color: colors.text.subtle,
  },
  dayDetailCard: {
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 8,
  },
  dayDetailTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  dayDetailSub: {
    fontSize: 12,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  slotToggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  slotBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  slotBtnActive: {
    backgroundColor: colors.softMint,
    borderColor: colors.primary,
  },
  slotBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.secondary,
  },
  slotBtnTextActive: {
    color: colors.teal,
    fontWeight: typography.weight.bold,
  },
  emptyHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.canvas,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.slate,
    padding: 12,
  },
  emptyHintText: {
    flex: 1,
    fontSize: 12,
    color: colors.text.slate,
    lineHeight: 18,
  },
});
