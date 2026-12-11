import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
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
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';
import { PreScanPopupModal } from './PreScanPopupModal';
import { IngredientLibraryModal } from './IngredientLibraryModal';
import { resolveImageSource } from '../utils/imageSource';

const DEFAULT_FACE_IMAGE = require('../assets/images/result_face.png');

export const AnalysisHubScreen: React.FC = () => {
  const {
    user,
    latestScan,
    hasCompletedRealScan,
    scanHistory,
    setCurrentScreen,
    openHeatmap,
    setActiveTab,
  } = useApp();

  const [showPreScan, setShowPreScan] = useState<boolean>(false);
  const [showInciScanner, setShowInciScanner] = useState<boolean>(false);
  const thumbKey = `${latestScan.id}_${String(latestScan.imageUri || '')}`;
  const [failedThumbKey, setFailedThumbKey] = useState<string | null>(null);
  const thumbFailed = failedThumbKey === thumbKey;

  const hour = new Date().getHours();
  const timeGreeting =
    hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      {/* App Bar (Synced with Figma Digital Design — PureSkin Leaf Brand) */}
      <View style={styles.appBar}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Ionicons name="leaf" size={16} color={colors.text.white} />
          </View>
          <Text style={styles.brandText}>PureSkin</Text>
        </View>

        <TouchableOpacity
          style={styles.chatIconButton}
          onPress={() => setCurrentScreen('chat')}
          activeOpacity={0.8}
        >
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={20}
            color={colors.text.secondary}
          />
          <View style={styles.onlineDot} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Section (Synced with Figma Analysis Hub 37:115) */}
        <View style={styles.welcomeSection}>
          <Text style={styles.greetingTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {timeGreeting}, {user.name}!
          </Text>
          <Text style={styles.greetingSubtitle}>
            {hasCompletedRealScan
              ? `Nền da: ${latestScan.detectedSkinType || user.skinType} · Sẵn sàng theo dõi da hôm nay`
              : 'Sẵn sàng phân tích da hằng ngày chưa?'}
          </Text>
        </View>

        {/* Latest Scan Section (Zero truncation on 360px-390px) */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle} numberOfLines={1}>
            Lần quét gần nhất
          </Text>
          {hasCompletedRealScan && (
            <TouchableOpacity
              style={{ flexShrink: 0, marginLeft: 8 }}
              onPress={() => setCurrentScreen('scan_result')}
              activeOpacity={0.7}
            >
              <Text style={styles.viewDetailText} numberOfLines={1}>
                Xem chi tiết
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {hasCompletedRealScan ? (
          <Card style={styles.scanCard}>
            <View style={styles.scanSummaryRow}>
              <View style={styles.faceImageWrapper}>
                <Image
                  source={
                    thumbFailed
                      ? DEFAULT_FACE_IMAGE
                      : resolveImageSource(latestScan.imageUri, DEFAULT_FACE_IMAGE)
                  }
                  style={styles.faceThumbnail}
                  resizeMode="cover"
                  onError={() => setFailedThumbKey(thumbKey)}
                />
              </View>

              <View style={styles.scanInfo}>
                <View style={styles.scanHeaderDetails}>
                  <Text style={styles.scanType}>
                    {latestScan.detectedSkinType || 'Quét khuôn mặt AI'}
                  </Text>
                  <Text style={styles.scanTime}>
                    {latestScan.date}, {latestScan.time}
                  </Text>
                </View>

                <View style={styles.scoreRow}>
                  <View style={styles.scoreStatusWrap}>
                    <View style={styles.scoreDot} />
                    <Text style={styles.scoreStatus}>
                      {latestScan.statusText}
                    </Text>
                  </View>
                  <Text style={styles.scoreNumber}>{latestScan.overallScore}</Text>
                </View>
              </View>
            </View>

            {/* 3 Primary Metric Badges */}
            <View style={styles.metricRow}>
              <View style={styles.metricItem}>
                <View style={[styles.metricIconBox, { backgroundColor: colors.primaryLight }]}>
                  <Ionicons name="water-outline" size={20} color={colors.primary} />
                </View>
                <Text style={styles.metricLabel}>Độ ẩm</Text>
                <Text style={styles.metricValue}>{latestScan.metrics.hydration.score}%</Text>
              </View>

              <View style={styles.metricItem}>
                <View style={[styles.metricIconBox, { backgroundColor: '#FFFBEB' }]}>
                  <Ionicons name="apps-outline" size={20} color="#D97706" />
                </View>
                <Text style={styles.metricLabel}>Lỗ chân lông</Text>
                <Text style={styles.metricValue}>{latestScan.metrics.pores.score}%</Text>
              </View>

              <View style={styles.metricItem}>
                <View style={[styles.metricIconBox, { backgroundColor: '#FEF2F2' }]}>
                  <Ionicons name="flame-outline" size={20} color="#EF4444" />
                </View>
                <Text style={styles.metricLabel}>Độ dịu da</Text>
                <Text style={styles.metricValue}>{latestScan.metrics.redness.score}%</Text>
              </View>
            </View>

            {/* Heatmap preview trigger */}
            <TouchableOpacity
              style={styles.heatmapBanner}
              onPress={() => openHeatmap('main')}
              activeOpacity={0.7}
            >
              <View style={styles.heatmapIconCircle}>
                <Ionicons name="layers-outline" size={18} color="#0D9488" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heatmapBannerTitle}>Bản đồ nhiệt khuôn mặt</Text>
                <Text style={styles.heatmapBannerSub}>
                  Xem vùng dầu chữ T, lỗ chân lông & mao mạch
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.primary} />
            </TouchableOpacity>

            {/* AI Diagnosis Insight Box (Synced with Figma 37:115) */}
            <View style={styles.tipBox}>
              <View style={styles.tipHeader}>
                <Ionicons name="sparkles" size={16} color={colors.primaryDark} />
                <Text style={styles.tipTitle}>Nhận định AI</Text>
              </View>
              <Text style={styles.tipContent}>{latestScan.aiInsight}</Text>
            </View>
          </Card>
        ) : (
          /* First-Time Real Scan Onboarding Card (No Mock Face Data) */
          <Card style={styles.emptyScanCard}>
            <View style={styles.emptyScanIconCircle}>
              <Ionicons name="scan-outline" size={36} color={colors.primaryDark} />
            </View>
            <Text style={styles.emptyScanTitle}>
              Chưa có dữ liệu quét khuôn mặt của bạn
            </Text>
            <Text style={styles.emptyScanBody}>
              Hãy chụp trực tiếp khuôn mặt mộc bằng Camera trước hoặc tải ảnh chân dung lên để AI đo lường 7 chỉ số sinh học da và tự động thiết kế Liệu trình Sáng · Tối · Tuần phù hợp nhất.
            </Text>
            <Button
              title="Quét khuôn mặt thật ngay"
              size="lg"
              onPress={() => setShowPreScan(true)}
              style={{ width: '100%' }}
            />
          </Card>
        )}

        {/* Quick Actions */}
        <View style={styles.quickActionSection}>
          <Text style={styles.sectionTitle}>Thao tác nhanh</Text>

          <TouchableOpacity
            style={styles.mainScanButton}
            activeOpacity={0.85}
            onPress={() => setShowPreScan(true)}
          >
            <Ionicons
              name="camera-outline"
              size={22}
              color="#FFFFFF"
              style={{ marginRight: 8 }}
            />
            <Text style={styles.mainScanButtonText}>
              {hasCompletedRealScan ? 'Quét khuôn mặt mới' : 'Bắt đầu quét khuôn mặt AI'}
            </Text>
          </TouchableOpacity>

          <View style={styles.actionGrid}>
            <TouchableOpacity
              style={styles.subActionButton}
              activeOpacity={0.8}
              onPress={() => setCurrentScreen('history_list')}
            >
              <Ionicons
                name="time-outline"
                size={18}
                color={colors.text.primary}
                style={{ marginRight: 8 }}
              />
              <Text
                style={styles.subActionText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                Lịch sử ({scanHistory.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.subActionButton}
              activeOpacity={0.8}
              onPress={() => setCurrentScreen('compare_scans')}
            >
              <Ionicons
                name="git-compare-outline"
                size={18}
                color={colors.text.primary}
                style={{ marginRight: 8 }}
              />
              <Text
                style={styles.subActionText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                So sánh tiến trình
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.inciQuickButton}
            activeOpacity={0.85}
            onPress={() => setShowInciScanner(true)}
          >
            <Ionicons name="barcode-outline" size={20} color="#0D9488" />
            <Text style={styles.inciQuickButtonText}>
              Quét bảng thành phần mỹ phẩm (AI INCI Scanner)
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#0D9488" />
          </TouchableOpacity>
        </View>

        {/* Prescribed Routine Shortcut Card */}
        <View style={styles.weeklySection}>
          <Text style={styles.sectionTitle}>Liệu trình điều trị cá nhân hóa</Text>

          <LinearGradient
            colors={['rgba(255, 206, 206, 0.25)', 'rgba(85, 219, 186, 0.2)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.weeklyCard}
          >
            <View style={styles.weeklyHeader}>
              <View style={styles.weeklyTitleRow}>
                <Ionicons
                  name="medkit-outline"
                  size={18}
                  color={colors.primaryDark}
                  style={{ marginRight: 6, flexShrink: 0 }}
                />
                <Text style={styles.weeklyCardTitle}>Phác đồ Sáng · Tối · Tuần</Text>
              </View>
              <Badge
                label={hasCompletedRealScan ? 'Đã đồng bộ từ ảnh quét' : 'Chuẩn y khoa'}
                variant="primary"
                style={{ flexShrink: 0, paddingHorizontal: 10, paddingVertical: 4 }}
                textStyle={{ fontSize: 11 }}
              />
            </View>

            <Text style={styles.weeklyCardBody}>
              {hasCompletedRealScan
                ? `Liệu trình điều trị cho nền "${latestScan.detectedSkinType || user.skinType}" đã được tự động thiết lập dựa trên lần quét mặt gần nhất.`
                : 'Sau khi bạn quét khuôn mặt thật, hệ thống AI sẽ tự động kê các bước làm sạch, hoạt chất đặc trị (BHA, Niacinamide, B5, Retinol) và kem chống nắng phù hợp.'}
            </Text>

            <TouchableOpacity
              style={styles.weeklyLinkButton}
              onPress={() => setActiveTab('routine')}
              activeOpacity={0.7}
            >
              <Text style={styles.weeklyLinkText}>Mở Liệu trình điều trị của tôi →</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </ScrollView>

      {/* Pre-Scan Modal */}
      <PreScanPopupModal
        visible={showPreScan}
        onClose={() => setShowPreScan(false)}
        onProceed={() => {
          setShowPreScan(false);
          setCurrentScreen('camera_scan');
        }}
      />

      {/* AI Product Ingredient Scanner Modal */}
      <IngredientLibraryModal
        visible={showInciScanner}
        initialTab="scanner"
        onClose={() => setShowInciScanner(false)}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  appBar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    backgroundColor: colors.background.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  brandText: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    letterSpacing: -0.3,
  },
  chatIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  onlineDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.background.white,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 40,
  },
  welcomeSection: {
    marginBottom: spacing.lg,
  },
  greetingTitle: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    lineHeight: 30,
  },
  greetingSubtitle: {
    fontSize: typography.size.sm,
    color: colors.text.subtle,
    marginTop: 4,
    lineHeight: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    lineHeight: 24,
  },
  viewDetailText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  scanCard: {
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  emptyScanCard: {
    padding: spacing.xl,
    marginBottom: spacing.xl,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CCFBF1',
  },
  emptyScanIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyScanTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 22,
  },
  emptyScanBody: {
    fontSize: typography.size.sm,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: spacing.lg,
  },
  scanSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  faceImageWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: colors.background.subtle,
    marginRight: spacing.md,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  faceThumbnail: {
    width: '100%',
    height: '100%',
  },
  scanInfo: {
    flex: 1,
  },
  scanHeaderDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  scanType: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    flex: 1,
  },
  scanTime: {
    fontSize: 11,
    color: colors.text.light,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  scoreStatusWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  scoreDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginRight: 6,
    marginTop: 6,
    flexShrink: 0,
  },
  scoreStatus: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.text.secondary,
    lineHeight: 19,
    flex: 1,
    flexShrink: 1,
  },
  scoreNumber: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    flexShrink: 0,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  metricItem: {
    flex: 1,
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    alignItems: 'center',
  },
  metricIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 11,
    color: colors.text.subtle,
    marginBottom: 2,
    textAlign: 'center',
  },
  metricValue: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  heatmapBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  heatmapIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  heatmapBannerTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: '#0D9488',
  },
  heatmapBannerSub: {
    fontSize: 11,
    color: colors.text.subtle,
    marginTop: 1,
  },
  tipBox: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    padding: spacing.md,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  tipTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginLeft: 6,
  },
  tipContent: {
    fontSize: typography.size.xs,
    color: colors.text.secondary,
    lineHeight: 19,
  },
  quickActionSection: {
    marginBottom: spacing.xl,
  },
  mainScanButton: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    minHeight: 54,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    elevation: 3,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  mainScanButtonText: {
    color: '#FFFFFF',
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  subActionButton: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  subActionText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.text.secondary,
  },
  inciQuickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 46,
    marginTop: spacing.sm,
    gap: 8,
  },
  inciQuickButtonText: {
    flex: 1,
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  weeklySection: {
    marginBottom: spacing.xl,
  },
  weeklyCard: {
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  weeklyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
    gap: 12,
  },
  weeklyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  weeklyCardTitle: {
    fontSize: 15,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    lineHeight: 20,
    flex: 1,
    flexShrink: 1,
  },
  weeklyCardBody: {
    fontSize: typography.size.sm,
    color: colors.text.subtle,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  weeklyLinkButton: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  weeklyLinkText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
});
