import React, { useMemo, useState } from 'react';
import {
  Image,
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
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { JournalRecord } from '../types';
import { resolveImageSource } from '../utils/imageSource';

interface JournalCalendarModalProps {
  visible: boolean;
  onClose: () => void;
  onAddNewEntry?: () => void;
}

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const CONDITION_ICON: Record<JournalRecord['skinCondition'], { icon: string; color: string }> = {
  'Da thường': { icon: 'happy-outline', color: colors.teal },
  'Căng': { icon: 'water-outline', color: colors.status.info },
  'Kích ứng': { icon: 'flame-outline', color: colors.status.error },
  'Dầu thừa': { icon: 'sparkles-outline', color: colors.status.warningDark },
  'Khô ráp': { icon: 'leaf-outline', color: colors.status.purple },
};

const toIso = (y: number, mZero: number, d: number) =>
  `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const extractIsoDate = (entry: JournalRecord): string => {
  if (entry.isoDate && /^\d{4}-\d{2}-\d{2}$/.test(entry.isoDate)) return entry.isoDate;
  const dmMatch = (entry.date || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmMatch) {
    return `${dmMatch[3]}-${dmMatch[2].padStart(2, '0')}-${dmMatch[1].padStart(2, '0')}`;
  }
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
};

export const JournalCalendarModal: React.FC<JournalCalendarModalProps> = ({
  visible,
  onClose,
  onAddNewEntry,
}) => {
  const { journalEntries } = useApp();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const todayIso = toIso(now.getFullYear(), now.getMonth(), now.getDate());
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, JournalRecord[]>();
    for (const e of journalEntries) {
      const iso = extractIsoDate(e);
      const list = map.get(iso) || [];
      list.push(e);
      map.set(iso, list);
    }
    return map;
  }, [journalEntries]);

  const monthCount = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    let total = 0;
    entriesByDate.forEach((list, key) => {
      if (key.startsWith(prefix)) total += list.length;
    });
    return total;
  }, [entriesByDate, viewYear, viewMonth]);

  const cells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const arr: Array<{ day: number | null; iso?: string }> = [];
    for (let i = 0; i < firstDow; i++) arr.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) arr.push({ day: d, iso: toIso(viewYear, viewMonth, d) });
    while (arr.length % 7 !== 0) arr.push({ day: null });
    return arr;
  }, [viewYear, viewMonth]);

  const selectedEntries = entriesByDate.get(selectedIso) || [];

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Lịch nhật ký làn da"
          subtitle={`${monthCount} nhật ký trong Tháng ${viewMonth + 1}, ${viewYear}`}
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Calendar Card (Figma 37:1771) */}
          <Card style={styles.calCard}>
            <View style={styles.monthHeader}>
              <TouchableOpacity onPress={() => shiftMonth(-1)} style={styles.navBtn}>
                <Ionicons name="chevron-back" size={18} color={colors.text.primary} />
              </TouchableOpacity>
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.monthTitle}>
                  Tháng {viewMonth + 1}, {viewYear}
                </Text>
                <Text style={styles.monthSub}>{monthCount} nhật ký trong tháng</Text>
              </View>
              <TouchableOpacity onPress={() => shiftMonth(1)} style={styles.navBtn}>
                <Ionicons name="chevron-forward" size={18} color={colors.text.primary} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map(w => (
                <Text key={w} style={styles.weekText}>
                  {w}
                </Text>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {cells.map((cell, i) => {
                if (!cell.day || !cell.iso) {
                  return <View key={`e_${i}`} style={styles.dayCell} />;
                }
                const dayEntries = entriesByDate.get(cell.iso) || [];
                const hasEntry = dayEntries.length > 0;
                const firstCond = dayEntries[0]?.skinCondition;
                const condMeta = firstCond ? CONDITION_ICON[firstCond] : null;
                const isSelected = selectedIso === cell.iso;

                return (
                  <TouchableOpacity
                    key={cell.iso}
                    style={[
                      styles.dayCell,
                      hasEntry && styles.dayCellMarked,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => setSelectedIso(cell.iso!)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.dayNum, hasEntry && styles.dayNumMarked]}>{cell.day}</Text>
                    {condMeta ? (
                      <Ionicons name={condMeta.icon as any} size={13} color={condMeta.color} />
                    ) : (
                      <View style={{ height: 13 }} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          {/* Selected Date Detail List */}
          <View style={styles.selectedHeaderRow}>
            <Text style={styles.selectedTitle}>Nhật ký ngày {selectedIso}</Text>
            {onAddNewEntry && (
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onAddNewEntry();
                }}
              >
                <Text style={styles.addLink}>+ Thêm mới</Text>
              </TouchableOpacity>
            )}
          </View>

          {selectedEntries.length === 0 ? (
            <Card style={styles.emptyDayCard}>
              <Ionicons name="calendar-outline" size={28} color={colors.text.light} />
              <Text style={styles.emptyDayText}>
                Chưa có nhật ký nào vào ngày {selectedIso}. Chọn một ngày được đánh dấu xanh trên lịch hoặc thêm ghi nhận mới.
              </Text>
              {onAddNewEntry && (
                <Button
                  title="Viết nhật ký hôm nay"
                  size="sm"
                  onPress={() => {
                    onClose();
                    onAddNewEntry();
                  }}
                />
              )}
            </Card>
          ) : (
            <View style={{ gap: 12 }}>
              {selectedEntries.map(entry => {
                const imgSource = resolveImageSource(entry.photoUri);
                return (
                  <Card key={entry.id} style={styles.entryCard}>
                    <View style={styles.entryTop}>
                      <Text style={styles.entryDate}>{entry.date}</Text>
                      <View style={styles.condBadge}>
                        <Text style={styles.condBadgeText}>{entry.skinCondition}</Text>
                      </View>
                    </View>

                    {imgSource && (
                      <Image source={imgSource} style={styles.entryPhoto} resizeMode="cover" />
                    )}

                    <Text style={styles.entryNote}>{entry.note}</Text>

                    {entry.tags && entry.tags.length > 0 && (
                      <View style={styles.tagsRow}>
                        {entry.tags.map((t, idx) => (
                          <View key={`${t}_${idx}`} style={styles.tagChip}>
                            <Text style={styles.tagChipText}>#{t}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    <View style={styles.metaRow}>
                      <View style={styles.metaItem}>
                        <Ionicons name="water" size={14} color={colors.status.info} />
                        <Text style={styles.metaText}>{entry.waterIntake}L nước</Text>
                      </View>
                      <View style={styles.metaItem}>
                        <Ionicons name="moon" size={14} color={colors.status.purple} />
                        <Text style={styles.metaText}>{entry.sleepHours}h ngủ</Text>
                      </View>
                    </View>
                  </Card>
                );
              })}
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
  calCard: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.slate,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navBtn: {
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
  monthSub: {
    fontSize: 11.5,
    color: colors.teal,
    marginTop: 2,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.light,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 0.92,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    gap: 2,
    marginBottom: 4,
  },
  dayCellMarked: {
    backgroundColor: colors.softMint,
  },
  dayCellSelected: {
    borderWidth: 2,
    borderColor: colors.teal,
  },
  dayNum: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.primary,
  },
  dayNumMarked: {
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  selectedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  addLink: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.teal,
  },
  emptyDayCard: {
    padding: 20,
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border.slate,
  },
  emptyDayText: {
    fontSize: 12.5,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 19,
  },
  entryCard: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 8,
  },
  entryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryDate: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.subtle,
  },
  condBadge: {
    backgroundColor: colors.softMint,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  condBadgeText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.teal,
  },
  entryPhoto: {
    width: '100%',
    height: 170,
    borderRadius: borderRadius.md,
  },
  entryNote: {
    fontSize: 13,
    color: colors.text.body,
    lineHeight: 19,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    backgroundColor: colors.background.subtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  tagChipText: {
    fontSize: 11,
    color: colors.text.slate,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: colors.text.subtle,
  },
});
