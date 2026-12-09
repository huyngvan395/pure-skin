import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';

interface QuizOption {
  id: string;
  title: string;
  desc?: string;
  iconName: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
}

export const QuizScreen: React.FC = () => {
  const { setCurrentScreen, updateUser, isAuthenticated } = useApp();
  const [step, setStep] = useState<number>(1);
  const [selectedSkinType, setSelectedSkinType] = useState<string>('Da hỗn hợp');
  const [selectedConcerns, setSelectedConcerns] = useState<string[]>(['Mụn', 'Thâm nám']);
  const [selectedSensitivity, setSelectedSensitivity] = useState<string>('Hơi nhạy cảm');
  const [selectedLifestyles, setSelectedLifestyles] = useState<string[]>(['Ánh nắng']);
  const [selectedGoal, setSelectedGoal] = useState<string>('Da sạch mụn, đều màu');
  const [errorText, setErrorText] = useState<string>('');

  // 5 Step Questions synced 100% with Figma Frames & Admin Quiz Catalog
  const skinTypeOptions: QuizOption[] = [
    { id: 'oily', title: 'Da dầu', desc: 'Bóng dầu, lỗ chân lông to', iconName: 'water-outline', iconBg: '#EFF6FF', iconColor: '#2563EB' },
    { id: 'dry', title: 'Da khô', desc: 'Căng rát, bong tróc', iconName: 'leaf-outline', iconBg: '#FFF7ED', iconColor: '#EA580C' },
    { id: 'combination', title: 'Da hỗn hợp', desc: 'Vùng chữ T dầu, má khô', iconName: 'git-branch-outline', iconBg: '#FAF5FF', iconColor: '#9333EA' },
    { id: 'sensitive', title: 'Da nhạy cảm', desc: 'Dễ kích ứng, mẫn cảm', iconName: 'shield-outline', iconBg: '#FEF2F2', iconColor: '#DC2626' },
    { id: 'normal', title: 'Da thường', desc: 'Cân bằng, ít vấn đề', iconName: 'checkmark-circle-outline', iconBg: '#F0FDF4', iconColor: '#16A34A' },
  ];

  const concernOptions: QuizOption[] = [
    { id: 'acne', title: 'Mụn', desc: 'Mụn viêm, đầu đen, sợi bã nhờn', iconName: 'warning-outline', iconBg: '#FEF2F2', iconColor: '#DC2626' },
    { id: 'wrinkles', title: 'Nếp nhăn', desc: 'Vết chân chim, rãnh cười', iconName: 'analytics-outline', iconBg: '#FFF7ED', iconColor: '#EA580C' },
    { id: 'pigment', title: 'Thâm nám', desc: 'Đốm nâu, tàn nhang, da sạm', iconName: 'color-palette-outline', iconBg: '#FEFCE8', iconColor: '#CA8A04' },
    { id: 'pores', title: 'Lỗ chân lông to', desc: 'Bít tắc bã nhờn', iconName: 'apps-outline', iconBg: '#EFF6FF', iconColor: '#2563EB' },
    { id: 'redness', title: 'Mẩn đỏ', desc: 'Dễ ửng đỏ, lộ mao mạch', iconName: 'flame-outline', iconBg: '#FDF2F8', iconColor: '#DB2777' },
  ];

  const sensitivityOptions: QuizOption[] = [
    { id: 'high', title: 'Rất nhạy cảm', desc: 'Dễ phản ứng với mỹ phẩm', iconName: 'shield-outline', iconBg: '#FEE2E2', iconColor: '#DC2626' },
    { id: 'medium', title: 'Hơi nhạy cảm', desc: 'Thỉnh thoảng kích ứng nhẹ', iconName: 'alert-circle-outline', iconBg: '#FFEDD5', iconColor: '#EA580C' },
    { id: 'normal', title: 'Da thường', desc: 'Hợp với hầu hết sản phẩm', iconName: 'shield-checkmark-outline', iconBg: '#DCFCE7', iconColor: '#16A34A' },
    { id: 'unsure', title: 'Không chắc', desc: 'Cần hỗ trợ xác định', iconName: 'help-circle-outline', iconBg: '#F3F4F6', iconColor: '#4B5563' },
  ];

  const lifestyleOptions: QuizOption[] = [
    { id: 'stress', title: 'Căng thẳng', desc: 'Áp lực công việc, lo âu hằng ngày', iconName: 'pulse-outline', iconBg: '#FEF2F2', iconColor: '#DC2626' },
    { id: 'sleep', title: 'Giấc ngủ', desc: 'Ngủ dưới 7 tiếng hoặc giờ giấc thất thường', iconName: 'moon-outline', iconBg: '#EFF6FF', iconColor: '#2563EB' },
    { id: 'sun', title: 'Ánh nắng', desc: 'Hoạt động ngoài trời, tiếp xúc nhiều tia UV', iconName: 'sunny-outline', iconBg: '#FEFCE8', iconColor: '#CA8A04' },
    { id: 'diet', title: 'Chế độ ăn', desc: 'Đồ ngọt, cay nóng hoặc thực phẩm chế biến sẵn', iconName: 'restaurant-outline', iconBg: '#F0FDF4', iconColor: '#16A34A' },
  ];

  const goalOptions: QuizOption[] = [
    { id: 'g1', title: 'Da sạch mụn, đều màu', desc: 'Kiểm soát bã nhờn và thâm sau mụn', iconName: 'checkmark-done-circle-outline', iconBg: '#FEF2F2', iconColor: '#DC2626' },
    { id: 'g2', title: 'Cấp ẩm căng bóng Glass Skin', desc: 'Tăng cường hàng rào giữ nước', iconName: 'water-outline', iconBg: '#EFF6FF', iconColor: '#2563EB' },
    { id: 'g3', title: 'Chống lão hóa & Nâng cơ', desc: 'Làm mờ nếp nhăn và săn chắc da', iconName: 'trending-up-outline', iconBg: '#FEFCE8', iconColor: '#CA8A04' },
    { id: 'g4', title: 'Phục hồi da nhạy cảm', desc: 'Làm dịu và củng cố màng bảo vệ', iconName: 'shield-outline', iconBg: '#F0FDF4', iconColor: '#16A34A' },
  ];

  const toggleMultiSelect = (list: string[], setList: (val: string[]) => void, item: string) => {
    setErrorText('');
    if (list.includes(item)) {
      setList(list.filter(c => c !== item));
    } else {
      setList([...list, item]);
    }
  };

  const handleNext = () => {
    if (step === 1) {
      if (!selectedSkinType) {
        setErrorText('Vui lòng chọn loại da của bạn');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (selectedConcerns.length === 0) {
        setErrorText('Vui lòng chọn ít nhất một vấn đề');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      setStep(5);
    } else if (step === 5) {
      updateUser({
        skinType: selectedSkinType,
        concerns: selectedConcerns,
        goals: selectedGoal,
      });
      setCurrentScreen(isAuthenticated ? 'main' : 'login');
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      setCurrentScreen(isAuthenticated ? 'main' : 'welcome');
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={handleBack} 
          style={styles.backButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.stepText}>Bước {step}/5</Text>
      </View>

      {/* Progress Bar 8px rounded */}
      <View style={styles.progressContainer}>
        <View style={[styles.progressBar, { width: `${(step / 5) * 100}%` }]} />
      </View>

      <ScrollView 
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {step === 1 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Da của bạn thuộc loại nào?</Text>
              <Text style={styles.questionSubtitle}>Chọn đáp án mô tả đúng nhất làn da của bạn</Text>
            </View>

            <View style={styles.optionsSection}>
              {skinTypeOptions.map(option => {
                const isSelected = selectedSkinType === option.title;
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedSkinType(option.title);
                      setErrorText('');
                    }}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: option.iconBg }, isSelected && styles.iconCircleSelected]}>
                      <Ionicons name={option.iconName} size={22} color={isSelected ? colors.primary : option.iconColor} />
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Mối quan tâm chính của bạn là gì?</Text>
              <Text style={styles.questionSubtitle}>
                Chọn tất cả đáp án phù hợp để chúng tôi cá nhân hóa chu trình dưỡng da cho bạn
              </Text>
            </View>

            <View style={styles.optionsSection}>
              {concernOptions.map(option => {
                const isSelected = selectedConcerns.includes(option.title);
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => toggleMultiSelect(selectedConcerns, setSelectedConcerns, option.title)}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: option.iconBg }, isSelected && styles.iconCircleSelected]}>
                      <Ionicons name={option.iconName} size={22} color={isSelected ? colors.primary : option.iconColor} />
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                      {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 3 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Da bạn nhạy cảm ở mức nào?</Text>
              <Text style={styles.questionSubtitle}>Điều này giúp chúng tôi gợi ý sản phẩm phù hợp với loại da của bạn.</Text>
            </View>

            <View style={styles.optionsSection}>
              {sensitivityOptions.map(option => {
                const isSelected = selectedSensitivity === option.title;
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedSensitivity(option.title);
                      setErrorText('');
                    }}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: option.iconBg }, isSelected && styles.iconCircleSelected]}>
                      <Ionicons name={option.iconName} size={22} color={isSelected ? colors.primary : option.iconColor} />
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 4 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Điều gì ảnh hưởng đến da bạn?</Text>
              <Text style={styles.questionSubtitle}>Chọn tất cả yếu tố lối sống ảnh hưởng đến sức khỏe làn da</Text>
            </View>

            <View style={styles.optionsSection}>
              {lifestyleOptions.map(option => {
                const isSelected = selectedLifestyles.includes(option.title);
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => toggleMultiSelect(selectedLifestyles, setSelectedLifestyles, option.title)}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: option.iconBg }, isSelected && styles.iconCircleSelected]}>
                      <Ionicons name={option.iconName} size={22} color={isSelected ? colors.primary : option.iconColor} />
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                      {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 5 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Mục tiêu chăm sóc da của bạn?</Text>
              <Text style={styles.questionSubtitle}>AI sẽ thiết kế lộ trình đạt được mục tiêu trong 30 ngày</Text>
            </View>

            <View style={styles.optionsSection}>
              {goalOptions.map(option => {
                const isSelected = selectedGoal === option.title;
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedGoal(option.title);
                      setErrorText('');
                    }}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: option.iconBg }, isSelected && styles.iconCircleSelected]}>
                      <Ionicons name={option.iconName} size={22} color={isSelected ? colors.primary : option.iconColor} />
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <Button 
          title={
            step === 5
              ? isAuthenticated
                ? 'Hoàn tất & Lưu hồ sơ'
                : 'Hoàn tất & Đăng nhập'
              : 'Tiếp tục'
          }
          size="lg"
          onPress={handleNext}
          style={styles.continueButton}
        />
        {Boolean(errorText) && (
          <Text style={styles.errorBanner}>{errorText}</Text>
        )}
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
    color: '#6B7280',
    fontWeight: '500',
  },
  progressContainer: {
    height: 8,
    backgroundColor: '#F3F4F6',
    marginHorizontal: 24,
    borderRadius: 9999,
    overflow: 'hidden',
    marginBottom: 16,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#55DBBA',
    borderRadius: 9999,
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  questionSection: {
    marginVertical: 16,
  },
  questionTitle: {
    fontSize: 24,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  questionSubtitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
    lineHeight: 20,
  },
  optionsSection: {
    gap: 12,
    marginTop: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F3F4F6',
    borderRadius: 16,
    padding: 16,
    minHeight: 88,
  },
  optionCardSelected: {
    borderColor: '#55DBBA',
    backgroundColor: 'rgba(85, 219, 186, 0.05)',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  iconCircleSelected: {
    backgroundColor: 'rgba(85, 219, 186, 0.1)',
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  optionTitleSelected: {
    color: '#37C6A3',
  },
  optionDesc: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
    lineHeight: 18,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: '#55DBBA',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#55DBBA',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#55DBBA',
    borderColor: '#55DBBA',
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 18,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  continueButton: {
    width: '100%',
    height: 56,
    borderRadius: 16,
  },
  errorBanner: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 13,
    color: '#EF4444',
  },
});
