import React, { useState } from 'react';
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
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';
import { RoutineStep } from '../types';

interface RoutineBuilderModalProps {
  visible: boolean;
  onClose: () => void;
}

export const RoutineBuilderModal: React.FC<RoutineBuilderModalProps> = ({
  visible,
  onClose,
}) => {
  const { saveCustomRoutine } = useApp();
  const [currentStep, setCurrentStep] = useState<number>(1); // 1: Intro, 2: Goal & Budget, 3: Canvas, 4: Select Ingredient Type (45:1527), 5: AI Review

  // Step 2 selections
  const [selectedGoal, setSelectedGoal] = useState<string>('acne');
  const [selectedBudget, setSelectedBudget] = useState<string>('medium');
  const [selectedActiveId, setSelectedActiveId] = useState<string>('vitc');

  // Step 3 slots state
  const [morningSteps, setMorningSteps] = useState<RoutineStep[]>([
    { id: 'b_m1', order: 1, name: 'Sữa rửa mặt', category: 'Làm sạch dịu nhẹ', completed: false, durationMinutes: 2, productName: 'CeraVe Hydrating Cleanser' },
    { id: 'b_m2', order: 2, name: 'Toner', category: 'Cân bằng da', completed: false, durationMinutes: 1, productName: 'Klairs Supple Prep' },
    { id: 'b_m3', order: 3, name: 'Serum Vitamin C', category: 'Làm sáng da', completed: false, durationMinutes: 3, productName: 'The Ordinary Ascorbic Acid' },
    { id: 'b_m4', order: 4, name: 'Kem dưỡng ẩm', category: 'Cấp ẩm', completed: false, durationMinutes: 2, productName: 'Neutrogena Hydro Boost' },
    { id: 'b_m5', order: 5, name: 'Kem chống nắng', category: 'Bảo vệ SPF 50+', completed: false, durationMinutes: 2, productName: 'La Roche-Posay Anthelios' },
  ]);

  const [nightSteps, setNightSteps] = useState<RoutineStep[]>([
    { id: 'b_n1', order: 1, name: 'Tẩy trang', category: 'Làm sạch kép', completed: false, durationMinutes: 3, productName: 'Bioderma Sensibio' },
    { id: 'b_n2', order: 2, name: 'Sữa rửa mặt', category: 'Làm sạch sâu', completed: false, durationMinutes: 2, productName: 'CeraVe Foaming Cleanser' },
    { id: 'b_n3', order: 3, name: 'Serum Retinol 0.5%', category: 'Điều trị & Tái tạo', completed: false, durationMinutes: 3, productName: 'Paula’s Choice Retinol' },
    { id: 'b_n4', order: 4, name: 'Kem đêm', category: 'Phục hồi B5', completed: false, durationMinutes: 2, productName: 'La Roche-Posay Cicaplast B5' },
  ]);

  const handleApplyRoutine = () => {
    saveCustomRoutine('morning', morningSteps);
    saveCustomRoutine('night', nightSteps);
    onClose();
  };

  // Render Step 1: Intro (Figma 45:735)
  const renderIntro = () => (
    <View style={styles.stepContainer}>
      <View style={styles.introIllustration}>
        <View style={styles.circleBg}>
          <Ionicons name="sparkles" size={48} color={colors.primary} />
        </View>
        <View style={styles.badgeRow}>
          <View style={styles.miniTag}>
            <Text style={styles.miniTagText}>Buổi sáng 5 bước</Text>
          </View>
          <View style={[styles.miniTag, { backgroundColor: '#F3E8FF' }]}>
            <Text style={[styles.miniTagText, { color: '#7E22CE' }]}>Buổi tối 4 bước</Text>
          </View>
        </View>
      </View>

      <Text style={styles.heroTitle}>Xây dựng chu trình lý tưởng</Text>
      <Text style={styles.heroSubtitle}>
        AI sẽ hướng dẫn từng bước để tạo chu trình dưỡng da cá nhân hóa phù hợp với loại da và ngân sách của bạn.
      </Text>

      <View style={styles.featureBox}>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Kiểm tra xung đột hoạt chất tự động (AHA/Retinol)</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Tối ưu hóa thời gian thực hiện chỉ 15 phút mỗi ngày</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Đồng bộ hóa với tủ mỹ phẩm và lịch trình của bạn</Text>
        </View>
      </View>

      <Button
        title="Bắt đầu xây dựng"
        onPress={() => setCurrentStep(2)}
        variant="primary"
        size="lg"
        style={{ marginTop: 'auto' }}
      />
    </View>
  );

  // Render Step 2: Goal & Budget (Figma 45:848)
  const renderGoalBudget = () => {
    const goals = [
      { id: 'acne', title: 'Mụn', subtitle: 'Trị mụn và ngăn mụn mới hình thành', icon: 'shield-checkmark-outline' },
      { id: 'aging', title: 'Chống lão hóa', subtitle: 'Giảm nếp nhăn li ti và tăng độ săn chắc', icon: 'sparkles-outline' },
      { id: 'hydrate', title: 'Độ ẩm', subtitle: 'Cấp ẩm sâu và phục hồi hàng rào bảo vệ', icon: 'water-outline' },
      { id: 'bright', title: 'Làm sáng da', subtitle: 'Mờ thâm nám và đều màu rạng rỡ', icon: 'sunny-outline' },
    ];

    const budgets = [
      { id: 'low', label: 'Thấp', range: '< 500k', desc: 'Sản phẩm cơ bản, tiết kiệm' },
      { id: 'medium', label: 'Trung bình', range: '500k - 1.5tr', desc: 'Mỗi tháng cho chu trình đầy đủ' },
      { id: 'high', label: 'Cao', range: '> 1.5tr', desc: 'Dược mỹ phẩm cao cấp chuyên sâu' },
    ];

    return (
      <ScrollView contentContainerStyle={styles.scrollStepContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionHeading}>Mục tiêu chính cho làn da của bạn là gì?</Text>
        <Text style={styles.sectionSub}>Chọn mối quan tâm chính để nhận gợi ý sản phẩm cá nhân hóa</Text>

        <View style={styles.optionsList}>
          {goals.map(g => {
            const isSelected = selectedGoal === g.id;
            return (
              <TouchableOpacity
                key={g.id}
                style={[styles.optionCard, isSelected && styles.optionCardActive]}
                onPress={() => setSelectedGoal(g.id)}
                activeOpacity={0.7}
              >
                <View style={[styles.optionIcon, isSelected && styles.optionIconActive]}>
                  <Ionicons name={g.icon as any} size={22} color={isSelected ? colors.primary : colors.text.subtle} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionTitle, isSelected && styles.optionTitleActive]}>{g.title}</Text>
                  <Text style={styles.optionSub}>{g.subtitle}</Text>
                </View>
                {isSelected && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.sectionHeading, { marginTop: spacing.xl }]}>Ngân sách của bạn khoảng bao nhiêu?</Text>
        <Text style={styles.sectionSub}>Chọn mức chi tiêu thoải mái nhất cho bạn</Text>

        <View style={styles.budgetRow}>
          {budgets.map(b => {
            const isSelected = selectedBudget === b.id;
            return (
              <TouchableOpacity
                key={b.id}
                style={[styles.budgetCard, isSelected && styles.budgetCardActive]}
                onPress={() => setSelectedBudget(b.id)}
                activeOpacity={0.7}
              >
                <Text style={[styles.budgetLabel, isSelected && styles.budgetLabelActive]}>{b.label}</Text>
                <Text style={styles.budgetRange}>{b.range}</Text>
                <Text style={styles.budgetDesc}>{b.desc}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.navRow}>
          <TouchableOpacity onPress={() => setCurrentStep(1)} style={styles.backBtn}>
            <Text style={styles.backBtnText}>Quay lại</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Button title="Tiếp tục" onPress={() => setCurrentStep(3)} variant="primary" size="md" />
          </View>
        </View>
      </ScrollView>
    );
  };

  // Render Step 3: Routine Builder Canvas (Figma 45:1311)
  const renderCanvas = () => (
    <ScrollView contentContainerStyle={styles.scrollStepContent} showsVerticalScrollIndicator={false}>
      {/* AI Tip Callout */}
      <View style={styles.aiTipBox}>
        <Ionicons name="bulb-outline" size={20} color="#0D9488" />
        <View style={{ flex: 1, marginLeft: spacing.sm }}>
          <Text style={styles.aiTipHeader}>Mẹo từ AI</Text>
          <Text style={styles.aiTipText}>Đừng kết hợp Retinol + AHA trong cùng một chu trình để tránh gây kích ứng da.</Text>
        </View>
      </View>

      {/* Morning Steps */}
      <View style={styles.routineSection}>
        <View style={styles.routineHeaderRow}>
          <Ionicons name="sunny" size={20} color="#F59E0B" />
          <Text style={styles.routineSectionTitle}>Buổi sáng ({morningSteps.length} bước)</Text>
        </View>

        {morningSteps.map((s, idx) => (
          <View key={s.id} style={styles.stepSlot}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>{idx + 1}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepSlotName}>{s.name}</Text>
              <Text style={styles.stepSlotProd}>{s.productName || s.category}</Text>
            </View>
            <Ionicons name="reorder-two-outline" size={22} color={colors.text.light} />
          </View>
        ))}
      </View>

      {/* Night Steps */}
      <View style={[styles.routineSection, { marginTop: spacing.lg }]}>
        <View style={styles.routineHeaderRow}>
          <Ionicons name="moon" size={20} color="#6366F1" />
          <Text style={styles.routineSectionTitle}>Buổi tối ({nightSteps.length} bước)</Text>
        </View>

        {nightSteps.map((s, idx) => (
          <View key={s.id} style={styles.stepSlot}>
            <View style={[styles.stepNumberBadge, { backgroundColor: '#EEF2FF' }]}>
              <Text style={[styles.stepNumberText, { color: '#4F46E5' }]}>{idx + 1}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepSlotName}>{s.name}</Text>
              <Text style={styles.stepSlotProd}>{s.productName || s.category}</Text>
            </View>
            <Ionicons name="reorder-two-outline" size={22} color={colors.text.light} />
          </View>
        ))}
      </View>

      <View style={styles.navRow}>
        <TouchableOpacity onPress={() => setCurrentStep(2)} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Quay lại</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Button title="Chọn thành phần hoạt chất" onPress={() => setCurrentStep(4)} variant="primary" size="md" />
        </View>
      </View>
    </ScrollView>
  );

  // Render Step 4/5: Select Ingredient Type (Figma 45:1527)
  const renderSelectIngredient = () => {
    const actives = [
      {
        id: 'vitc',
        title: 'Serum Vitamin C',
        subtitle: 'Làm sáng & Chống oxy hóa',
        product: 'The Ordinary Ascorbic Acid 8%',
        icon: 'sunny-outline' as const,
        bg: '#FFF7ED',
        color: '#EA580C',
      },
      {
        id: 'bha',
        title: 'BHA',
        subtitle: 'Tẩy tế bào chết & Chăm sóc lỗ chân lông',
        product: "Paula's Choice 2% BHA Liquid",
        icon: 'water-outline' as const,
        bg: '#EFF6FF',
        color: '#2563EB',
      },
      {
        id: 'niacinamide',
        title: 'Niacinamide',
        subtitle: 'Kiểm soát dầu & Làm mịn',
        product: 'The Ordinary Niacinamide 10% + Zinc 1%',
        icon: 'leaf-outline' as const,
        bg: '#F0FDF4',
        color: '#16A34A',
      },
      {
        id: 'retinol',
        title: 'Retinol',
        subtitle: 'Chống lão hóa & Tái tạo',
        product: "Paula's Choice Clinical 0.5% Retinol",
        icon: 'sparkles-outline' as const,
        bg: '#FAF5FF',
        color: '#9333EA',
      },
    ];

    const handleConfirmIngredient = () => {
      const chosen = actives.find(a => a.id === selectedActiveId) || actives[0];
      setMorningSteps(prev =>
        prev.map(s =>
          s.order === 3
            ? { ...s, name: chosen.title, category: chosen.subtitle, productName: chosen.product }
            : s
        )
      );
      setCurrentStep(5);
    };

    return (
      <ScrollView contentContainerStyle={styles.scrollStepContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionHeading}>Chọn thành phần cụ thể cho bước dưỡng da</Text>
        <Text style={[styles.heroSubtitle, { textAlign: 'left', marginBottom: 16 }]}>
          Lựa chọn hoạt chất trọng tâm để AI tối ưu nồng độ và cảnh báo xung đột với các bước còn lại.
        </Text>

        <View style={{ gap: 12, marginBottom: 24 }}>
          {actives.map(item => {
            const isSelected = selectedActiveId === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => setSelectedActiveId(item.id)}
                activeOpacity={0.85}
                style={[
                  styles.activePickCard,
                  isSelected && styles.activePickCardSelected,
                ]}
              >
                <View style={[styles.activePickIcon, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon} size={22} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.activePickTitle}>{item.title}</Text>
                  <Text style={styles.activePickSub}>{item.subtitle}</Text>
                </View>
                <View style={[styles.activeRadio, isSelected && styles.activeRadioSelected]}>
                  {isSelected && <View style={styles.activeRadioDot} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.navRow}>
          <TouchableOpacity onPress={() => setCurrentStep(3)} style={styles.backBtn}>
            <Text style={styles.backBtnText}>Quay lại</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Button title="Xong · Kiểm tra AI" onPress={handleConfirmIngredient} variant="primary" size="md" />
          </View>
        </View>
      </ScrollView>
    );
  };

  // Render Step 5/5: AI Review (Figma 45:1605)
  const renderAIReview = () => {
    const totalStepsCount = morningSteps.length + nightSteps.length;
    return (
      <ScrollView contentContainerStyle={styles.scrollStepContent} showsVerticalScrollIndicator={false}>
        <View style={styles.reviewHeaderCard}>
          <View style={styles.congratsBadge}>
            <Ionicons name="checkmark-done-circle" size={32} color={colors.primary} />
          </View>
          <Text style={styles.reviewTitle}>AI đã phân tích xong</Text>
          <Text style={styles.reviewSub}>Chu trình đầy đủ và hoàn toàn tương thích sinh học với làn da của bạn.</Text>

          {/* Stats 3 columns */}
          <View style={styles.reviewStatsRow}>
            <View style={styles.reviewStatBox}>
              <Text style={styles.reviewStatValue}>{totalStepsCount}</Text>
              <Text style={styles.reviewStatLabel}>Tổng số bước</Text>
            </View>
            <View style={styles.reviewStatDivider} />
            <View style={styles.reviewStatBox}>
              <Text style={styles.reviewStatValue}>15</Text>
              <Text style={styles.reviewStatLabel}>Phút/Ngày</Text>
            </View>
            <View style={styles.reviewStatDivider} />
            <View style={styles.reviewStatBox}>
              <Text style={[styles.reviewStatValue, { color: colors.primary }]}>95%</Text>
              <Text style={styles.reviewStatLabel}>Điểm phù hợp</Text>
            </View>
          </View>
        </View>

        {/* Breakdown Card */}
        <View style={styles.reviewSummaryCard}>
          <Text style={styles.summaryCardHeading}>Tổng quan chu trình</Text>
          
          <View style={styles.summaryItem}>
            <View style={styles.summaryTag}>
              <Text style={styles.summaryTagText}>Sáng · {morningSteps.length} bước</Text>
            </View>
            <Text style={styles.summaryDesc}>
              Tập trung làm sạch dịu nhẹ, chống oxy hóa với Vitamin C và chống nắng SPF 50+.
            </Text>
          </View>

          <View style={[styles.summaryItem, { marginTop: spacing.md }]}>
            <View style={[styles.summaryTag, { backgroundColor: '#F3E8FF' }]}>
              <Text style={[styles.summaryTagText, { color: '#7E22CE' }]}>Tối · {nightSteps.length} bước</Text>
            </View>
            <Text style={styles.summaryDesc}>
              Làm sạch kép, điều trị bằng Retinol 0.5% thúc đẩy tái tạo tế bào và phục hồi bằng B5.
            </Text>
          </View>
        </View>

        <View style={styles.actionButtonsCol}>
          <Button
            title="Áp dụng chu trình"
            onPress={handleApplyRoutine}
            variant="primary"
            size="lg"
          />
          <TouchableOpacity onPress={() => setCurrentStep(3)} style={styles.editBtn}>
            <Text style={styles.editBtnText}>Chỉnh sửa lại các bước</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  };

  const getHeaderTitle = () => {
    switch (currentStep) {
      case 1: return 'Tạo chu trình mới';
      case 2: return 'Mục tiêu & Ngân sách';
      case 3: return 'Xây dựng chu trình';
      case 4: return 'Chọn thành phần';
      case 5: return 'AI đánh giá';
      default: return 'Tạo chu trình';
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header 
          title={getHeaderTitle()} 
          subtitle={`Bước ${currentStep}/5`}
          onBack={currentStep > 1 ? () => setCurrentStep(prev => prev - 1) : onClose}
        />

        {currentStep === 1 && renderIntro()}
        {currentStep === 2 && renderGoalBudget()}
        {currentStep === 3 && renderCanvas()}
        {currentStep === 4 && renderSelectIngredient()}
        {currentStep === 5 && renderAIReview()}
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  activePickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    padding: 14,
  },
  activePickCardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#EFFCF8',
  },
  activePickIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePickTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  activePickSub: {
    fontSize: 12.5,
    color: colors.text.subtle,
    marginTop: 2,
  },
  activeRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeRadioSelected: {
    borderColor: colors.primary,
  },
  activeRadioDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },
  closeBtn: {
    padding: 6,
  },
  stepContainer: {
    flex: 1,
    padding: spacing.screenPadding,
    justifyContent: 'space-between',
    paddingBottom: 30,
  },
  scrollStepContent: {
    padding: spacing.screenPadding,
    paddingBottom: 40,
  },
  introIllustration: {
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  circleBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  miniTag: {
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  miniTagText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  heroTitle: {
    fontSize: typography.size.xxl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  heroSubtitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  featureBox: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  featureText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
    flex: 1,
  },
  sectionHeading: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginBottom: spacing.lg,
  },
  optionsList: {
    gap: spacing.sm,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.white,
    borderWidth: 1.5,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  optionCardActive: {
    borderColor: colors.primary,
    backgroundColor: '#F0FDF9',
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  optionIconActive: {
    backgroundColor: colors.primarySoft,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: 2,
  },
  optionTitleActive: {
    color: colors.text.secondary,
  },
  optionSub: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  budgetRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  budgetCard: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.background.white,
  },
  budgetCardActive: {
    borderColor: colors.primary,
    backgroundColor: '#F0FDF9',
  },
  budgetLabel: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  budgetLabelActive: {
    color: colors.primary,
  },
  budgetRange: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  budgetDesc: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
    textAlign: 'center',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  backBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: borderRadius.md,
  },
  backBtnText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  aiTipBox: {
    flexDirection: 'row',
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  aiTipHeader: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    textTransform: 'uppercase',
  },
  aiTipText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: '#134E4A',
    marginTop: 2,
  },
  routineSection: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  routineHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  routineSectionTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  stepSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  stepNumberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  stepNumberText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.primary,
  },
  stepSlotName: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  stepSlotProd: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  reviewHeaderCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  congratsBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  reviewTitle: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  reviewSub: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  reviewStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
  reviewStatBox: {
    flex: 1,
    alignItems: 'center',
  },
  reviewStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border.light,
  },
  reviewStatValue: {
    fontSize: typography.size.xxl,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  reviewStatLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  reviewSummaryCard: {
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  summaryCardHeading: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.md,
  },
  summaryItem: {
    gap: 6,
  },
  summaryTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  summaryTagText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  summaryDesc: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  actionButtonsCol: {
    gap: spacing.sm,
  },
  editBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  editBtnText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
});

