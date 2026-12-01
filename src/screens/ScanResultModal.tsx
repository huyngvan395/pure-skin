import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { ProductImage } from '../components/common/ProductImage';
import { useApp } from '../store/AppContext';
import { HeatmapModal } from './HeatmapModal';

export const ScanResultModal: React.FC = () => {
  const {
    latestScan,
    routines,
    applyRecommendedRoutines,
    setCurrentScreen,
    setActiveTab,
    sendChatMessage,
    user,
  } = useApp();

  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [selectedRoutinePreview, setSelectedRoutinePreview] = useState<
    'morning' | 'night' | 'weekly'
  >('morning');

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const getStatusPillColors = (score: number) => {
    if (score < 72) {
      return { bg: '#FEE2E2', text: '#DC2626' };
    }
    if (score < 82) {
      return { bg: '#FEF3C7', text: '#B45309' };
    }
    return { bg: '#F0FDF4', text: '#16A34A' };
  };

  const prescribedRoutines = latestScan.recommendedRoutines || routines;
  const activePreviewPlan =
    prescribedRoutines.find(r => r.type === selectedRoutinePreview) ||
    prescribedRoutines[0];

  const diagnosedSkinType = latestScan.detectedSkinType || user.skinType;
  const diagnosedConcerns =
    latestScan.detectedConcerns && latestScan.detectedConcerns.length > 0
      ? latestScan.detectedConcerns
      : user.concerns;

  const allMetrics = [
    {
      key: 'hydration',
      label: 'Độ ẩm tầng sâu',
      icon: 'water-outline',
      iconBg: colors.primaryLight,
      iconColor: colors.primary,
      data: latestScan.metrics.hydration,
    },
    {
      key: 'pores',
      label: 'Lỗ chân lông',
      icon: 'apps-outline',
      iconBg: '#FFFBEB',
      iconColor: '#D97706',
      data: latestScan.metrics.pores,
    },
    {
      key: 'redness',
      label: 'Độ dịu da & Mao mạch',
      icon: 'flame-outline',
      iconBg: '#FEF2F2',
      iconColor: '#EF4444',
      data: latestScan.metrics.redness || { score: 82, text: 'Ổn định' },
    },
    {
      key: 'elasticity',
      label: 'Độ đàn hồi',
      icon: 'shield-checkmark-outline',
      iconBg: '#EFF6FF',
      iconColor: '#3B82F6',
      data: latestScan.metrics.elasticity,
    },
    {
      key: 'pigmentation',
      label: 'Sắc tố & Đều màu',
      icon: 'color-wand-outline',
      iconBg: '#ECFEFF',
      iconColor: '#0891B2',
      data: latestScan.metrics.pigmentation || { score: 84, text: 'Đều màu' },
    },
    {
      key: 'wrinkles',
      label: 'Độ mịn & Rãnh nhăn',
      icon: 'pulse-outline',
      iconBg: '#F3E8FF',
      iconColor: '#8B5CF6',
      data: latestScan.metrics.wrinkles || { score: 88, text: 'Mịn màng' },
    },
    {
      key: 'uvDamage',
      label: 'Tổn thương UV',
      icon: 'sunny-outline',
      iconBg: colors.secondaryPinkLight,
      iconColor: '#D9534F',
      data: latestScan.metrics.uvDamage,
      isInverse: true,
    },
  ];

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setCurrentScreen('main')}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Chẩn đoán & Liệu trình AI</Text>
        <TouchableOpacity
          style={styles.shareButton}
          onPress={() =>
            triggerToast('Đã lưu hồ sơ chẩn đoán & phác đồ điều trị vào tài khoản!')
          }
        >
          <Ionicons name="bookmark-outline" size={20} color={colors.text.secondary} />
        </TouchableOpacity>
      </View>

      {toastMsg && (
        <View style={styles.toastBanner}>
          <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Score Hero Section */}
        <View style={styles.scoreHero}>
          <View style={styles.avatarBorderWrapper}>
            <Image
              source={latestScan.imageUri}
              style={styles.faceResultImage}
              resizeMode="cover"
            />
            <View style={styles.scoreBadgeCircle}>
              <Text style={styles.scoreBadgeNumber}>{latestScan.overallScore}</Text>
              <Text style={styles.scoreBadgeMax}>/100</Text>
            </View>
          </View>

          <Text style={styles.statusTitle}>{latestScan.statusText}</Text>
          <Text style={styles.scanTimestamp}>
            Phân tích khuôn mặt lúc {latestScan.time} · {latestScan.date}
          </Text>

          {/* Diagnosed Skin Type & Concerns Summary */}
          <View style={styles.diagnosisSummaryBox}>
            <View style={styles.diagnosisTypeRow}>
              <Ionicons name="medical" size={16} color="#0D9488" />
              <Text style={styles.diagnosisTypeLabel}>Chẩn đoán nền da:</Text>
              <Text style={styles.diagnosisTypeValue}>{diagnosedSkinType}</Text>
            </View>

            <View style={styles.concernsChipRow}>
              {diagnosedConcerns.map((concern, i) => (
                <View key={i} style={styles.concernChip}>
                  <Text style={styles.concernChipText}>{concern}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Heatmap Trigger Button */}
        <TouchableOpacity
          style={styles.heatmapCta}
          onPress={() => setShowHeatmap(true)}
          activeOpacity={0.8}
        >
          <View style={styles.heatmapCtaIcon}>
            <Ionicons name="layers" size={20} color="#0D9488" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heatmapCtaTitle}>Xem bản đồ nhiệt khuôn mặt</Text>
            <Text style={styles.heatmapCtaSub}>
              Phân bố vùng dầu chữ T, lỗ chân lông & mao mạch dưới da
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </TouchableOpacity>

        {/* 7 Diagnostics Grid */}
        <Text style={styles.sectionTitle}>7 Chỉ số chẩn đoán từ khuôn mặt</Text>

        <View style={styles.metricsGrid}>
          {allMetrics.map(item => {
            const effectiveScore = item.isInverse
              ? 100 - item.data.score
              : item.data.score;
            const pillColors = getStatusPillColors(effectiveScore);
            return (
              <Card key={item.key} style={styles.metricCard}>
                <View style={[styles.metricIconWrap, { backgroundColor: item.iconBg }]}>
                  <Ionicons name={item.icon as any} size={22} color={item.iconColor} />
                </View>
                <Text style={styles.metricCardLabel}>{item.label}</Text>
                <Text style={styles.metricCardScore}>{item.data.score}%</Text>
                <View style={[styles.statusPill, { backgroundColor: pillColors.bg }]}>
                  <Text style={[styles.statusPillText, { color: pillColors.text }]}>
                    {item.data.text}
                  </Text>
                </View>
              </Card>
            );
          })}
        </View>

        {/* AI Insight Card */}
        <View style={styles.aiInsightBox}>
          <View style={styles.aiInsightHeader}>
            <Ionicons
              name="sparkles"
              size={18}
              color={colors.primary}
              style={{ marginRight: 6 }}
            />
            <Text style={styles.aiInsightTitle}>Chẩn đoán Bác sĩ Da liễu AI</Text>
          </View>
          <Text style={styles.aiInsightText}>{latestScan.aiInsight}</Text>
        </View>

        {/* Prescribed Skincare Routines Directly From Face Scan */}
        <View style={styles.prescribedSection}>
          <View style={styles.prescribedHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>
                Phác đồ điều trị đề xuất cho khuôn mặt bạn
              </Text>
              <Text style={styles.prescribedSubtitle}>
                Tự động thiết kế dựa trên chỉ số quét & nền {diagnosedSkinType.toLowerCase()}
              </Text>
            </View>
          </View>

          {/* Routine Type Tabs */}
          <View style={styles.routineTabRow}>
            {(
              [
                { key: 'morning', label: 'Buổi sáng', icon: 'sunny-outline' },
                { key: 'night', label: 'Buổi tối', icon: 'moon-outline' },
                { key: 'weekly', label: 'Chuyên sâu tuần', icon: 'sparkles-outline' },
              ] as const
            ).map(tab => {
              const isSelected = selectedRoutinePreview === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[
                    styles.routineTabBtn,
                    isSelected && styles.routineTabBtnActive,
                  ]}
                  onPress={() => setSelectedRoutinePreview(tab.key)}
                >
                  <Ionicons
                    name={tab.icon}
                    size={15}
                    color={isSelected ? '#FFFFFF' : colors.text.subtle}
                  />
                  <Text
                    style={[
                      styles.routineTabText,
                      isSelected && styles.routineTabTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Prescribed Steps List */}
          {activePreviewPlan && (
            <Card style={styles.prescribedCard}>
              <View style={styles.prescribedPlanHeader}>
                <Text style={styles.prescribedPlanTitle}>{activePreviewPlan.title}</Text>
                <Text style={styles.prescribedPlanSub}>{activePreviewPlan.subtitle}</Text>
              </View>

              {activePreviewPlan.steps.map((step, idx) => (
                <View
                  key={step.id}
                  style={[
                    styles.prescribedStepRow,
                    idx === activePreviewPlan.steps.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.stepOrderCircle}>
                    <Text style={styles.stepOrderNumber}>{idx + 1}</Text>
                  </View>

                  <ProductImage
                    imageUri={step.productImage}
                    productName={step.productName || step.name}
                    category={step.category}
                    width={46}
                    height={46}
                    borderRadius={10}
                    style={{ marginRight: 10, marginTop: 2 }}
                  />

                  <View style={{ flex: 1 }}>
                    <View style={styles.stepTopLine}>
                      <Text style={styles.stepCategoryTag}>{step.category}</Text>
                      <Text style={styles.stepDurationText}>{step.durationMinutes} phút</Text>
                    </View>
                    <Text style={styles.prescribedStepName}>{step.name}</Text>
                    {step.productName && (
                      <Text style={styles.prescribedProductText}>
                        Sản phẩm thực tế: {step.productName}
                      </Text>
                    )}
                    {step.description && (
                      <Text style={styles.prescribedReasonText}>{step.description}</Text>
                    )}
                  </View>
                </View>
              ))}
            </Card>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <Button
            title="Áp dụng & Bắt đầu Liệu trình điều trị này"
            size="lg"
            onPress={() => {
              if (latestScan.recommendedRoutines) {
                applyRecommendedRoutines(latestScan.recommendedRoutines);
              }
              setCurrentScreen('main');
              setActiveTab('routine');
            }}
            style={styles.mainActionBtn}
          />

          <TouchableOpacity
            style={styles.chatActionBtn}
            activeOpacity={0.8}
            onPress={() => {
              sendChatMessage(
                `Tôi vừa quét khuôn mặt được chẩn đoán là "${diagnosedSkinType}" (${latestScan.overallScore}/100 điểm: Độ ẩm ${latestScan.metrics.hydration.score}%, Lỗ chân lông ${latestScan.metrics.pores.score}%, Độ dịu da ${latestScan.metrics.redness.score}%). Hãy giải thích chi tiết cách dùng các hoạt chất trong liệu trình đề xuất cho tôi!`
              );
              setCurrentScreen('chat');
            }}
          >
            <Ionicons
              name="chatbubbles-outline"
              size={20}
              color={colors.text.primary}
              style={{ marginRight: 8 }}
            />
            <Text style={styles.chatActionText}>
              Hỏi Bác sĩ AI về phác đồ điều trị này
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Heatmap Modal */}
      <HeatmapModal visible={showHeatmap} onClose={() => setShowHeatmap(false)} />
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
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  backButton: {
    padding: 6,
  },
  headerTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  shareButton: {
    padding: 6,
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primaryDark,
    marginHorizontal: spacing.screenPadding,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  toastText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: '#FFFFFF',
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: 44,
  },
  scoreHero: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  avatarBorderWrapper: {
    position: 'relative',
    width: 140,
    height: 140,
    borderRadius: 70,
    padding: 4,
    borderWidth: 3,
    borderColor: colors.primary,
    marginBottom: spacing.md,
  },
  faceResultImage: {
    width: '100%',
    height: '100%',
    borderRadius: 66,
  },
  scoreBadgeCircle: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    backgroundColor: colors.primaryDark,
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  scoreBadgeNumber: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
  scoreBadgeMax: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.85)',
    marginLeft: 1,
  },
  statusTitle: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: 4,
    textAlign: 'center',
  },
  scanTimestamp: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    marginBottom: spacing.md,
  },
  diagnosisSummaryBox: {
    width: '100%',
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
  },
  diagnosisTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 8,
  },
  diagnosisTypeLabel: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
  },
  diagnosisTypeValue: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: '#0D9488',
  },
  concernsChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  concernChip: {
    backgroundColor: colors.background.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: '#99F6E4',
  },
  concernChipText: {
    fontSize: 11,
    fontWeight: typography.weight.medium,
    color: colors.text.secondary,
  },
  heatmapCta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.subtle,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  heatmapCtaIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  heatmapCtaTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  heatmapCtaSub: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    marginTop: 2,
    lineHeight: 17,
  },
  sectionTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
    lineHeight: 24,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
    marginBottom: spacing.xl,
  },
  metricCard: {
    width: '48%',
    padding: spacing.md,
    alignItems: 'center',
  },
  metricIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  metricCardLabel: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    marginBottom: 4,
    textAlign: 'center',
    lineHeight: 16,
  },
  metricCardScore: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: 6,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
  },
  aiInsightBox: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  aiInsightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  aiInsightTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  aiInsightText: {
    fontSize: typography.size.sm,
    color: colors.text.secondary,
    lineHeight: 22,
  },
  prescribedSection: {
    marginBottom: spacing.xl,
  },
  prescribedHeaderRow: {
    marginBottom: spacing.md,
  },
  prescribedSubtitle: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  routineTabRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.md,
  },
  routineTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background.subtle,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  routineTabBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  routineTabText: {
    fontSize: 12,
    fontWeight: typography.weight.semibold,
    color: colors.text.subtle,
  },
  routineTabTextActive: {
    color: '#FFFFFF',
  },
  prescribedCard: {
    padding: spacing.md,
  },
  prescribedPlanHeader: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
    paddingBottom: spacing.sm,
    marginBottom: spacing.sm,
  },
  prescribedPlanTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  prescribedPlanSub: {
    fontSize: typography.size.xs,
    color: colors.primaryDark,
    marginTop: 2,
  },
  prescribedStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
    gap: 12,
  },
  stepOrderCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepOrderNumber: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  stepTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  stepCategoryTag: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
    color: '#0D9488',
  },
  stepDurationText: {
    fontSize: 11,
    color: colors.text.light,
  },
  prescribedStepName: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    lineHeight: 20,
    marginBottom: 2,
  },
  prescribedProductText: {
    fontSize: 12,
    fontWeight: typography.weight.medium,
    color: colors.primaryDark,
    marginBottom: 4,
  },
  prescribedReasonText: {
    fontSize: 12,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  actionButtons: {
    gap: spacing.sm,
  },
  mainActionBtn: {
    marginBottom: spacing.xs,
  },
  chatActionBtn: {
    flexDirection: 'row',
    minHeight: 50,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  chatActionText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.text.secondary,
    textAlign: 'center',
  },
});
