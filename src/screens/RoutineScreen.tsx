import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { ProductImage } from '../components/common/ProductImage';
import { useApp } from '../store/AppContext';
import { RoutineStep } from '../types';
import { RoutineBuilderModal } from './RoutineBuilderModal';
import { RoutineStepDetailModal } from './RoutineStepDetailModal';
import { EditRoutineModal } from './EditRoutineModal';
import { RoutineComplianceCalendarModal } from './RoutineComplianceCalendarModal';
import { ImportRoutineFlowModal } from './ImportRoutineFlowModal';
import { WeeklyRoutineModal } from './WeeklyRoutineModal';
import { RoutineSessionModal } from './RoutineSessionModal';

export const RoutineScreen: React.FC = () => {
  const { routines, toggleRoutineStep } = useApp();

  const morning = routines.find(r => r.type === 'morning') || routines[0];
  const night = routines.find(r => r.type === 'night') || routines[1];
  const weekly = routines.find(r => r.type === 'weekly') || routines[2];

  // Modals state
  const [showBuilder, setShowBuilder] = useState<boolean>(false);
  const [showComplianceCalendar, setShowComplianceCalendar] = useState<boolean>(false);
  const [showImportRoutine, setShowImportRoutine] = useState<boolean>(false);
  const [showWeeklyDetail, setShowWeeklyDetail] = useState<boolean>(false);
  const [activeSessionPeriod, setActiveSessionPeriod] = useState<'morning' | 'night' | null>(null);
  const [selectedStep, setSelectedStep] = useState<RoutineStep | null>(null);
  const [editingType, setEditingType] = useState<'morning' | 'night' | 'weekly' | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 2600);
  };

  const todayFormatted = (() => {
    const now = new Date();
    const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    return `${weekdays[now.getDay()]}, ${now.getDate()} tháng ${now.getMonth() + 1}`;
  })();

  const morningMins = morning.steps.reduce((acc, s) => acc + (s.durationMinutes || 2), 0);
  const nightMins = night.steps.reduce((acc, s) => acc + (s.durationMinutes || 2), 0);

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      {/* Top Utility Row + Spacious Full-Width Title (Synced with Figma 35:602 — Zero Truncation) */}
      <View style={styles.headerBlock}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => setShowComplianceCalendar(true)}
            activeOpacity={0.8}
            accessibilityLabel="Lịch tuân thủ chu trình"
          >
            <Ionicons name="calendar-outline" size={20} color={colors.text.primary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.calendarIconBtn}
            onPress={() => setShowBuilder(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="sparkles" size={16} color={colors.text.white} />
            <Text style={styles.createBtnText}>Tạo mới</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.headerTitle}>Chu trình hôm nay</Text>
        <Text style={styles.headerSubtitle}>
          {todayFormatted} · Phác đồ cá nhân hóa AI
        </Text>
      </View>

      {toastBanner && (
        <View style={styles.toastBanner}>
          <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
          <Text style={styles.toastText}>{toastBanner}</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Morning Routine Card (Synced with Figma 35:602 — Zero Title Clipping) */}
        <Card style={styles.routineCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.routineMeta}>
              <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="sunny-outline" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.routineTitle}>Chu trình buổi sáng</Text>
              </View>
            </View>

            <View style={styles.rightHeaderActions}>
              <View style={styles.counterBox}>
                <Text style={styles.counterText}>
                  {morning.completedSteps}/{morning.totalSteps}
                </Text>
                <Text style={styles.counterStatus}>đã hoàn thành</Text>
              </View>
              <TouchableOpacity
                style={styles.editIconBtn}
                onPress={() => setEditingType('morning')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="create-outline" size={17} color={colors.text.subtle} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Progress Bar + Step/Duration Meta Row */}
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(morning.completedSteps / Math.max(morning.totalSteps, 1)) * 100}%`,
                },
              ]}
            />
          </View>
          <Text style={styles.routineMetaLine}>
            {morning.totalSteps} bước · {morningMins} phút
          </Text>

          {/* Checklist */}
          <View style={styles.stepList}>
            {morning.steps.map(step => (
              <View key={step.id} style={styles.stepItemWrapper}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => toggleRoutineStep(morning.id, step.id)}
                  style={styles.checkCircleTouch}
                >
                  <View style={[styles.checkCircle, step.completed && styles.checkCircleActive]}>
                    {step.completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.stepNameTouch}
                  onPress={() => setSelectedStep(step)}
                  activeOpacity={0.7}
                >
                  <ProductImage
                    imageUri={step.productImage}
                    productName={step.productName || step.name}
                    category={step.category}
                    width={38}
                    height={38}
                    borderRadius={8}
                    style={{ marginRight: 10 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stepName, step.completed && styles.stepNameCompleted]}>
                      {step.name}
                    </Text>
                    {step.productName && (
                      <Text style={styles.stepProductSub} numberOfLines={1}>
                        {step.productName}
                      </Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.text.light} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <Button
            title="Tiếp tục chu trình"
            size="md"
            onPress={() => setActiveSessionPeriod('morning')}
            style={styles.cardButton}
          />
        </Card>

        {/* Night Routine Card (Synced with Figma 35:602 — Zero Title Clipping) */}
        <Card style={styles.routineCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.routineMeta}>
              <View style={[styles.iconBox, { backgroundColor: colors.secondaryPinkLight }]}>
                <Ionicons name="moon-outline" size={22} color="#D9534F" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.routineTitle}>Chu trình buổi tối</Text>
              </View>
            </View>

            <View style={styles.rightHeaderActions}>
              <View style={styles.counterBox}>
                <Text style={[styles.counterText, { color: colors.text.light }]}>
                  {night.completedSteps}/{night.totalSteps}
                </Text>
                <Text style={styles.counterStatus}>đang chờ</Text>
              </View>
              <TouchableOpacity
                style={styles.editIconBtn}
                onPress={() => setEditingType('night')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="create-outline" size={17} color={colors.text.subtle} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Progress Bar + Step/Duration Meta Row */}
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(night.completedSteps / Math.max(night.totalSteps, 1)) * 100}%`,
                },
              ]}
            />
          </View>
          <Text style={styles.routineMetaLine}>
            {night.totalSteps} bước · {nightMins} phút
          </Text>

          {/* Checklist */}
          <View style={styles.stepList}>
            {night.steps.map(step => (
              <View key={step.id} style={styles.stepItemWrapper}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => toggleRoutineStep(night.id, step.id)}
                  style={styles.checkCircleTouch}
                >
                  <View style={[styles.checkCircle, step.completed && styles.checkCircleActive]}>
                    {step.completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.stepNameTouch}
                  onPress={() => setSelectedStep(step)}
                  activeOpacity={0.7}
                >
                  <ProductImage
                    imageUri={step.productImage}
                    productName={step.productName || step.name}
                    category={step.category}
                    width={38}
                    height={38}
                    borderRadius={8}
                    style={{ marginRight: 10 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stepName, step.completed && styles.stepNameCompleted]}>
                      {step.name}
                    </Text>
                    {step.productName && (
                      <Text style={styles.stepProductSub} numberOfLines={1}>
                        {step.productName}
                      </Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.text.light} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <Button
            title="Bắt đầu chu trình tối"
            variant="secondary"
            size="md"
            onPress={() => setActiveSessionPeriod('night')}
            style={styles.cardButton}
          />
        </Card>

        {/* Weekly Routine Card */}
        <LinearGradient
          colors={['rgba(255, 206, 206, 0.2)', 'rgba(85, 219, 186, 0.15)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.weeklyGradientCard}
        >
          <View style={styles.cardHeaderRow}>
            <View style={styles.routineMeta}>
              <View style={[styles.iconBox, { backgroundColor: '#FFFFFF' }]}>
                <Ionicons name="sparkles-outline" size={20} color={colors.primaryDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.routineTitle}>Việc hằng tuần</Text>
                <Text style={styles.routineSubtitle}>Điều trị chuyên sâu</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.editIconBtn}
              onPress={() => setEditingType('weekly')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="create-outline" size={18} color={colors.text.subtle} />
            </TouchableOpacity>
          </View>

          {/* Weekly Items */}
          <View style={styles.weeklyItemsList}>
            {weekly.steps.map((step, idx) => (
              <TouchableOpacity
                key={step.id}
                style={styles.weeklyItem}
                onPress={() => setSelectedStep(step)}
                activeOpacity={0.7}
              >
                <View style={styles.weeklyItemLeft}>
                  <View
                    style={[
                      styles.miniIconBox,
                      { backgroundColor: idx === 0 ? colors.primaryLight : '#F3E8FF' },
                    ]}
                  >
                    <Ionicons
                      name={idx === 0 ? 'water-outline' : 'leaf-outline'}
                      size={16}
                      color={colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.weeklyItemName} numberOfLines={1}>{step.name}</Text>
                    <Text style={styles.weeklyItemSchedule} numberOfLines={1}>{step.category}</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={[
                    styles.dueBadge,
                    {
                      backgroundColor: step.completed
                        ? '#E6FDF8'
                        : colors.secondaryPinkLight,
                    },
                  ]}
                  onPress={() => toggleRoutineStep(weekly.id, step.id)}
                >
                  <Text
                    style={[
                      styles.dueBadgeText,
                      step.completed && { color: '#0D9488' },
                    ]}
                  >
                    {step.completed ? 'Đã xong ✓' : 'Chưa làm'}
                  </Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={styles.weeklyDetailBtn}
            onPress={() => setShowWeeklyDetail(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.weeklyDetailBtnText}>Xem chi tiết</Text>
          </TouchableOpacity>
        </LinearGradient>

        {/* Action Buttons (Synced with Figma 35:602) */}
        <View style={[styles.bottomActions, { gap: 10 }]}>
          <TouchableOpacity
            style={styles.secondaryOutlineBtn}
            onPress={() => setShowImportRoutine(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryOutlineText}>Nhập chu trình của tôi</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mintOutlineBtn}
            onPress={() => setShowBuilder(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.mintOutlineText}>Tạo chu trình mới</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Routine Compliance Calendar Modal (Figma 45:8) */}
      <RoutineComplianceCalendarModal
        visible={showComplianceCalendar}
        onClose={() => setShowComplianceCalendar(false)}
      />

      {/* Import Routine & AI Conflict Analysis Flow (Figma 45:300, 45:396, 45:558, 389:433) */}
      <ImportRoutineFlowModal
        visible={showImportRoutine}
        onClose={() => setShowImportRoutine(false)}
        onApplied={showToast}
      />

      {/* Weekly Routine 7-Day Calendar Modal (Figma 35:1014) */}
      <WeeklyRoutineModal
        visible={showWeeklyDetail}
        onClose={() => setShowWeeklyDetail(false)}
        onSelectStep={setSelectedStep}
      />

      {/* Morning / Night Routine Session Modal (Figma 35:869 & 35:1174) */}
      {activeSessionPeriod && (
        <RoutineSessionModal
          visible={!!activeSessionPeriod}
          period={activeSessionPeriod}
          onClose={() => setActiveSessionPeriod(null)}
          onEditRoutine={period => setEditingType(period)}
          onSelectStep={step => setSelectedStep(step)}
        />
      )}

      {/* Routine Builder Flow Modal */}
      <RoutineBuilderModal
        visible={showBuilder}
        onClose={() => setShowBuilder(false)}
      />

      {/* Routine Step Detail Modal */}
      <RoutineStepDetailModal
        visible={!!selectedStep}
        step={selectedStep}
        onSelectStep={setSelectedStep}
        onClose={() => setSelectedStep(null)}
      />

      {/* Edit Routine Modal */}
      {editingType && (
        <EditRoutineModal
          visible={!!editingType}
          routineType={editingType}
          onClose={() => setEditingType(null)}
        />
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  headerBlock: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: colors.background.white,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 30,
  },
  headerSubtitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  routineMetaLine: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
    textAlign: 'right',
    marginTop: -6,
    marginBottom: 10,
  },
  secondaryOutlineBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryOutlineText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  mintOutlineBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mintOutlineText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  weeklyDetailBtn: {
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weeklyDetailBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  calendarIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  createBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primaryDark,
    marginHorizontal: spacing.screenPadding,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  toastText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: '#FFFFFF',
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 40,
  },
  routineCard: {
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  routineMeta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  rightHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  editIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  routineTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  routineSubtitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  counterBox: {
    alignItems: 'flex-end',
  },
  counterText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  counterStatus: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
  },
  progressTrack: {
    height: 6,
    backgroundColor: colors.background.subtle,
    borderRadius: 3,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  stepList: {
    marginBottom: spacing.md,
  },
  stepItemWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  checkCircleTouch: {
    paddingRight: spacing.sm,
  },
  stepNameTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.border.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stepName: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.medium,
    color: colors.text.secondary,
  },
  stepProductSub: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  stepNameCompleted: {
    color: colors.text.light,
    textDecorationLine: 'line-through',
  },
  cardButton: {
    marginTop: spacing.xs,
  },
  weeklyGradientCard: {
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  weeklyItemsList: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  weeklyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background.white,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
  },
  weeklyItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginRight: spacing.sm,
  },
  miniIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weeklyItemName: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.semibold,
    color: colors.text.secondary,
  },
  weeklyItemSchedule: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  dueBadge: {
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  dueBadgeText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.medium,
    color: '#D9534F',
  },
  bottomActions: {
    marginBottom: spacing.xl,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
});
