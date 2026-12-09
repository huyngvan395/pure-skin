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

interface RoutineStepDetailModalProps {
  visible: boolean;
  onClose: () => void;
  step: RoutineStep | null;
  onSelectStep?: (nextStep: RoutineStep) => void;
}

export const RoutineStepDetailModal: React.FC<RoutineStepDetailModalProps> = ({
  visible,
  onClose,
  step,
  onSelectStep,
}) => {
  const { toggleRoutineStep, routines } = useApp();

  if (!step) return null;

  // Find live parent routine & current step index so < Trước | Hoàn thành & Tiếp tục > works live
  const parentRoutine = routines.find(r => r.steps.some(s => s.id === step.id));
  const steps = parentRoutine?.steps || [step];
  const currentIdx = Math.max(
    0,
    steps.findIndex(s => s.id === step.id)
  );
  const liveStep = steps[currentIdx] || step;
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx < steps.length - 1;

  const instructions = liveStep.instructions || [
    'Rửa mặt sạch và thấm khô nhẹ bằng khăn bông mềm.',
    'Lấy lượng sản phẩm vừa đủ ra đầu ngón tay hoặc lòng bàn tay.',
    'Thoa đều và vỗ nhẹ trong 60 giây để dưỡng chất thẩm thấu tối đa.',
  ];

  const activeIngredients = liveStep.activeIngredients || [
    {
      name: 'Niacinamide (Vitamin B3)',
      percentage: '5%',
      note: 'Thu nhỏ lỗ chân lông, điều tiết dầu thừa & làm sáng da',
    },
    {
      name: 'Panthenol (Vitamin B5)',
      percentage: '2%',
      note: 'Phục hồi hàng rào ẩm và làm dịu da nhạy cảm tức thì',
    },
  ];

  const tips = liveStep.tips || [
    'Thoa trên nền da còn ẩm nhẹ để tăng khả năng thẩm thấu gấp đôi.',
    'Luôn dùng kem chống nắng phổ rộng SPF 50+ vào ban ngày.',
    'Bảo quản nơi thoáng mát, tránh ánh sáng mặt trời trực tiếp.',
  ];

  const handlePrev = () => {
    if (hasPrev && onSelectStep) {
      onSelectStep(steps[currentIdx - 1]);
    }
  };

  const handleCompleteAndNext = () => {
    if (parentRoutine && !liveStep.completed) {
      toggleRoutineStep(parentRoutine.id, liveStep.id);
    }
    if (hasNext && onSelectStep) {
      onSelectStep(steps[currentIdx + 1]);
    } else {
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor="#F8FAFC">
        <Header
          title={liveStep.name}
          subtitle={`Bước ${currentIdx + 1}${parentRoutine?.title ? ` · ${parentRoutine.title}` : ''}`}
          onBack={onClose}
        />

        <ScrollView
          style={styles.scrollFlex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Header + Recommended Real Product Card (Synced with Figma 35:1285) */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>
                  Bước {currentIdx + 1} · {liveStep.durationMinutes || 2} phút
                </Text>
              </View>
              {liveStep.completed && (
                <View style={styles.donePill}>
                  <Ionicons name="checkmark-circle" size={13} color="#0D9488" />
                  <Text style={styles.donePillText}>Đã xong</Text>
                </View>
              )}
            </View>

            <Text style={styles.stepTitle}>{liveStep.name}</Text>

            {liveStep.productName ? (
              <View style={styles.productHeroCard}>
                <ProductImage
                  imageUri={liveStep.productImage}
                  productName={liveStep.productName}
                  brand={liveStep.productBrand}
                  category={liveStep.category}
                  width={56}
                  height={56}
                  borderRadius={12}
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.productHeroLabel}>SẢN PHẨM THỰC TẾ KHUYÊN DÙNG</Text>
                  <Text style={styles.productNameText} numberOfLines={2}>
                    {liveStep.productName}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>

          {/* Section 1: Vì sao nên dùng? (Lightbulb icon + crisp white card) */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconCircle, { backgroundColor: '#E6FAF5' }]}>
                <Ionicons name="bulb-outline" size={18} color="#0D9488" />
              </View>
              <Text style={styles.sectionTitle}>Vì sao nên dùng?</Text>
            </View>
            <Text style={styles.whyText}>
              {liveStep.description ||
                'Bước này cung cấp dưỡng chất chuyên sâu, cân bằng độ pH tự nhiên và củng cố hàng rào bảo vệ da trước các tác nhân gây hại.'}
            </Text>

            <View style={styles.benefitList}>
              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                <Text style={styles.benefitText}>Củng cố hàng rào độ ẩm và làm dịu da</Text>
              </View>
              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                <Text style={styles.benefitText}>Hỗ trợ đều màu và cải thiện bề mặt da</Text>
              </View>
              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                <Text style={styles.benefitText}>Tăng hiệu quả hấp thụ cho các bước kế tiếp</Text>
              </View>
            </View>
          </View>

          {/* Section 2: Cách dùng (Soft pink hand icon + Mint numbered circles) */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconCircle, { backgroundColor: '#FFF1F2' }]}>
                <Ionicons name="hand-left-outline" size={18} color="#E11D48" />
              </View>
              <Text style={styles.sectionTitle}>Cách dùng</Text>
            </View>

            <View style={styles.instructionsContainer}>
              {instructions.map((inst, index) => (
                <View key={index} style={styles.instructionStep}>
                  <View style={styles.instructionNumCircle}>
                    <Text style={styles.instructionNumText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.instructionText}>{inst}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Section 3: Thành phần hoạt tính (Mint % badges — PureSkin palette) */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconCircle, { backgroundColor: '#E6FAF5' }]}>
                <Ionicons name="flask-outline" size={18} color="#0D9488" />
              </View>
              <Text style={styles.sectionTitle}>Thành phần hoạt tính</Text>
            </View>

            <View style={styles.ingredientsGrid}>
              {activeIngredients.map((ing, i) => (
                <View key={i} style={styles.ingredientSubCard}>
                  <View style={styles.ingTopRow}>
                    <Text style={styles.ingName}>{ing.name}</Text>
                    <View style={styles.pctBadge}>
                      <Text style={styles.pctText}>{ing.percentage}</Text>
                    </View>
                  </View>
                  <Text style={styles.ingNote}>{ing.note}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Section 4: Mẹo chuyên gia */}
          <View style={styles.tipsBox}>
            <View style={styles.tipsHeaderRow}>
              <View style={styles.tipsIconCircle}>
                <Ionicons name="sparkles" size={15} color="#D97706" />
              </View>
              <Text style={styles.tipsTitle}>Mẹo chuyên gia</Text>
            </View>
            {tips.map((tip, idx) => (
              <View key={idx} style={styles.tipRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.tipText}>{tip}</Text>
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Fixed Bottom Navigation Footer (< Trước | Hoàn thành & Tiếp tục >) */}
        <View style={styles.footerBar}>
          <TouchableOpacity
            style={[styles.prevBtn, !hasPrev && styles.prevBtnDisabled]}
            onPress={handlePrev}
            disabled={!hasPrev}
            activeOpacity={0.8}
          >
            <Ionicons
              name="chevron-back"
              size={16}
              color={hasPrev ? '#374151' : '#9CA3AF'}
            />
            <Text style={[styles.prevBtnText, !hasPrev && styles.prevBtnTextDisabled]}>
              Trước
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.nextBtn}
            onPress={handleCompleteAndNext}
            activeOpacity={0.85}
          >
            <Text style={styles.nextBtnText} numberOfLines={1}>
              {hasNext ? 'Hoàn thành & Tiếp tục' : 'Hoàn thành bước cuối'}
            </Text>
            <Ionicons
              name={hasNext ? 'chevron-forward' : 'checkmark-circle'}
              size={16}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrollFlex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 16,
    paddingBottom: 28,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  stepBadge: {
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  stepBadgeText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#0D9488',
  },
  donePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  donePillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
    color: '#0D9488',
  },
  stepTitle: {
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 27,
  },
  productHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
  },
  productHeroLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#0D9488',
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  productNameText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 19,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  sectionIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 15.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  whyText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 20,
    marginBottom: 12,
  },
  benefitList: {
    gap: 8,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  benefitText: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
  },
  instructionsContainer: {
    gap: 10,
  },
  instructionStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 12,
    borderRadius: 12,
    gap: 10,
  },
  instructionNumCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  instructionNumText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
  instructionText: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
    lineHeight: 19,
  },
  ingredientsGrid: {
    gap: 10,
  },
  ingredientSubCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 12,
    padding: 12,
  },
  ingTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  ingName: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  pctBadge: {
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  pctText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#0D9488',
  },
  ingNote: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  tipsBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    padding: 16,
  },
  tipsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  tipsIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipsTitle: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#B45309',
  },
  tipRow: {
    flexDirection: 'row',
    marginBottom: 5,
    gap: 6,
  },
  bulletDot: {
    color: '#B45309',
    fontSize: 14,
  },
  tipText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    color: '#78350F',
    lineHeight: 19,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  prevBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
  },
  prevBtnDisabled: {
    opacity: 0.55,
  },
  prevBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#374151',
  },
  prevBtnTextDisabled: {
    color: '#9CA3AF',
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  nextBtnText: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
});
