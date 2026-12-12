import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';
import { RoutineBuilderReviewResult, RoutineStep } from '../types';
import {
  generateCustomRoutineWithAI,
  reviewCustomRoutineWithAI,
} from '../services/aiService';
import { getOpenAiModel } from '../services/supabase';

interface RoutineBuilderModalProps {
  visible: boolean;
  onClose: () => void;
}

const GOALS = [
  {
    id: 'acne',
    title: 'Mụn',
    subtitle: 'Trị mụn và ngăn mụn mới hình thành',
    iconBg: '#FEF2F2',
    iconColor: '#F87171',
    svg: {
      viewBox: '0 0 13.5 18',
      width: 15,
      height: 20,
      d: 'M6.75 18C3.02344 18 0 14.9766 0 11.25C0 8.04375 4.57734 2.02852 5.85703 0.411328C6.06797 0.147656 6.38086 0 6.71836 0H6.78164C7.11914 0 7.43203 0.147656 7.64297 0.411328C8.92266 2.02852 13.5 8.04375 13.5 11.25C13.5 14.9766 10.4766 18 6.75 18ZM3.375 11.8125C3.375 11.5031 3.12188 11.25 2.8125 11.25C2.50312 11.25 2.25 11.5031 2.25 11.8125C2.25 13.9887 4.01133 15.75 6.1875 15.75C6.49687 15.75 6.75 15.4969 6.75 15.1875C6.75 14.8781 6.49687 14.625 6.1875 14.625C4.63359 14.625 3.375 13.3664 3.375 11.8125Z',
    },
  },
  {
    id: 'aging',
    title: 'Chống lão hóa',
    subtitle: 'Giảm nếp nhăn li ti và tăng độ săn chắc',
    iconBg: '#FAF5FF',
    iconColor: '#C084FC',
    svg: {
      viewBox: '0 0 18 18',
      width: 20,
      height: 20,
      d: 'M2.63672 2.63672L1.44141 1.44141C0.910547 0.910547 0 1.28672 0 2.03555V5.90625C0 6.37383 0.376172 6.75 0.84375 6.75H4.71445C5.4668 6.75 5.84297 5.83945 5.31211 5.30859L4.2293 4.22578C5.44922 3.00586 7.13672 2.25 9 2.25C12.7266 2.25 15.75 5.27344 15.75 9C15.75 12.7266 12.7266 15.75 9 15.75C7.56563 15.75 6.23672 15.3035 5.14336 14.5406C4.63359 14.1855 3.93398 14.3086 3.57539 14.8184C3.2168 15.3281 3.34336 16.0277 3.85312 16.3863C5.31562 17.4023 7.09102 18 9 18C13.9711 18 18 13.9711 18 9C18 4.02891 13.9711 0 9 0C6.51445 0 4.26445 1.00898 2.63672 2.63672ZM9 4.5C8.53242 4.5 8.15625 4.87617 8.15625 5.34375V9C8.15625 9.225 8.24414 9.43945 8.40234 9.59766L10.9336 12.1289C11.2641 12.4594 11.7984 12.4594 12.1254 12.1289C12.4523 11.7984 12.4559 11.2641 12.1254 10.9371L9.84023 8.65195V5.34375C9.84023 4.87617 9.46406 4.5 8.99648 4.5H9Z',
    },
  },
  {
    id: 'hydrate',
    title: 'Độ ẩm',
    subtitle: 'Cấp ẩm sâu và phục hồi hàng rào bảo vệ',
    iconBg: '#EFF6FF',
    iconColor: '#60A5FA',
    svg: {
      viewBox: '0 0 13.5 18',
      width: 15,
      height: 20,
      d: 'M6.75 18C3.02344 18 0 14.9766 0 11.25C0 8.04375 4.57734 2.02852 5.85703 0.411328C6.06797 0.147656 6.38086 0 6.71836 0H6.78164C7.11914 0 7.43203 0.147656 7.64297 0.411328C8.92266 2.02852 13.5 8.04375 13.5 11.25C13.5 14.9766 10.4766 18 6.75 18ZM3.375 11.8125C3.375 11.5031 3.12188 11.25 2.8125 11.25C2.50312 11.25 2.25 11.5031 2.25 11.8125C2.25 13.9887 4.01133 15.75 6.1875 15.75C6.49687 15.75 6.75 15.4969 6.75 15.1875C6.75 14.8781 6.49687 14.625 6.1875 14.625C4.63359 14.625 3.375 13.3664 3.375 11.8125Z',
    },
  },
  {
    id: 'bright',
    title: 'Làm sáng da',
    subtitle: 'Mờ thâm nám và đều màu rạng rỡ',
    iconBg: '#FEFCE8',
    iconColor: '#FACC15',
    svg: {
      viewBox: '0 0 18 18',
      width: 20,
      height: 20,
      d: 'M12.7091 0.0425126C12.8848 0.116341 13.0114 0.274544 13.0466 0.460872L13.7462 4.25423L17.5395 4.95033C17.7259 4.98548 17.8841 5.11204 17.9579 5.28782C18.0317 5.46361 18.0106 5.664 17.9016 5.8222L15.7114 9.00033L17.9016 12.1749C18.0106 12.3331 18.0317 12.5335 17.9579 12.7093C17.8841 12.8851 17.7259 13.0117 17.5395 13.0468L13.7462 13.7464L13.0466 17.5398C13.0114 17.7261 12.8848 17.8843 12.7091 17.9581C12.5333 18.032 12.3329 18.0109 12.1747 17.9019L9.00008 15.7117L5.82547 17.9019C5.66727 18.0109 5.46688 18.032 5.2911 17.9581C5.11531 17.8843 4.98875 17.7261 4.9536 17.5398L4.25399 13.7464L0.460628 13.0468C0.2743 13.0117 0.116097 12.8851 0.0422684 12.7093C-0.0315597 12.5335 -0.0104659 12.3331 0.0985184 12.1749L2.28875 9.00033L0.0985184 5.82572C-0.0104659 5.66751 -0.0315597 5.46712 0.0422684 5.29134C0.116097 5.11556 0.2743 4.989 0.460628 4.95384L4.25399 4.25423L4.9536 0.460872C4.98875 0.274544 5.11531 0.116341 5.2911 0.0425126C5.46688 -0.0313155 5.66727 -0.0102218 5.82547 0.0987626L9.00008 2.289L12.1747 0.0987626C12.3329 -0.0102218 12.5333 -0.0313155 12.7091 0.0425126ZM5.62508 9.00033C5.62508 8.10522 5.98066 7.24677 6.6136 6.61384C7.24653 5.9809 8.10497 5.62532 9.00008 5.62532C9.89519 5.62532 10.7536 5.9809 11.3866 6.61384C12.0195 7.24677 12.3751 8.10522 12.3751 9.00033C12.3751 9.89543 12.0195 10.7539 11.3866 11.3868C10.7536 12.0197 9.89519 12.3753 9.00008 12.3753C8.10497 12.3753 7.24653 12.0197 6.6136 11.3868C5.98066 10.7539 5.62508 9.89543 5.62508 9.00033ZM13.5001 9.00033C13.5001 7.80685 13.026 6.66226 12.1821 5.81834C11.3381 4.97443 10.1936 4.50032 9.00008 4.50032C7.80661 4.50032 6.66201 4.97443 5.8181 5.81834C4.97419 6.66226 4.50008 7.80685 4.50008 9.00033C4.50008 10.1938 4.97419 11.3384 5.8181 12.1823C6.66201 13.0262 7.80661 13.5003 9.00008 13.5003C10.1936 13.5003 11.3381 13.0262 12.1821 12.1823C13.026 11.3384 13.5001 10.1938 13.5001 9.00033Z',
    },
  },
] as const;

const BUDGETS = [
  { id: 'low', label: 'Thấp', range: '< 500k', desc: 'Sản phẩm cơ bản, tiết kiệm' },
  { id: 'medium', label: 'Trung bình', range: '500k - 1.5tr', desc: 'Mỗi tháng cho chu trình đầy đủ' },
  { id: 'high', label: 'Cao', range: '> 1.5tr', desc: 'Dược mỹ phẩm cao cấp chuyên sâu' },
] as const;

const ACTIVES = [
  {
    id: 'ai_default',
    title: 'Giữ nguyên hoạt chất AI đề xuất',
    subtitle: 'Tối ưu sẵn theo loại da & ngân sách của bạn',
    product: '',
    brand: '',
    period: 'keep' as const,
    slotTag: 'Tối ưu AI',
    icon: 'checkmark-circle-outline' as const,
    bg: '#E6FDF8',
    color: '#0D9488',
  },
  {
    id: 'vitc',
    title: 'Serum Vitamin C',
    subtitle: 'Làm sáng & Chống oxy hóa ban ngày',
    product: 'Ascorbic Acid 8% + Alpha Arbutin 2%',
    brand: 'The Ordinary',
    period: 'morning' as const,
    slotTag: 'Buổi sáng',
    icon: 'sunny-outline' as const,
    bg: '#FFF7ED',
    color: '#EA580C',
  },
  {
    id: 'niacinamide',
    title: 'Niacinamide 10%',
    subtitle: 'Kiểm soát dầu & Thu nhỏ lỗ chân lông',
    product: 'Niacinamide 10% + Zinc 1%',
    brand: 'The Ordinary',
    period: 'morning' as const,
    slotTag: 'Buổi sáng',
    icon: 'leaf-outline' as const,
    bg: '#F0FDF4',
    color: '#16A34A',
  },
  {
    id: 'bha',
    title: 'BHA 2% (Salicylic Acid)',
    subtitle: 'Làm sạch sâu lỗ chân lông & Giảm mụn ẩn',
    product: 'Skin Perfecting 2% BHA Liquid Exfoliant',
    brand: "Paula's Choice",
    period: 'night' as const,
    slotTag: 'Buổi tối',
    icon: 'water-outline' as const,
    bg: '#EFF6FF',
    color: '#2563EB',
  },
  {
    id: 'retinol',
    title: 'Retinol 0.5%',
    subtitle: 'Chống lão hóa & Tái tạo bề mặt da ban đêm',
    product: 'Clinical 0.5% Retinol Treatment',
    brand: "Paula's Choice",
    period: 'night' as const,
    slotTag: 'Buổi tối',
    icon: 'sparkles-outline' as const,
    bg: '#FAF5FF',
    color: '#9333EA',
  },
] as const;

export const RoutineBuilderModal: React.FC<RoutineBuilderModalProps> = ({
  visible,
  onClose,
}) => {
  const {
    user,
    latestScan,
    hasCompletedRealScan,
    catalogProducts,
    saveCustomRoutine,
  } = useApp();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [selectedGoal, setSelectedGoal] = useState<string>('acne');
  const [selectedBudget, setSelectedBudget] = useState<string>('medium');
  const [selectedActiveId, setSelectedActiveId] = useState<string>('ai_default');

  // Real AI-generated routine state (Step 3)
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [aiTip, setAiTip] = useState<string>('');
  const [estimatedCost, setEstimatedCost] = useState<string>('');
  const [morningSteps, setMorningSteps] = useState<RoutineStep[]>([]);
  const [nightSteps, setNightSteps] = useState<RoutineStep[]>([]);

  // Real AI review state (Step 5)
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewResult, setReviewResult] = useState<RoutineBuilderReviewResult | null>(null);

  // Reset cleanly each time modal is opened
  const [prevVisible, setPrevVisible] = useState<boolean>(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setCurrentStep(1);
      setGenerateError(null);
      setReviewError(null);
      setReviewResult(null);
    }
  }

  const activeGoalObj = GOALS.find(g => g.id === selectedGoal) || GOALS[0];
  const activeBudgetObj = BUDGETS.find(b => b.id === selectedBudget) || BUDGETS[1];

  const handleGenerateRoutine = async (forceRegenerate = false) => {
    const comboKey = `${selectedGoal}_${selectedBudget}`;
    if (
      !forceRegenerate &&
      generatedKey === comboKey &&
      morningSteps.length > 0 &&
      nightSteps.length > 0
    ) {
      setCurrentStep(3);
      return;
    }

    setIsGenerating(true);
    setGenerateError(null);
    setReviewResult(null);
    try {
      const generated = await generateCustomRoutineWithAI({
        goalId: activeGoalObj.id,
        goalLabel: activeGoalObj.title,
        budgetId: activeBudgetObj.id,
        budgetLabel: activeBudgetObj.label,
        budgetRange: activeBudgetObj.range,
        userProfile: user,
        latestScan,
        hasCompletedRealScan,
        catalogProducts,
      });
      setAiTip(generated.aiTip);
      setEstimatedCost(generated.estimatedMonthlyCost);
      setMorningSteps(generated.morningSteps);
      setNightSteps(generated.nightSteps);
      setGeneratedKey(comboKey);
      setSelectedActiveId('ai_default');
      setCurrentStep(3);
    } catch (err: any) {
      setGenerateError(
        err?.message ||
          'Không thể kết nối OpenAI để tạo chu trình. Vui lòng kiểm tra khóa API và thử lại.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const runAiReview = async (
    mSteps: RoutineStep[],
    nSteps: RoutineStep[],
    activeTitle: string
  ) => {
    setIsReviewing(true);
    setReviewError(null);
    setReviewResult(null);
    try {
      const review = await reviewCustomRoutineWithAI({
        goalLabel: activeGoalObj.title,
        budgetRange: activeBudgetObj.range,
        selectedActiveTitle: activeTitle,
        morningSteps: mSteps,
        nightSteps: nSteps,
        userProfile: user,
        latestScan,
        hasCompletedRealScan,
      });
      setReviewResult(review);
    } catch (err: any) {
      setReviewError(
        err?.message ||
          'Không thể kết nối OpenAI để thẩm định chu trình lúc này. Vui lòng thử lại.'
      );
    } finally {
      setIsReviewing(false);
    }
  };

  const moveStep = (period: 'morning' | 'night', index: number, delta: -1 | 1) => {
    const updater = (prev: RoutineStep[]) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy.map((s, idx) => ({ ...s, order: idx + 1 }));
    };
    if (period === 'morning') setMorningSteps(updater);
    else setNightSteps(updater);
    setReviewResult(null);
  };

  const removeStep = (period: 'morning' | 'night', stepId: string) => {
    const updater = (prev: RoutineStep[]) => {
      if (prev.length <= 2) return prev;
      return prev
        .filter(s => s.id !== stepId)
        .map((s, idx) => ({ ...s, order: idx + 1 }));
    };
    if (period === 'morning') setMorningSteps(updater);
    else setNightSteps(updater);
    setReviewResult(null);
  };

  const applySelectedActiveToSteps = (
    chosen: (typeof ACTIVES)[number],
    mSteps: RoutineStep[],
    nSteps: RoutineStep[]
  ): { nextMorning: RoutineStep[]; nextNight: RoutineStep[] } => {
    if (chosen.period === 'keep') {
      return { nextMorning: mSteps, nextNight: nSteps };
    }

    const injectInto = (list: RoutineStep[], isMorning: boolean): RoutineStep[] => {
      const treatmentIdx = list.findIndex(s =>
        /serum|tinh chất|đặc trị|bha|aha|retinol|vitamin c|niacinamide|tẩy tế bào/i.test(
          `${s.name} ${s.category}`
        )
      );
      const newActiveStep: RoutineStep = {
        id: `active_${chosen.id}_${Date.now()}`,
        order: 1,
        name: chosen.title,
        category: chosen.subtitle,
        completed: false,
        durationMinutes: 2,
        productName: chosen.product,
        productBrand: chosen.brand,
        recommendedProduct: `${chosen.brand} ${chosen.product}`,
        description: chosen.subtitle,
      };

      const updated = [...list];
      if (treatmentIdx >= 0) {
        updated[treatmentIdx] = {
          ...updated[treatmentIdx],
          name: chosen.title,
          category: chosen.subtitle,
          productName: chosen.product,
          productBrand: chosen.brand,
          recommendedProduct: `${chosen.brand} ${chosen.product}`,
        };
      } else {
        // Insert before moisturizer/sunscreen
        const insertAt = isMorning
          ? Math.max(1, updated.length - 2)
          : Math.max(1, updated.length - 1);
        updated.splice(insertAt, 0, newActiveStep);
      }
      return updated.map((s, idx) => ({ ...s, order: idx + 1 }));
    };

    if (chosen.period === 'morning') {
      return { nextMorning: injectInto(mSteps, true), nextNight: nSteps };
    }
    return { nextMorning: mSteps, nextNight: injectInto(nSteps, false) };
  };

  const handleConfirmIngredient = () => {
    const chosen = ACTIVES.find(a => a.id === selectedActiveId) || ACTIVES[0];
    const { nextMorning, nextNight } = applySelectedActiveToSteps(
      chosen,
      morningSteps,
      nightSteps
    );
    setMorningSteps(nextMorning);
    setNightSteps(nextNight);
    setCurrentStep(5);
    void runAiReview(nextMorning, nextNight, chosen.title);
  };

  const handleApplyRoutine = () => {
    if (morningSteps.length > 0) saveCustomRoutine('morning', morningSteps);
    if (nightSteps.length > 0) saveCustomRoutine('night', nightSteps);
    onClose();
  };

  const totalActualMinutes =
    morningSteps.reduce((acc, s) => acc + (s.durationMinutes || 2), 0) +
    nightSteps.reduce((acc, s) => acc + (s.durationMinutes || 2), 0);

  // Render Step 1: Intro (Figma 45:735)
  const renderIntro = () => (
    <View style={styles.stepContainer}>
      <View style={styles.introIllustration}>
        <View style={styles.circleBg}>
          <Ionicons name="sparkles" size={48} color={colors.primary} />
        </View>
        <View style={styles.badgeRow}>
          <View style={styles.miniTag}>
            <Text style={styles.miniTagText}>OpenAI · {getOpenAiModel()}</Text>
          </View>
          <View style={[styles.miniTag, { backgroundColor: '#F3E8FF' }]}>
            <Text style={[styles.miniTagText, { color: '#7E22CE' }]}>
              {user.skinType || 'Hồ sơ cá nhân hóa'}
            </Text>
          </View>
        </View>
      </View>

      <Text style={styles.heroTitle}>Xây dựng chu trình lý tưởng</Text>
      <Text style={styles.heroSubtitle}>
        AI sẽ phân tích loại da, mục tiêu và ngân sách thực tế của bạn để thiết kế chu trình Sáng &amp; Tối riêng biệt — không dùng mẫu có sẵn cố định.
      </Text>

      <View style={styles.featureBox}>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Gợi ý sản phẩm thật theo đúng ngân sách VND bạn chọn</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Kiểm tra xung đột hoạt chất tự động bằng OpenAI Vision/Chat</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
          <Text style={styles.featureText}>Lưu trực tiếp vào Chu trình hôm nay &amp; đồng bộ Supabase</Text>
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
  const renderGoalBudget = () => (
    <ScrollView contentContainerStyle={styles.scrollStepContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionHeading}>Mục tiêu chính cho làn da của bạn là gì?</Text>
      <Text style={styles.sectionSub}>AI sẽ chọn hoạt chất và sản phẩm trọng tâm theo mục tiêu này</Text>

      <View style={styles.optionsList}>
        {GOALS.map(g => {
          const isSelected = selectedGoal === g.id;
          return (
            <TouchableOpacity
              key={g.id}
              style={[styles.optionCard, isSelected && styles.optionCardActive]}
              onPress={() => {
                setSelectedGoal(g.id);
                setGenerateError(null);
              }}
              disabled={isGenerating}
              activeOpacity={0.7}
            >
              <View style={[styles.optionIcon, { backgroundColor: g.iconBg }]}>
                <Svg width={g.svg.width} height={g.svg.height} viewBox={g.svg.viewBox}>
                  <Path d={g.svg.d} fill={g.iconColor} />
                </Svg>
              </View>
              <View style={styles.optionTextContainer}>
                <Text style={[styles.optionTitle, isSelected && styles.optionTitleActive]}>
                  {g.title}
                </Text>
                <Text style={styles.optionSub}>{g.subtitle}</Text>
              </View>
              {isSelected && (
                <Ionicons
                  name="checkmark-circle"
                  size={22}
                  color={colors.primary}
                  style={{ marginLeft: spacing.sm }}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[styles.sectionHeading, { marginTop: spacing.xl }]}>
        Ngân sách của bạn khoảng bao nhiêu?
      </Text>
      <Text style={styles.sectionSub}>Chọn mức chi tiêu để AI chọn hãng &amp; số bước phù hợp</Text>

      <View style={styles.budgetRow}>
        {BUDGETS.map(b => {
          const isSelected = selectedBudget === b.id;
          return (
            <TouchableOpacity
              key={b.id}
              style={[styles.budgetCard, isSelected && styles.budgetCardActive]}
              onPress={() => {
                setSelectedBudget(b.id);
                setGenerateError(null);
              }}
              disabled={isGenerating}
              activeOpacity={0.7}
            >
              <Text style={[styles.budgetLabel, isSelected && styles.budgetLabelActive]}>
                {b.label}
              </Text>
              <Text style={styles.budgetRange}>{b.range}</Text>
              <Text style={styles.budgetDesc}>{b.desc}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {generateError && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color="#DC2626" />
          <Text style={styles.errorBannerText}>{generateError}</Text>
        </View>
      )}

      {isGenerating && (
        <View style={styles.loadingBanner}>
          <ActivityIndicator size="small" color={colors.teal} />
          <Text style={styles.loadingBannerText}>
            AI ({getOpenAiModel()}) đang thiết kế phác đồ {activeGoalObj.title.toLowerCase()} ngân sách {activeBudgetObj.range}...
          </Text>
        </View>
      )}

      <View style={styles.navRow}>
        <TouchableOpacity
          onPress={() => setCurrentStep(1)}
          style={styles.backBtn}
          disabled={isGenerating}
        >
          <Text style={styles.backBtnText}>Quay lại</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Button
            title={isGenerating ? 'AI đang thiết kế...' : 'Tạo chu trình bằng AI'}
            onPress={() => void handleGenerateRoutine(false)}
            disabled={isGenerating}
            variant="primary"
            size="md"
          />
        </View>
      </View>
    </ScrollView>
  );

  // Render Step 3: Routine Builder Canvas (Figma 45:1311)
  const renderStepList = (steps: RoutineStep[], period: 'morning' | 'night') =>
    steps.map((s, idx) => (
      <View key={s.id} style={styles.stepSlot}>
        <View
          style={[
            styles.stepNumberBadge,
            period === 'night' && { backgroundColor: '#EEF2FF' },
          ]}
        >
          <Text
            style={[
              styles.stepNumberText,
              period === 'night' && { color: '#4F46E5' },
            ]}
          >
            {idx + 1}
          </Text>
        </View>
        <View style={{ flex: 1, paddingRight: 6 }}>
          <Text style={styles.stepSlotName}>{s.name}</Text>
          <Text style={styles.stepSlotProd} numberOfLines={2}>
            {s.productBrand ? `${s.productBrand} · ` : ''}
            {s.productName || s.category}
          </Text>
          <Text style={styles.stepMetaText}>
            {s.durationMinutes || 2} phút{s.productPrice ? ` · ${s.productPrice}` : ''}
          </Text>
        </View>
        <View style={styles.stepActionsCol}>
          <TouchableOpacity
            style={styles.stepActionIconBtn}
            onPress={() => moveStep(period, idx, -1)}
            disabled={idx === 0}
          >
            <Ionicons
              name="chevron-up"
              size={16}
              color={idx === 0 ? '#D1D5DB' : colors.text.secondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.stepActionIconBtn}
            onPress={() => moveStep(period, idx, 1)}
            disabled={idx === steps.length - 1}
          >
            <Ionicons
              name="chevron-down"
              size={16}
              color={idx === steps.length - 1 ? '#D1D5DB' : colors.text.secondary}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.stepActionIconBtn}
            onPress={() => removeStep(period, s.id)}
            disabled={steps.length <= 2}
          >
            <Ionicons
              name="trash-outline"
              size={15}
              color={steps.length <= 2 ? '#D1D5DB' : '#EF4444'}
            />
          </TouchableOpacity>
        </View>
      </View>
    ));

  const renderCanvas = () => (
    <ScrollView contentContainerStyle={styles.scrollStepContent} showsVerticalScrollIndicator={false}>
      {/* Live AI Context Header */}
      <View style={styles.contextStripRow}>
        <View style={styles.contextChip}>
          <Ionicons name="sparkles" size={13} color={colors.teal} />
          <Text style={styles.contextChipText}>
            {activeGoalObj.title} · {estimatedCost || activeBudgetObj.range}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.regenBtn}
          onPress={() => void handleGenerateRoutine(true)}
          disabled={isGenerating}
        >
          {isGenerating ? (
            <ActivityIndicator size="small" color={colors.teal} />
          ) : (
            <>
              <Ionicons name="refresh" size={14} color={colors.teal} />
              <Text style={styles.regenBtnText}>Tạo lại AI</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Real AI Tip Callout */}
      {Boolean(aiTip) && (
        <View style={styles.aiTipBox}>
          <Ionicons name="bulb-outline" size={20} color="#0D9488" />
          <View style={{ flex: 1, marginLeft: spacing.sm }}>
            <Text style={styles.aiTipHeader}>Mẹo cá nhân hóa từ AI</Text>
            <Text style={styles.aiTipText}>{aiTip}</Text>
          </View>
        </View>
      )}

      {generateError && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color="#DC2626" />
          <Text style={styles.errorBannerText}>{generateError}</Text>
        </View>
      )}

      {/* Morning Steps */}
      <View style={styles.routineSection}>
        <View style={styles.routineHeaderRow}>
          <Ionicons name="sunny" size={20} color="#F59E0B" />
          <Text style={styles.routineSectionTitle}>
            Buổi sáng ({morningSteps.length} bước)
          </Text>
        </View>
        {renderStepList(morningSteps, 'morning')}
      </View>

      {/* Night Steps */}
      <View style={[styles.routineSection, { marginTop: spacing.lg }]}>
        <View style={styles.routineHeaderRow}>
          <Ionicons name="moon" size={20} color="#6366F1" />
          <Text style={styles.routineSectionTitle}>
            Buổi tối ({nightSteps.length} bước)
          </Text>
        </View>
        {renderStepList(nightSteps, 'night')}
      </View>

      <View style={styles.navRow}>
        <TouchableOpacity onPress={() => setCurrentStep(2)} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Đổi mục tiêu</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Button
            title="Chọn thành phần hoạt chất"
            onPress={() => setCurrentStep(4)}
            disabled={isGenerating || morningSteps.length === 0 || nightSteps.length === 0}
            variant="primary"
            size="md"
          />
        </View>
      </View>
    </ScrollView>
  );

  // Render Step 4/5: Select Ingredient Type (Figma 45:1527)
  const renderSelectIngredient = () => (
    <ScrollView contentContainerStyle={styles.scrollStepContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionHeading}>Chọn thành phần trọng tâm (tùy chọn)</Text>
      <Text style={[styles.heroSubtitle, { textAlign: 'left', marginBottom: 16 }]}>
        Bạn có thể giữ nguyên hoạt chất AI vừa thiết kế hoặc nhấn mạnh một hoạt chất cụ thể để OpenAI kiểm tra độ tương thích &amp; xung đột.
      </Text>

      <View style={{ gap: 12, marginBottom: 24 }}>
        {ACTIVES.map(item => {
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
                <View style={styles.activeTitleRow}>
                  <Text style={styles.activePickTitle}>{item.title}</Text>
                  <View style={styles.slotTagPill}>
                    <Text style={styles.slotTagText}>{item.slotTag}</Text>
                  </View>
                </View>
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
          <Button
            title="Xong · Kiểm tra AI"
            onPress={handleConfirmIngredient}
            variant="primary"
            size="md"
          />
        </View>
      </View>
    </ScrollView>
  );

  // Render Step 5/5: Real OpenAI Review (Figma 45:1605)
  const renderAIReview = () => {
    const totalStepsCount = morningSteps.length + nightSteps.length;
    const chosenActive = ACTIVES.find(a => a.id === selectedActiveId) || ACTIVES[0];

    if (isReviewing) {
      return (
        <View style={styles.reviewLoadingWrap}>
          <View style={styles.congratsBadge}>
            <ActivityIndicator size="large" color={colors.teal} />
          </View>
          <Text style={styles.reviewTitle}>AI đang thẩm định chu trình...</Text>
          <Text style={styles.reviewSub}>
            OpenAI ({getOpenAiModel()}) đang kiểm tra tương thích sinh học, thứ tự thoa và xung đột hoạt chất cho {totalStepsCount} bước của bạn.
          </Text>
        </View>
      );
    }

    if (reviewError || !reviewResult) {
      return (
        <View style={styles.reviewLoadingWrap}>
          <View style={[styles.congratsBadge, { backgroundColor: '#FEF2F2' }]}>
            <Ionicons name="alert-circle" size={32} color="#DC2626" />
          </View>
          <Text style={styles.reviewTitle}>Chưa thể hoàn tất đánh giá AI</Text>
          <Text style={styles.reviewSub}>
            {reviewError || 'Không nhận được kết quả từ OpenAI API.'}
          </Text>
          <View style={{ width: '100%', gap: 10 }}>
            <Button
              title="Thử đánh giá lại bằng AI"
              onPress={() => void runAiReview(morningSteps, nightSteps, chosenActive.title)}
              variant="primary"
              size="lg"
            />
            <TouchableOpacity onPress={() => setCurrentStep(3)} style={styles.editBtn}>
              <Text style={styles.editBtnText}>Quay lại chỉnh sửa các bước</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    const score = reviewResult.compatibilityScore;
    const scoreColor =
      score >= 80 ? colors.primary : score >= 60 ? '#D97706' : '#DC2626';
    const badgeBg =
      score >= 80 ? colors.primarySoft : score >= 60 ? '#FEF3C7' : '#FEF2F2';
    const badgeIcon: keyof typeof Ionicons.glyphMap =
      score >= 80
        ? 'checkmark-done-circle'
        : score >= 60
        ? 'alert-circle'
        : 'warning';

    return (
      <ScrollView contentContainerStyle={styles.scrollStepContent} showsVerticalScrollIndicator={false}>
        <View style={styles.reviewHeaderCard}>
          <View style={[styles.congratsBadge, { backgroundColor: badgeBg }]}>
            <Ionicons name={badgeIcon} size={32} color={scoreColor} />
          </View>
          <Text style={styles.reviewTitle}>{reviewResult.headline}</Text>
          <Text style={styles.reviewSub}>{reviewResult.verdictSummary}</Text>

          {/* Real Stats 3 columns */}
          <View style={styles.reviewStatsRow}>
            <View style={styles.reviewStatBox}>
              <Text style={styles.reviewStatValue}>{totalStepsCount}</Text>
              <Text style={styles.reviewStatLabel}>Tổng số bước</Text>
            </View>
            <View style={styles.reviewStatDivider} />
            <View style={styles.reviewStatBox}>
              <Text style={styles.reviewStatValue}>
                {reviewResult.estimatedMinutesPerDay || totalActualMinutes}
              </Text>
              <Text style={styles.reviewStatLabel}>Phút/Ngày</Text>
            </View>
            <View style={styles.reviewStatDivider} />
            <View style={styles.reviewStatBox}>
              <Text style={[styles.reviewStatValue, { color: scoreColor }]}>
                {score}%
              </Text>
              <Text style={styles.reviewStatLabel}>Điểm phù hợp</Text>
            </View>
          </View>
        </View>

        {/* Real AI Warnings Card (only when conflicts/gaps exist) */}
        {reviewResult.warnings.length > 0 && (
          <View style={styles.warningCard}>
            <View style={styles.warningHeaderRow}>
              <Ionicons name="warning-outline" size={18} color="#B45309" />
              <Text style={styles.warningTitle}>
                Lưu ý &amp; Xung đột hoạt chất ({reviewResult.warnings.length})
              </Text>
            </View>
            {reviewResult.warnings.map((w, idx) => (
              <Text key={`warn_${idx}`} style={styles.warningItemText}>
                • {w}
              </Text>
            ))}
          </View>
        )}

        {/* Real Breakdown Card */}
        <View style={styles.reviewSummaryCard}>
          <View style={styles.summaryTopRow}>
            <Text style={styles.summaryCardHeading}>Tổng quan chu trình</Text>
            <Text style={styles.costPillText}>{reviewResult.estimatedMonthlyCost}</Text>
          </View>

          <View style={styles.summaryItem}>
            <View style={styles.summaryTag}>
              <Text style={styles.summaryTagText}>Sáng · {morningSteps.length} bước</Text>
            </View>
            <Text style={styles.summaryDesc}>{reviewResult.morningSummary}</Text>
          </View>

          <View style={[styles.summaryItem, { marginTop: spacing.md }]}>
            <View style={[styles.summaryTag, { backgroundColor: '#F3E8FF' }]}>
              <Text style={[styles.summaryTagText, { color: '#7E22CE' }]}>
                Tối · {nightSteps.length} bước
              </Text>
            </View>
            <Text style={styles.summaryDesc}>{reviewResult.nightSummary}</Text>
          </View>

          {reviewResult.recommendations.length > 0 && (
            <View style={styles.recoBox}>
              <Text style={styles.recoHeading}>Khuyến nghị tối ưu từ Bác sĩ AI</Text>
              {reviewResult.recommendations.map((rec, idx) => (
                <Text key={`rec_${idx}`} style={styles.recoItemText}>
                  ✓ {rec}
                </Text>
              ))}
            </View>
          )}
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
      case 1:
        return 'Tạo chu trình mới';
      case 2:
        return 'Mục tiêu & Ngân sách';
      case 3:
        return 'Xây dựng chu trình';
      case 4:
        return 'Chọn thành phần';
      case 5:
        return 'AI đánh giá';
      default:
        return 'Tạo chu trình';
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title={getHeaderTitle()}
          subtitle={`Bước ${currentStep}/5`}
          onBack={
            currentStep > 1
              ? () => setCurrentStep(prev => prev - 1)
              : onClose
          }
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
  activeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  activePickTitle: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  slotTagPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  slotTagText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: '#475569',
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
    flexWrap: 'wrap',
    justifyContent: 'center',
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: borderRadius.md,
    padding: 12,
    marginTop: spacing.md,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    color: '#B91C1C',
    lineHeight: 18,
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.md,
    padding: 12,
    marginTop: spacing.md,
  },
  loadingBannerText: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F766E',
    lineHeight: 18,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  backBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: borderRadius.md,
  },
  backBtnText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  contextStripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: 8,
  },
  contextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    flexShrink: 1,
  },
  contextChipText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: '#0F766E',
  },
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: '#99F6E4',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  regenBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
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
    lineHeight: 18,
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
    marginTop: 1,
  },
  stepMetaText: {
    fontSize: 11,
    color: '#0D9488',
    fontFamily: typography.fontFamily.medium,
    marginTop: 2,
  },
  stepActionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  stepActionIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewLoadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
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
    textAlign: 'center',
    marginBottom: 6,
  },
  reviewSub: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 20,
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
  warningCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    gap: 6,
  },
  warningHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  warningTitle: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    color: '#92400E',
  },
  warningItemText: {
    fontSize: 12.5,
    color: '#78350F',
    lineHeight: 18,
  },
  reviewSummaryCard: {
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: 8,
  },
  summaryCardHeading: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  costPillText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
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
    lineHeight: 19,
  },
  recoBox: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    gap: 5,
  },
  recoHeading: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: 2,
  },
  recoItemText: {
    fontSize: 12,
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
