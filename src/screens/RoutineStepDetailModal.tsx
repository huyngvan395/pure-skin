import React from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Modal, 
  TouchableOpacity, 
  ScrollView 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Button } from '../components/common/Button';
import { ProductImage } from '../components/common/ProductImage';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';
import { RoutineStep } from '../types';

interface RoutineStepDetailModalProps {
  visible: boolean;
  onClose: () => void;
  step: RoutineStep | null;
}

export const RoutineStepDetailModal: React.FC<RoutineStepDetailModalProps> = ({
  visible,
  onClose,
  step,
}) => {
  const { toggleRoutineStep, routines } = useApp();

  if (!step) return null;

  // Find parent routine
  const parentRoutine = routines.find(r => r.steps.some(s => s.id === step.id));

  const instructions = step.instructions || [
    'Rửa mặt sạch và thấm khô bằng khăn bông mềm',
    'Lấy lượng sản phẩm vừa đủ ra đầu ngón tay hoặc lòng bàn tay',
    'Thoa đều và vỗ nhẹ để dưỡng chất thẩm thấu tối đa',
  ];

  const activeIngredients = step.activeIngredients || [
    { name: 'Hoạt chất phục hồi sinh học', percentage: '2%', note: 'Củng cố hàng rào lipid tự nhiên' },
    { name: 'Phức hợp cấp ẩm sâu', percentage: '1.5%', note: 'Khóa ẩm và ngăn ngừa mất nước qua biểu bì' }
  ];

  const tips = step.tips || [
    'Luôn dùng kem chống nắng phổ rộng vào ban ngày',
    'Bảo quản nơi thoáng mát, tránh ánh sáng mặt trời trực tiếp',
    'Sử dụng đều đặn để đạt hiệu quả tối ưu sau 4 tuần',
  ];

  const handleToggle = () => {
    if (parentRoutine) {
      toggleRoutineStep(parentRoutine.id, step.id);
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title={`Bước ${step.order}`}
          subtitle={parentRoutine?.title}
          onBack={onClose}
          rightAction={
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </TouchableOpacity>
          }
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Hero Header */}
          <View style={styles.heroBox}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepBadgeText}>Bước {step.order} · {step.durationMinutes} phút</Text>
            </View>
            <Text style={styles.stepTitle}>{step.name}</Text>
            {step.productName && (
              <View style={styles.productHeroCard}>
                <ProductImage
                  imageUri={step.productImage}
                  productName={step.productName}
                  brand={step.productBrand}
                  category={step.category}
                  width={62}
                  height={62}
                  borderRadius={12}
                />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.productHeroLabel}>Sản phẩm thực tế khuyên dùng:</Text>
                  <Text style={styles.productNameText}>{step.productName}</Text>
                </View>
              </View>
            )}
          </View>

          {/* Section 1: Vì sao nên dùng? (Figma 35:1285) */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="help-circle-outline" size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>Vì sao nên dùng?</Text>
            </View>
            <Text style={styles.whyText}>
              {step.description || 'Bước này giúp cung cấp các dưỡng chất chuyên sâu, cân bằng độ pH và bảo vệ da khỏi các tác nhân gây hại từ môi trường.'}
            </Text>

            <View style={styles.benefitList}>
              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                <Text style={styles.benefitText}>Làm sáng da và đều màu da</Text>
              </View>
              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                <Text style={styles.benefitText}>Làm mờ thâm nám và đốm nâu</Text>
              </View>
              <View style={styles.benefitItem}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                <Text style={styles.benefitText}>Kích thích sản sinh collagen tự nhiên</Text>
              </View>
            </View>
          </View>

          {/* Section 2: Cách dùng (Figma 35:1285 numbered 1, 2, 3) */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="list-outline" size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>Cách dùng</Text>
            </View>

            <View style={styles.instructionsContainer}>
              {instructions.map((inst, index) => (
                <View key={index} style={styles.instructionStep}>
                  <View style={styles.instructionNumCircle}>
                    <Text style={styles.instructionNumText}>{index + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.instructionText}>{inst}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Section 3: Thành phần hoạt tính (Figma 35:1285) */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="flask-outline" size={20} color={colors.primary} />
              <Text style={styles.sectionTitle}>Thành phần hoạt tính</Text>
            </View>

            <View style={styles.ingredientsGrid}>
              {activeIngredients.map((ing, i) => (
                <View key={i} style={styles.ingredientBadgeCard}>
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

          {/* Section 4: Mẹo chuyên gia (Figma 35:1285) */}
          <View style={styles.tipsBox}>
            <View style={styles.tipsHeaderRow}>
              <Ionicons name="bulb" size={18} color="#D97706" />
              <Text style={styles.tipsTitle}>Mẹo chuyên gia</Text>
            </View>
            {tips.map((tip, idx) => (
              <View key={idx} style={styles.tipRow}>
                <Text style={styles.bulletDot}>•</Text>
                <Text style={styles.tipText}>{tip}</Text>
              </View>
            ))}
          </View>

          {/* Action Button */}
          <View style={styles.actionContainer}>
            <Button
              title={step.completed ? "Đánh dấu chưa hoàn thành" : "Hoàn thành bước này"}
              onPress={handleToggle}
              variant={step.completed ? "outline" : "primary"}
              size="lg"
            />
          </View>
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  closeBtn: {
    padding: 6,
  },
  scrollContent: {
    padding: spacing.screenPadding,
    paddingBottom: 40,
  },
  heroBox: {
    marginBottom: spacing.lg,
  },
  stepBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginBottom: spacing.xs,
  },
  stepBadgeText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  stepTitle: {
    fontSize: typography.size.xxl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  productHeroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.lg,
    padding: 12,
    marginTop: spacing.sm,
  },
  productHeroLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  productNameText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    lineHeight: 19,
  },
  sectionCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  whyText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  benefitList: {
    gap: spacing.xs,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  benefitText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
  },
  instructionsContainer: {
    gap: spacing.md,
  },
  instructionStep: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.white,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    ...shadows.sm,
  },
  instructionNumCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  instructionNumText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.primary,
  },
  instructionText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  ingredientsGrid: {
    gap: spacing.sm,
  },
  ingredientBadgeCard: {
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    ...shadows.sm,
  },
  ingTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  ingName: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  pctBadge: {
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  pctText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: '#7E22CE',
  },
  ingNote: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  tipsBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  tipsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  tipsTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: '#B45309',
  },
  tipRow: {
    flexDirection: 'row',
    marginBottom: 4,
    gap: 6,
  },
  bulletDot: {
    color: '#B45309',
    fontSize: 14,
  },
  tipText: {
    flex: 1,
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: '#78350F',
    lineHeight: 18,
  },
  actionContainer: {
    marginTop: spacing.md,
  },
});

