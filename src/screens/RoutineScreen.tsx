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

export const RoutineScreen: React.FC = () => {
  const { routines, toggleRoutineStep } = useApp();

  const morning = routines.find(r => r.type === 'morning') || routines[0];
  const night = routines.find(r => r.type === 'night') || routines[1];
  const weekly = routines.find(r => r.type === 'weekly') || routines[2];

  // Modals state
  const [showBuilder, setShowBuilder] = useState<boolean>(false);
  const [selectedStep, setSelectedStep] = useState<RoutineStep | null>(null);
  const [editingType, setEditingType] = useState<'morning' | 'night' | 'weekly' | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 2600);
  };

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Chu trình hôm nay</Text>
          <Text style={styles.headerSubtitle}>Đã đồng bộ phác đồ cá nhân hóa AI</Text>
        </View>

        <TouchableOpacity
          style={styles.calendarIconBtn}
          onPress={() => setShowBuilder(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="sparkles" size={18} color="#FFFFFF" />
          <Text style={styles.createBtnText}>Tạo mới</Text>
        </TouchableOpacity>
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
        {/* Morning Routine Card */}
        <Card style={styles.routineCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.routineMeta}>
              <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="sunny-outline" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.routineTitle} numberOfLines={1}>{morning.title}</Text>
                <Text style={styles.routineSubtitle} numberOfLines={1}>{morning.subtitle}</Text>
              </View>
            </View>

            <View style={styles.rightHeaderActions}>
              <View style={styles.counterBox}>
                <Text style={styles.counterText}>
                  {morning.completedSteps}/{morning.totalSteps}
                </Text>
                <Text style={styles.counterStatus}>đã xong</Text>
              </View>
              <TouchableOpacity
                style={styles.editIconBtn}
                onPress={() => setEditingType('morning')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="create-outline" size={18} color={colors.text.subtle} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Progress Bar */}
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
            title="Tiếp tục chu trình sáng"
            size="md"
            onPress={() => {
              const nextIncomplete = morning.steps.find(s => !s.completed);
              if (nextIncomplete) {
                toggleRoutineStep(morning.id, nextIncomplete.id);
                showToast(`Đã hoàn thành bước: ${nextIncomplete.name}`);
              } else {
                showToast('Tuyệt vời! Bạn đã hoàn thành toàn bộ chu trình buổi sáng!');
              }
            }}
            style={styles.cardButton}
          />
        </Card>

        {/* Night Routine Card */}
        <Card style={styles.routineCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.routineMeta}>
              <View style={[styles.iconBox, { backgroundColor: colors.secondaryPinkLight }]}>
                <Ionicons name="moon-outline" size={22} color="#D9534F" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.routineTitle} numberOfLines={1}>{night.title}</Text>
                <Text style={styles.routineSubtitle} numberOfLines={1}>{night.subtitle}</Text>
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
                <Ionicons name="create-outline" size={18} color={colors.text.subtle} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Progress Bar */}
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
            onPress={() => {
              const nextIncomplete = night.steps.find(s => !s.completed);
              if (nextIncomplete) {
                toggleRoutineStep(night.id, nextIncomplete.id);
                showToast(`Đã hoàn thành bước: ${nextIncomplete.name}`);
              } else {
                showToast('Tuyệt vời! Bạn đã hoàn thành toàn bộ chu trình buổi tối!');
              }
            }}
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
                <Text style={styles.routineTitle} numberOfLines={1}>{weekly.title}</Text>
                <Text style={styles.routineSubtitle} numberOfLines={1}>{weekly.subtitle}</Text>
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
        </LinearGradient>

        {/* Action Buttons */}
        <View style={styles.bottomActions}>
          <TouchableOpacity
            style={styles.primaryActionBtn}
            onPress={() => setShowBuilder(true)}
            activeOpacity={0.85}
          >
            <Ionicons
              name="sparkles"
              size={18}
              color="#FFFFFF"
              style={{ marginRight: 6 }}
            />
            <Text style={styles.primaryActionText}>Tạo chu trình mới với AI</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Routine Builder Flow Modal */}
      <RoutineBuilderModal
        visible={showBuilder}
        onClose={() => setShowBuilder(false)}
      />

      {/* Routine Step Detail Modal */}
      <RoutineStepDetailModal
        visible={!!selectedStep}
        step={selectedStep}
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
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    backgroundColor: colors.background.white,
  },
  headerTitle: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  headerSubtitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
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
