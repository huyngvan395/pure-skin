import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { RoutineStep } from '../types';

interface WeeklyRoutineModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectStep?: (step: RoutineStep) => void;
}

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export const WeeklyRoutineModal: React.FC<WeeklyRoutineModalProps> = ({
  visible,
  onClose,
  onSelectStep,
}) => {
  const { routines, toggleRoutineStep } = useApp();
  const weekly = routines.find(r => r.type === 'weekly') || routines[2] || routines[0];

  const today = useMemo(() => new Date(), []);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(today.getDay());

  // Build 7-day strip starting from Sunday of current week (matching Figma 35:1014)
  const weekDays = useMemo(() => {
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    return WEEKDAY_LABELS.map((label, idx) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + idx);
      // Assign special treatments to Wed (3), Fri (5), Sun (0)
      const hasTreatment = idx === 0 || idx === 3 || idx === 5;
      return {
        idx,
        label,
        dateNum: d.getDate(),
        isToday: idx === today.getDay(),
        hasTreatment,
      };
    });
  }, [today]);

  const completedCount = weekly.steps.filter(s => s.completed).length;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header title="Chu trình tuần" subtitle="Điều trị chuyên sâu" onBack={onClose} />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Horizontal 7-Day Week Strip (Figma 35:1014: CN - T7) */}
          <Card style={styles.weekCard}>
            <View style={styles.weekTopRow}>
              <Text style={styles.weekTitle}>Tuần này</Text>
              <View style={styles.progressPill}>
                <Text style={styles.progressPillText}>
                  {completedCount}/{weekly.steps.length} hoàn thành
                </Text>
              </View>
            </View>

            <View style={styles.dayStrip}>
              {weekDays.map(day => {
                const isSelected = selectedDayIdx === day.idx;
                return (
                  <TouchableOpacity
                    key={day.label}
                    style={[
                      styles.dayCell,
                      isSelected && styles.dayCellActive,
                    ]}
                    onPress={() => setSelectedDayIdx(day.idx)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.dayLabel, isSelected && styles.dayLabelActive]}>
                      {day.label}
                    </Text>
                    <Text style={[styles.dayNumber, isSelected && styles.dayNumberActive]}>
                      {day.dateNum}
                    </Text>
                    <View
                      style={[
                        styles.dayDot,
                        {
                          backgroundColor: day.hasTreatment
                            ? isSelected
                              ? '#FFFFFF'
                              : colors.primary
                            : 'transparent',
                        },
                      ]}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          {/* Scheduled Intensive Treatments */}
          <Text style={styles.sectionHeading}>Việc đã lên lịch</Text>

          <View style={styles.listWrap}>
            {weekly.steps.map((step, idx) => {
              const scheduleHint = idx === 0 ? 'Thứ Tư & Thứ Sáu · 10 phút' : 'Chủ Nhật · 15 phút';
              return (
                <Card key={step.id} style={styles.stepCard}>
                  <TouchableOpacity
                    style={styles.stepRow}
                    activeOpacity={0.8}
                    onPress={() => {
                      if (onSelectStep) {
                        onClose();
                        onSelectStep(step);
                      }
                    }}
                  >
                    <View
                      style={[
                        styles.iconCircle,
                        { backgroundColor: idx === 0 ? colors.softMint : '#F3E8FF' },
                      ]}
                    >
                      <Ionicons
                        name={idx === 0 ? 'water-outline' : 'leaf-outline'}
                        size={20}
                        color={idx === 0 ? colors.teal : '#7E22CE'}
                      />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.stepName}>{step.name}</Text>
                      <Text style={styles.stepMeta}>
                        {step.productName || scheduleHint}
                      </Text>
                      <Text style={styles.stepSubHint}>{scheduleHint}</Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.statusChip,
                        step.completed && styles.statusChipDone,
                      ]}
                      onPress={() => toggleRoutineStep(weekly.id, step.id)}
                    >
                      <Ionicons
                        name={step.completed ? 'checkmark-circle' : 'ellipse-outline'}
                        size={16}
                        color={step.completed ? colors.teal : colors.text.subtle}
                      />
                      <Text
                        style={[
                          styles.statusChipText,
                          step.completed && { color: colors.teal },
                        ]}
                      >
                        {step.completed ? 'Đã xong' : 'Đánh dấu'}
                      </Text>
                    </TouchableOpacity>
                  </TouchableOpacity>
                </Card>
              );
            })}
          </View>

          {/* Weekly Progress Summary Card (Synced with Figma 35:1014) */}
          <View style={styles.progressSummaryCard}>
            <View style={styles.progressSummaryHeader}>
              <Text style={styles.progressSummaryTitle}>Tiến trình tuần này</Text>
              <View style={styles.progressDotsRow}>
                {weekly.steps.map(step => (
                  <View
                    key={step.id}
                    style={[
                      styles.progressDot,
                      { backgroundColor: step.completed ? colors.primary : '#D1D5DB' },
                    ]}
                  />
                ))}
              </View>
            </View>

            <View style={styles.progressStatsRow}>
              <View style={styles.progressStatCol}>
                <Text style={[styles.progressStatValue, { color: colors.primary }]}>
                  {completedCount}
                </Text>
                <Text style={styles.progressStatLabel}>Đã hoàn thành</Text>
              </View>
              <View style={styles.progressStatDivider} />
              <View style={styles.progressStatCol}>
                <Text style={[styles.progressStatValue, { color: colors.text.subtle }]}>
                  {Math.max(0, weekly.steps.length - completedCount)}
                </Text>
                <Text style={styles.progressStatLabel}>Còn lại</Text>
              </View>
            </View>
          </View>

          {/* AI Weekly Tip */}
          <View style={styles.tipBox}>
            <Ionicons name="sparkles" size={18} color={colors.teal} style={{ marginTop: 2 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.tipTitle}>Mẹo dưỡng da theo tuần</Text>
              <Text style={styles.tipBody}>
                Nên giãn cách ít nhất 48 giờ giữa bước tẩy tế bào chết hóa học (AHA/BHA) và các tối dùng Retinol để bảo vệ hàng rào độ ẩm da.
              </Text>
            </View>
          </View>
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 16,
    paddingBottom: 32,
  },
  weekCard: {
    padding: 16,
    marginBottom: 18,
  },
  weekTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  weekTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  progressPill: {
    backgroundColor: colors.softMint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  progressPillText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.teal,
  },
  dayStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
  },
  dayCellActive: {
    backgroundColor: colors.primary,
  },
  dayLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
    marginBottom: 4,
  },
  dayLabelActive: {
    color: 'rgba(255,255,255,0.9)',
  },
  dayNumber: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  dayNumberActive: {
    color: '#FFFFFF',
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 5,
  },
  sectionHeading: {
    fontSize: 15.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 12,
  },
  listWrap: {
    gap: 12,
    marginBottom: 18,
  },
  stepCard: {
    padding: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepName: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  stepMeta: {
    fontSize: 12.5,
    color: colors.text.subtle,
    marginTop: 2,
  },
  stepSubHint: {
    fontSize: 11.5,
    color: colors.teal,
    marginTop: 3,
    fontFamily: typography.fontFamily.medium,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: '#F3F4F6',
  },
  statusChipDone: {
    backgroundColor: colors.softMint,
  },
  statusChipText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.subtle,
  },
  progressSummaryCard: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  progressSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  progressSummaryTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  progressDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  progressStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressStatCol: {
    flex: 1,
    alignItems: 'center',
  },
  progressStatDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#E5E7EB',
  },
  progressStatValue: {
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    marginBottom: 4,
  },
  progressStatLabel: {
    fontSize: 12.5,
    color: colors.text.subtle,
    fontFamily: typography.fontFamily.medium,
  },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#EFFCF8',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 14,
    padding: 14,
  },
  tipTitle: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  tipBody: {
    fontSize: 12.5,
    color: colors.text.muted,
    lineHeight: 19,
  },
});
