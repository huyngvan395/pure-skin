import React from 'react';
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
import { ProductImage } from '../components/common/ProductImage';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { RoutineStep } from '../types';

interface RoutineSessionModalProps {
  visible: boolean;
  period: 'morning' | 'night';
  onClose: () => void;
  onEditRoutine: (period: 'morning' | 'night') => void;
  onSelectStep: (step: RoutineStep, routineType: 'morning' | 'night') => void;
}

export const RoutineSessionModal: React.FC<RoutineSessionModalProps> = ({
  visible,
  period,
  onClose,
  onEditRoutine,
  onSelectStep,
}) => {
  const { routines, toggleRoutineStep } = useApp();
  const isMorning = period === 'morning';

  const plan =
    routines.find(r => r.type === period) || (isMorning ? routines[0] : routines[1]);

  const totalSteps = plan?.steps.length || 0;
  const completedSteps = plan?.steps.filter(s => s.completed).length || 0;
  const totalMins = (plan?.steps || []).reduce((acc, s) => acc + (s.durationMinutes || 2), 0);
  const progressPct = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor="#F8FAFC">
        <Header
          title={isMorning ? 'Chu trình buổi sáng' : 'Chu trình buổi tối'}
          subtitle={`${totalSteps} bước · ${totalMins} phút`}
          onBack={onClose}
        />

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Progress Summary Card (Synced with Figma 35:869 & 35:1174) */}
          <View style={[styles.progressCard, !isMorning && styles.progressCardNight]}>
            <View style={styles.progressTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.progressLabel}>
                  {isMorning ? 'Tiến trình sáng nay' : 'Tiến trình tối nay'}
                </Text>
                <View style={styles.progressCountRow}>
                  <Text style={styles.progressBigNum}>{completedSteps}</Text>
                  <Text style={styles.progressSlash}>/{totalSteps} bước đã hoàn thành</Text>
                </View>
              </View>

              <View style={[styles.percentBadge, !isMorning && styles.percentBadgeNight]}>
                <Text style={[styles.percentText, !isMorning && styles.percentTextNight]}>
                  {progressPct}%
                </Text>
              </View>
            </View>

            <View style={[styles.progressTrack, !isMorning && styles.progressTrackNight]}>
              <View
                style={[
                  styles.progressFill,
                  !isMorning && styles.progressFillNight,
                  { width: `${progressPct}%` },
                ]}
              />
            </View>
          </View>

          {/* Steps List */}
          <Text style={styles.sectionHeading}>Các bước của bạn</Text>

          <View style={styles.stepsList}>
            {(plan?.steps || []).map((step, idx) => (
              <View key={step.id} style={styles.stepCard}>
                <TouchableOpacity
                  style={styles.checkTouch}
                  onPress={() => toggleRoutineStep(plan.id, step.id)}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.checkCircle,
                      step.completed && styles.checkCircleActive,
                    ]}
                  >
                    {step.completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.stepBodyTouch}
                  activeOpacity={0.75}
                  onPress={() => {
                    onClose();
                    onSelectStep(step, period);
                  }}
                >
                  <ProductImage
                    imageUri={step.productImage}
                    productName={step.productName || step.name}
                    category={step.category}
                    width={42}
                    height={42}
                    borderRadius={10}
                    style={{ marginRight: 12 }}
                  />

                  <View style={{ flex: 1 }}>
                    <View style={styles.stepBadgeRow}>
                      <View style={styles.stepOrderPill}>
                        <Text style={styles.stepOrderText}>Bước {idx + 1}</Text>
                      </View>
                      <Text style={styles.stepDuration}>{step.durationMinutes || 2} phút</Text>
                    </View>
                    <Text
                      style={[
                        styles.stepTitle,
                        step.completed && styles.stepTitleCompleted,
                      ]}
                      numberOfLines={2}
                    >
                      {step.name}
                    </Text>
                    {step.productName ? (
                      <Text style={styles.stepProduct} numberOfLines={1}>
                        {step.productName}
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        styles.stepStatus,
                        step.completed && styles.stepStatusDone,
                      ]}
                    >
                      {step.completed ? 'Đã hoàn thành ✓' : 'Chưa hoàn thành'}
                    </Text>
                  </View>

                  <Ionicons name="chevron-forward" size={18} color={colors.text.light} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          {/* Morning / Night Skincare Tip Box */}
          <View style={[styles.tipCard, isMorning ? styles.tipCardMorning : styles.tipCardNight]}>
            <View
              style={[
                styles.tipIconCircle,
                { backgroundColor: isMorning ? '#FEE2E2' : '#CCFBF1' },
              ]}
            >
              <Ionicons
                name={isMorning ? 'bulb-outline' : 'moon-outline'}
                size={18}
                color={isMorning ? '#E11D48' : '#0F766E'}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.tipTitle}>
                {isMorning ? 'Mẹo buổi sáng' : 'Mẹo buổi tối'}
              </Text>
              <Text style={styles.tipBody}>
                {isMorning
                  ? 'Luôn thoa kem chống nắng ở bước cuối cùng, kể cả ngày nhiều mây. Chờ 1–2 phút giữa các sản phẩm để thẩm thấu tốt hơn.'
                  : 'Làm sạch kép (Double Cleansing) trước khi thoa serum đặc trị và khóa ẩm phục hồi giúp hàng rào bảo vệ da tái tạo tối ưu trong lúc ngủ.'}
              </Text>
            </View>
          </View>
        </ScrollView>

        {/* Fixed Bottom Footer: Edit Routine CTA */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.editRoutineBtn}
            activeOpacity={0.85}
            onPress={() => {
              onClose();
              onEditRoutine(period);
            }}
          >
            <Ionicons name="create-outline" size={18} color="#FFFFFF" />
            <Text style={styles.editRoutineBtnText}>Chỉnh sửa chu trình</Text>
          </TouchableOpacity>
        </View>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 16,
    paddingBottom: 28,
  },
  progressCard: {
    backgroundColor: '#E6FAF5',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  progressCardNight: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FFE4E6',
  },
  progressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  progressLabel: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: '#4B5563',
    marginBottom: 4,
  },
  progressCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  progressBigNum: {
    fontSize: 26,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  progressSlash: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  percentBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 3.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentBadgeNight: {
    borderColor: '#FB7185',
  },
  percentText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  percentTextNight: {
    color: '#E11D48',
  },
  progressTrack: {
    height: 7,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressTrackNight: {
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  progressFillNight: {
    backgroundColor: '#FB7185',
  },
  sectionHeading: {
    fontSize: 15.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 12,
  },
  stepsList: {
    gap: 10,
    marginBottom: 18,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 14,
    padding: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  checkTouch: {
    paddingRight: 10,
    paddingVertical: 6,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkCircleActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stepBodyTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  stepOrderPill: {
    backgroundColor: '#E6FAF5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stepOrderText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#0F766E',
  },
  stepDuration: {
    fontSize: 11,
    color: colors.text.light,
  },
  stepTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 19,
  },
  stepTitleCompleted: {
    color: colors.text.light,
    textDecorationLine: 'line-through',
  },
  stepProduct: {
    fontSize: 12,
    color: colors.text.subtle,
    marginTop: 2,
  },
  stepStatus: {
    fontSize: 11,
    color: colors.text.light,
    marginTop: 3,
    fontFamily: typography.fontFamily.medium,
  },
  stepStatusDone: {
    color: '#0F766E',
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
  },
  tipCardMorning: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FEE2E2',
  },
  tipCardNight: {
    backgroundColor: '#EFFCF8',
    borderColor: '#CCFBF1',
  },
  tipIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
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
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  editRoutineBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  editRoutineBtnText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
});
