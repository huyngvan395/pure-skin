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
import { resolveImageSource } from '../utils/imageSource';

const DEFAULT_FACE_IMAGE = require('../assets/images/result_face.png');

export const ScanResultModal: React.FC = () => {
  const {
    latestScan,
    routines,
    applyRecommendedRoutines,
    setCurrentScreen,
    openHeatmap,
    setActiveTab,
    sendChatMessage,
    user,
  } = useApp();

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const heroImgKey = `${latestScan.id}_${String(latestScan.imageUri || '')}`;
  const [failedHeroImgKey, setFailedHeroImgKey] = useState<string | null>(null);
  const heroImgFailed = failedHeroImgKey === heroImgKey;
  const [selectedRoutinePreview, setSelectedRoutinePreview] = useState<
    'morning' | 'night' | 'weekly'
  >('morning');

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const getMetricStatusBadge = (score: number, isInverse?: boolean) => {
    const effectiveScore = isInverse ? 100 - score : score;
    if (effectiveScore >= 75) {
      return {
        label: isInverse ? 'Thấp · Tốt' : 'Tốt',
        bg: colors.softMint,
        text: colors.teal,
        border: colors.mintBorderStrong,
      };
    }
    if (effectiveScore >= 55) {
      return {
        label: isInverse ? 'Trung bình' : 'Khá · Trung bình',
        bg: colors.status.warningBg,
        text: colors.status.warningDark,
        border: colors.status.warningBorder,
      };
    }
    return {
      label: isInverse ? 'Cao · Cần chống nắng' : 'Cần cải thiện',
      bg: colors.status.errorBg,
      text: colors.status.errorDark,
      border: colors.status.errorBorder,
    };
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
      iconBg: colors.status.warningSoft,
      iconColor: colors.status.warningDark,
      data: latestScan.metrics.pores,
    },
    {
      key: 'redness',
      label: 'Độ dịu da & Mao mạch',
      icon: 'flame-outline',
      iconBg: colors.status.errorSoft,
      iconColor: colors.status.error,
      data: latestScan.metrics.redness || { score: 82, text: 'Ổn định' },
    },
    {
      key: 'elasticity',
      label: 'Độ đàn hồi',
      icon: 'shield-checkmark-outline',
      iconBg: colors.status.infoBg,
      iconColor: colors.status.info,
      data: latestScan.metrics.elasticity,
    },
    {
      key: 'pigmentation',
      label: 'Sắc tố & Đều màu',
      icon: 'color-wand-outline',
      iconBg: colors.status.cyanBg,
      iconColor: colors.status.cyan,
      data: latestScan.metrics.pigmentation || { score: 84, text: 'Đều màu' },
    },
    {
      key: 'wrinkles',
      label: 'Độ mịn & Rãnh nhăn',
      icon: 'pulse-outline',
      iconBg: colors.status.purpleBg,
      iconColor: colors.status.purple,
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
          <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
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
              source={
                heroImgFailed
                  ? DEFAULT_FACE_IMAGE
                  : resolveImageSource(latestScan.imageUri, DEFAULT_FACE_IMAGE)
              }
              style={styles.faceResultImage}
              resizeMode="cover"
              onError={() => setFailedHeroImgKey(heroImgKey)}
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
          onPress={() => openHeatmap('scan_result')}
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
        <View style={styles.metricsSectionHeader}>
          <Text style={styles.sectionTitle}>7 Chỉ số chẩn đoán từ khuôn mặt</Text>
          <Text style={styles.metricsSectionHint}>
            Đánh giá trực tiếp từ kết cấu, độ ẩm và sắc tố ảnh khuôn mặt
          </Text>
        </View>

        <View style={styles.metricsRowsWrap}>
          {[0, 2, 4].map(startIdx => {
            const pair = allMetrics.slice(startIdx, startIdx + 2);
            return (
              <View key={`metric-row-${startIdx}`} style={styles.metricRowPair}>
                {pair.map(item => {
                  const statusBadge = getMetricStatusBadge(item.data.score, item.isInverse);
                  const detailText = (item.data.text || '').trim();
                  return (
                    <Card key={item.key} style={styles.metricCard}>
                      <View style={styles.metricCardTop}>
                        <View style={[styles.metricIconWrap, { backgroundColor: item.iconBg }]}>
                          <Ionicons name={item.icon as any} size={20} color={item.iconColor} />
                        </View>
                        <Text style={styles.metricCardLabel} numberOfLines={2}>
                          {item.label}
                        </Text>
                        <Text style={styles.metricCardScore}>{item.data.score}%</Text>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: statusBadge.bg,
                              borderColor: statusBadge.border,
                            },
                          ]}
                        >
                          <Text
                            style={[styles.statusPillText, { color: statusBadge.text }]}
                            numberOfLines={1}
                          >
                            {statusBadge.label}
                          </Text>
                        </View>
                      </View>

                      {detailText.length > 0 && (
                        <View style={styles.metricDescBox}>
                          <Text style={styles.metricDescText}>{detailText}</Text>
                        </View>
                      )}
                    </Card>
                  );
                })}
              </View>
            );
          })}

          {/* 7th Metric (UV Damage) as Balanced Full-Width Card */}
          {(() => {
            const uvItem = allMetrics[6];
            if (!uvItem) return null;
            const statusBadge = getMetricStatusBadge(uvItem.data.score, uvItem.isInverse);
            const detailText = (uvItem.data.text || '').trim();
            return (
              <Card style={styles.metricCardFullWidth}>
                <View style={styles.metricFullHeaderRow}>
                  <View style={styles.metricFullLeft}>
                    <View style={[styles.metricIconWrap, { backgroundColor: uvItem.iconBg, marginBottom: 0 }]}>
                      <Ionicons name={uvItem.icon as any} size={20} color={uvItem.iconColor} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.metricFullLabel}>{uvItem.label}</Text>
                      <Text style={styles.metricFullSubHint}>Chỉ số càng thấp càng an toàn</Text>
                    </View>
                  </View>
                  <View style={styles.metricFullRight}>
                    <Text style={styles.metricFullScore}>{uvItem.data.score}%</Text>
                    <View
                      style={[
                        styles.statusPill,
                        {
                          backgroundColor: statusBadge.bg,
                          borderColor: statusBadge.border,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.statusPillText, { color: statusBadge.text }]}
                        numberOfLines={1}
                      >
                        {statusBadge.label}
                      </Text>
                    </View>
                  </View>
                </View>

                {detailText.length > 0 && (
                  <View style={styles.metricDescBoxFull}>
                    <Text style={styles.metricDescTextLeft}>{detailText}</Text>
                  </View>
                )}
              </Card>
            );
          })()}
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

        {/* Direct Region-by-Region Visual Observations (Forehead / Nose / Cheeks / Chin) */}
        {latestScan.regionObservations && (
          <View style={styles.regionBox}>
            <View style={styles.aiInsightHeader}>
              <Ionicons
                name="scan-outline"
                size={18}
                color="#0D9488"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.regionTitle}>Quan sát trực tiếp từng vùng khuôn mặt</Text>
            </View>
            {(
              [
                { label: 'Vùng trán', text: latestScan.regionObservations.forehead },
                { label: 'Vùng mũi', text: latestScan.regionObservations.nose },
                { label: 'Hai bên má', text: latestScan.regionObservations.cheeks },
                { label: 'Vùng cằm', text: latestScan.regionObservations.chin },
              ] as const
            ).map(zone => (
              <View key={zone.label} style={styles.regionRow}>
                <Text style={styles.regionLabel}>{zone.label}:</Text>
                <Text style={styles.regionText}>{zone.text}</Text>
              </View>
            ))}
          </View>
        )}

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
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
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
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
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
    color: colors.teal,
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
    borderColor: colors.mintBorderSoft,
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
    marginBottom: 4,
    lineHeight: 26,
  },
  metricsSectionHeader: {
    marginTop: 4,
    marginBottom: spacing.md,
  },
  metricsSectionHint: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  metricsRowsWrap: {
    gap: 12,
    marginBottom: spacing.xl,
  },
  metricRowPair: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border.slate,
  },
  metricCardTop: {
    width: '100%',
    alignItems: 'center',
  },
  metricIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  metricCardLabel: {
    fontSize: 12.5,
    fontWeight: typography.weight.semibold,
    color: colors.text.subtle,
    marginBottom: 4,
    textAlign: 'center',
    lineHeight: 17,
    minHeight: 34,
  },
  metricCardScore: {
    fontSize: 24,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 8,
    lineHeight: 28,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    alignSelf: 'center',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
    lineHeight: 14,
  },
  metricDescBox: {
    width: '100%',
    marginTop: 10,
    backgroundColor: colors.canvas,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  metricDescText: {
    fontSize: 12,
    color: colors.text.slate,
    lineHeight: 18,
    textAlign: 'center',
  },
  metricCardFullWidth: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 10,
  },
  metricFullHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metricFullLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metricFullLabel: {
    fontSize: 14,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 20,
  },
  metricFullSubHint: {
    fontSize: 11.5,
    color: colors.text.subtle,
    marginTop: 2,
  },
  metricFullRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  metricFullScore: {
    fontSize: 22,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 26,
  },
  metricDescBoxFull: {
    width: '100%',
    backgroundColor: colors.canvas,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  metricDescTextLeft: {
    fontSize: 12.5,
    color: colors.text.slate,
    lineHeight: 19,
    textAlign: 'left',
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
  regionBox: {
    backgroundColor: colors.canvas,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 8,
  },
  regionTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text.slateDark,
  },
  regionRow: {
    gap: 2,
  },
  regionLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  regionText: {
    fontSize: typography.size.xs,
    color: colors.text.secondary,
    lineHeight: 18,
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
