import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { ShelfAiAnalysisResult } from '../types';
import { analyzeShelfWithAI } from '../services/aiService';
import { getOpenAiModel } from '../services/supabase';

interface AiAnalyzeShelfModalProps {
  visible: boolean;
  onClose: () => void;
}

export const AiAnalyzeShelfModal: React.FC<AiAnalyzeShelfModalProps> = ({
  visible,
  onClose,
}) => {
  const { shelfProducts, user } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ShelfAiAnalysisResult | null>(null);

  const runAnalysis = useCallback(async () => {
    if (shelfProducts.length === 0) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await analyzeShelfWithAI({
        products: shelfProducts,
        userProfile: user,
      });
      setResult(res);
    } catch (err: any) {
      setError(
        err?.message ||
          'Không thể hoàn tất phân tích kệ mỹ phẩm bằng AI. Vui lòng thử lại.'
      );
    } finally {
      setLoading(false);
    }
  }, [shelfProducts, user]);

  const autoRanRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      autoRanRef.current = false;
      return;
    }
    if (shelfProducts.length === 0 || result || loading || autoRanRef.current) return;
    autoRanRef.current = true;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void runAnalysis();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [visible, shelfProducts.length, result, loading, runAnalysis]);

  const badgeFor = (status: 'safe' | 'caution' | 'conflict') => {
    if (status === 'conflict') {
      return {
        label: 'Xung đột hoạt chất',
        bg: colors.status.errorBg,
        fg: colors.status.errorDark,
        icon: 'warning' as const,
      };
    }
    if (status === 'caution') {
      return {
        label: 'Cần lưu ý tần suất',
        bg: colors.status.warningBg,
        fg: colors.status.warningDark,
        icon: 'alert-circle' as const,
      };
    }
    return {
      label: 'An toàn · Tương thích',
      bg: colors.softMint,
      fg: colors.teal,
      icon: 'checkmark-circle' as const,
    };
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Phân tích AI toàn bộ kệ"
          subtitle={`${shelfProducts.length} sản phẩm · OpenAI ${getOpenAiModel()}`}
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {shelfProducts.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Ionicons name="cube-outline" size={36} color={colors.teal} />
              <Text style={styles.emptyTitle}>Kệ mỹ phẩm đang trống</Text>
              <Text style={styles.emptySub}>
                Hãy thêm ít nhất 1 sản phẩm bạn đang dùng vào kệ để AI rà soát xung đột hoạt chất và đề xuất thứ tự thoa an toàn.
              </Text>
              <Button title="Quay lại thêm sản phẩm" size="md" onPress={onClose} />
            </Card>
          ) : loading ? (
            <Card style={styles.loadingCard}>
              <ActivityIndicator size="large" color={colors.teal} />
              <Text style={styles.loadingTitle}>AI đang xem lại toàn bộ kệ mỹ phẩm...</Text>
              <Text style={styles.loadingSub}>
                Đang đối chiếu hoạt chất, độ trùng lặp công dụng và thứ tự thoa cho {shelfProducts.length} sản phẩm
              </Text>
            </Card>
          ) : error ? (
            <Card style={styles.errorCard}>
              <Ionicons name="cloud-offline" size={32} color={colors.status.error} />
              <Text style={styles.errorTitle}>Phân tích thất bại</Text>
              <Text style={styles.errorText}>{error}</Text>
              <Button title="Thử phân tích lại" size="md" onPress={runAnalysis} style={{ width: '100%' }} />
            </Card>
          ) : result ? (
            <>
              {/* Hero Summary (Figma 37:3699) */}
              <Card style={styles.heroCard}>
                <View style={styles.heroRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.heroBadge}>Phân tích hoàn tất</Text>
                    <Text style={styles.heroTitle}>AI đã xem lại toàn bộ kệ của bạn</Text>
                  </View>
                  <View style={styles.scoreRing}>
                    <Text style={styles.scoreNum}>{result.compatibilityScore}%</Text>
                    <Text style={styles.scoreLbl}>Tương thích</Text>
                  </View>
                </View>
                <Text style={styles.heroSummary}>{result.summary}</Text>
              </Card>

              {/* Conflict Alert Banner */}
              <View
                style={[
                  styles.conflictBanner,
                  result.conflictCount === 0 && {
                    backgroundColor: colors.softMint,
                    borderColor: colors.mintBorderStrong,
                  },
                ]}
              >
                <Ionicons
                  name={result.conflictCount > 0 ? 'warning' : 'shield-checkmark'}
                  size={20}
                  color={result.conflictCount > 0 ? colors.status.errorDark : colors.teal}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.conflictBannerTitle,
                      result.conflictCount === 0 && { color: colors.teal },
                    ]}
                  >
                    {result.conflictCount > 0
                      ? `Phát hiện ${result.conflictCount} xung đột tiềm ẩn`
                      : 'Không phát hiện xung đột nguy hiểm'}
                  </Text>
                  <Text style={styles.conflictBannerSub}>
                    {result.conflictCount > 0
                      ? 'Hãy tách riêng buổi Sáng / Tối theo thứ tự an toàn được AI đề xuất bên dưới.'
                      : 'Các sản phẩm trên kệ phối hợp hài hòa với nền da hiện tại của bạn.'}
                  </Text>
                </View>
              </View>

              {/* Duplicates */}
              {result.duplicates.length > 0 && (
                <Card style={styles.dupCard}>
                  <Text style={styles.dupTitle}>Sản phẩm có công dụng trùng lặp</Text>
                  {result.duplicates.map((d, i) => (
                    <Text key={i} style={styles.dupLine}>
                      • {d}
                    </Text>
                  ))}
                </Card>
              )}

              {/* Safe Layering Order */}
              {(result.safeOrderMorning.length > 0 || result.safeOrderNight.length > 0) && (
                <Card style={styles.orderCard}>
                  <Text style={styles.sectionTitle}>Thứ tự thoa an toàn đề xuất</Text>
                  {result.safeOrderMorning.length > 0 && (
                    <View style={styles.orderBlock}>
                      <Text style={styles.orderHeading}>Buổi sáng</Text>
                      {result.safeOrderMorning.map((s, i) => (
                        <Text key={`am_${i}`} style={styles.orderStep}>
                          {i + 1}. {s}
                        </Text>
                      ))}
                    </View>
                  )}
                  {result.safeOrderNight.length > 0 && (
                    <View style={styles.orderBlock}>
                      <Text style={[styles.orderHeading, { color: colors.status.purple }]}>
                        Buổi tối
                      </Text>
                      {result.safeOrderNight.map((s, i) => (
                        <Text key={`pm_${i}`} style={styles.orderStep}>
                          {i + 1}. {s}
                        </Text>
                      ))}
                    </View>
                  )}
                </Card>
              )}

              {/* Analyzed Product Verdicts */}
              <Text style={styles.sectionTitle}>
                Sản phẩm đã phân tích ({result.items.length})
              </Text>
              <View style={{ gap: 10 }}>
                {result.items.map((item, idx) => {
                  const b = badgeFor(item.status);
                  return (
                    <Card key={`${item.productName}_${idx}`} style={styles.itemCard}>
                      <View style={styles.itemHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName}>{item.productName}</Text>
                          <Text style={styles.itemBrand}>{item.brand}</Text>
                        </View>
                        <View style={[styles.itemPill, { backgroundColor: b.bg }]}>
                          <Ionicons name={b.icon} size={13} color={b.fg} />
                          <Text style={[styles.itemPillText, { color: b.fg }]}>{b.label}</Text>
                        </View>
                      </View>
                      <Text style={styles.itemVerdict}>{item.verdict}</Text>
                    </Card>
                  );
                })}
              </View>

              <Button
                title="Quét lại kệ mỹ phẩm"
                variant="outline"
                size="md"
                onPress={runAnalysis}
                style={{ marginTop: 6 }}
              />
            </>
          ) : null}
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  closeBtn: { padding: 6 },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 40,
    gap: 14,
  },
  emptyCard: {
    padding: 28,
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
  },
  emptyTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  emptySub: {
    fontSize: 13,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingCard: {
    padding: 32,
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
  },
  loadingTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    textAlign: 'center',
  },
  loadingSub: {
    fontSize: 12.5,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 19,
  },
  errorCard: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.status.errorSoft,
    borderWidth: 1,
    borderColor: colors.status.errorBorder,
  },
  errorTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.status.errorDark,
  },
  errorText: {
    fontSize: 12.5,
    color: colors.text.body,
    textAlign: 'center',
    lineHeight: 19,
  },
  heroCard: {
    padding: spacing.lg,
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
    gap: 10,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroBadge: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
    marginBottom: 2,
  },
  heroTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 24,
  },
  scoreRing: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colors.background.white,
    borderWidth: 3,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreNum: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  scoreLbl: {
    fontSize: 9.5,
    color: colors.text.subtle,
  },
  heroSummary: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  conflictBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: borderRadius.md,
    backgroundColor: colors.status.errorSoft,
    borderWidth: 1,
    borderColor: colors.status.errorBorder,
  },
  conflictBannerTitle: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.status.errorDark,
    marginBottom: 2,
  },
  conflictBannerSub: {
    fontSize: 12,
    color: colors.text.body,
    lineHeight: 18,
  },
  dupCard: {
    padding: 14,
    backgroundColor: colors.status.warningSoft,
    borderWidth: 1,
    borderColor: colors.status.warningBorder,
    gap: 6,
  },
  dupTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.status.warningDark,
  },
  dupLine: {
    fontSize: 12.5,
    color: colors.text.body,
    lineHeight: 18,
  },
  orderCard: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 10,
  },
  orderBlock: {
    backgroundColor: colors.canvas,
    borderRadius: borderRadius.md,
    padding: 12,
    gap: 4,
  },
  orderHeading: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
    marginBottom: 2,
  },
  orderStep: {
    fontSize: 12.5,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  itemCard: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 8,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemName: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  itemBrand: {
    fontSize: 11.5,
    color: colors.text.subtle,
    marginTop: 1,
  },
  itemPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  itemPillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  itemVerdict: {
    fontSize: 12.5,
    color: colors.text.slate,
    lineHeight: 19,
  },
});
