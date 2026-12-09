import React, { useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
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
import { resolveImageSource } from '../utils/imageSource';

interface ComparePhotosModalProps {
  visible: boolean;
  onClose: () => void;
  onStartScan?: () => void;
}

interface PhotoMilestone {
  id: string;
  label: string;
  sourceLabel: string;
  imageSource: any;
  overallScore?: number;
  hydration?: number;
  pores?: number;
  redness?: number;
  pigmentation?: number;
}

const { width: SCREEN_W } = Dimensions.get('window');
const STAGE_W = Math.min(SCREEN_W - 48, 360);

export const ComparePhotosModal: React.FC<ComparePhotosModalProps> = ({
  visible,
  onClose,
  onStartScan,
}) => {
  const { scanHistory, journalEntries } = useApp();
  const [viewMode, setViewMode] = useState<'slider' | 'sideBySide'>('slider');
  const [splitPercent, setSplitPercent] = useState<number>(50);
  const [stageWidth, setStageWidth] = useState<number>(STAGE_W - 28);
  const stageWidthRef = useRef<number>(STAGE_W - 28);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: evt => {
          const x = evt.nativeEvent.locationX;
          const pct = Math.max(8, Math.min(92, Math.round((x / Math.max(1, stageWidthRef.current)) * 100)));
          setSplitPercent(pct);
        },
        onPanResponderMove: evt => {
          const x = evt.nativeEvent.locationX;
          const pct = Math.max(8, Math.min(92, Math.round((x / Math.max(1, stageWidthRef.current)) * 100)));
          setSplitPercent(pct);
        },
      }),
    []
  );

  const milestones = useMemo<PhotoMilestone[]>(() => {
    const items: PhotoMilestone[] = [];
    for (const s of scanHistory) {
      const src = resolveImageSource(s.imageUri);
      if (src) {
        items.push({
          id: `scan_${s.id}`,
          label: `${s.date} · ${s.time}`,
          sourceLabel: `Quét da (${s.overallScore}/100)`,
          imageSource: src,
          overallScore: s.overallScore,
          hydration: s.metrics.hydration.score,
          pores: s.metrics.pores.score,
          redness: s.metrics.redness.score,
          pigmentation: s.metrics.pigmentation.score,
        });
      }
    }
    for (const j of journalEntries) {
      const src = resolveImageSource(j.photoUri);
      if (src) {
        items.push({
          id: `journal_${j.id}`,
          label: j.date,
          sourceLabel: `Nhật ký (${j.skinCondition})`,
          imageSource: src,
        });
      }
    }
    return items;
  }, [scanHistory, journalEntries]);

  const [beforeIdx, setBeforeIdx] = useState<number>(1);
  const [afterIdx, setAfterIdx] = useState<number>(0);

  const safeAfter = milestones[Math.min(afterIdx, Math.max(0, milestones.length - 1))];
  const safeBefore =
    milestones[
      Math.min(
        beforeIdx === afterIdx && milestones.length > 1 ? (afterIdx === 0 ? 1 : 0) : beforeIdx,
        Math.max(0, milestones.length - 1)
      )
    ];

  const scoreDelta =
    typeof safeAfter?.overallScore === 'number' && typeof safeBefore?.overallScore === 'number'
      ? safeAfter.overallScore - safeBefore.overallScore
      : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="So sánh ảnh Trước / Sau"
          subtitle="Đối chiếu tiến trình thay đổi làn da"
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {milestones.length < 2 ? (
            <Card style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="images-outline" size={34} color={colors.teal} />
              </View>
              <Text style={styles.emptyTitle}>Cần tối thiểu 2 mốc ảnh để so sánh</Text>
              <Text style={styles.emptyDesc}>
                Hiện bạn có {milestones.length} ảnh da đã lưu. Hãy thực hiện thêm lần quét khuôn mặt mới hoặc đính kèm ảnh trong Nhật ký để so sánh trực quan Trước / Sau.
              </Text>
              {onStartScan && (
                <Button
                  title="Quét khuôn mặt tạo mốc mới"
                  size="lg"
                  onPress={() => {
                    onClose();
                    onStartScan();
                  }}
                  style={{ width: '100%' }}
                />
              )}
            </Card>
          ) : (
            <>
              {/* Mode Switcher (Figma 394:1693) */}
              <View style={styles.modeToggle}>
                <TouchableOpacity
                  style={[styles.modeBtn, viewMode === 'slider' && styles.modeBtnActive]}
                  onPress={() => setViewMode('slider')}
                >
                  <Ionicons
                    name="swap-horizontal-outline"
                    size={16}
                    color={viewMode === 'slider' ? colors.text.slateDark : colors.text.subtle}
                  />
                  <Text
                    style={[styles.modeBtnText, viewMode === 'slider' && styles.modeBtnTextActive]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    Thanh kéo
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeBtn, viewMode === 'sideBySide' && styles.modeBtnActive]}
                  onPress={() => setViewMode('sideBySide')}
                >
                  <Ionicons
                    name="grid-outline"
                    size={15}
                    color={viewMode === 'sideBySide' ? colors.text.slateDark : colors.text.subtle}
                  />
                  <Text
                    style={[
                      styles.modeBtnText,
                      viewMode === 'sideBySide' && styles.modeBtnTextActive,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    Song song
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Milestone Selectors */}
              <View style={styles.selectorBlock}>
                <Text style={styles.selectorLabel}>Chọn mốc Trước:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {milestones.map((m, i) => (
                    <TouchableOpacity
                      key={`b_${m.id}`}
                      style={[styles.milestoneChip, safeBefore?.id === m.id && styles.milestoneChipActive]}
                      onPress={() => setBeforeIdx(i)}
                    >
                      <Text
                        style={[
                          styles.milestoneChipText,
                          safeBefore?.id === m.id && styles.milestoneChipTextActive,
                        ]}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={[styles.selectorLabel, { marginTop: 8 }]}>Chọn mốc Sau:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {milestones.map((m, i) => (
                    <TouchableOpacity
                      key={`a_${m.id}`}
                      style={[styles.milestoneChip, safeAfter?.id === m.id && styles.milestoneChipActive]}
                      onPress={() => setAfterIdx(i)}
                    >
                      <Text
                        style={[
                          styles.milestoneChipText,
                          safeAfter?.id === m.id && styles.milestoneChipTextActive,
                        ]}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Visual Comparison Stage with Direct Draggable Circular Handle */}
              {viewMode === 'slider' && safeBefore && safeAfter ? (
                <Card style={styles.sliderCard}>
                  <View
                    style={styles.sliderStage}
                    onLayout={e => {
                      const w = e.nativeEvent.layout.width;
                      if (w > 0) {
                        stageWidthRef.current = w;
                        setStageWidth(w);
                      }
                    }}
                    {...panResponder.panHandlers}
                  >
                    <Image
                      source={safeAfter.imageSource}
                      style={styles.sliderImgFull}
                      resizeMode="cover"
                    />
                    <View
                      style={[
                        styles.sliderClipOverlay,
                        { width: `${splitPercent}%` },
                      ]}
                    >
                      <Image
                        source={safeBefore.imageSource}
                        style={{ width: stageWidth, height: 320 }}
                        resizeMode="cover"
                      />
                    </View>

                    {/* Vertical Divider + Centered Draggable Circular Knob */}
                    <View
                      style={[styles.sliderDivider, { left: `${splitPercent}%` }]}
                      pointerEvents="none"
                    />
                    <View
                      style={[
                        styles.sliderKnob,
                        { left: `${splitPercent}%`, marginLeft: -18 },
                      ]}
                      pointerEvents="none"
                    >
                      <Ionicons name="code-outline" size={18} color={colors.teal} />
                    </View>

                    {/* Compact Non-Overlapping Corner Badges */}
                    <View style={styles.topLeftBadge} pointerEvents="none">
                      <Text style={styles.tagPillText}>Trước</Text>
                    </View>
                    <View style={styles.topRightBadge} pointerEvents="none">
                      <Text style={styles.tagPillText}>Sau</Text>
                    </View>
                  </View>

                  {/* Full Date Captions Cleanly Below Image (Zero Overlap) */}
                  <View style={styles.dateCaptionRow}>
                    <Text style={styles.dateCaptionLeft} numberOfLines={1}>
                      Trước: {safeBefore.label}
                    </Text>
                    <Text style={styles.dateCaptionRight} numberOfLines={1}>
                      Sau: {safeAfter.label}
                    </Text>
                  </View>

                  {/* Interactive Split Presets */}
                  <View style={styles.sliderStepsRow}>
                    {[15, 35, 50, 65, 85].map(pct => (
                      <TouchableOpacity
                        key={pct}
                        style={[
                          styles.splitStepBtn,
                          splitPercent === pct && styles.splitStepBtnActive,
                        ]}
                        onPress={() => setSplitPercent(pct)}
                      >
                        <Text
                          style={[
                            styles.splitStepText,
                            splitPercent === pct && styles.splitStepTextActive,
                          ]}
                        >
                          {pct}%
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </Card>
              ) : (
                <View style={styles.sideBySideRow}>
                  {safeBefore && (
                    <Card style={styles.sideCard}>
                      <Image
                        source={safeBefore.imageSource}
                        style={styles.sideImg}
                        resizeMode="cover"
                      />
                      <Text style={styles.sideTag}>Trước</Text>
                      <Text style={styles.sideDate}>{safeBefore.label}</Text>
                      <Text style={styles.sideSub}>{safeBefore.sourceLabel}</Text>
                    </Card>
                  )}
                  {safeAfter && (
                    <Card style={styles.sideCard}>
                      <Image
                        source={safeAfter.imageSource}
                        style={styles.sideImg}
                        resizeMode="cover"
                      />
                      <Text style={[styles.sideTag, { color: colors.teal }]}>Sau</Text>
                      <Text style={styles.sideDate}>{safeAfter.label}</Text>
                      <Text style={styles.sideSub}>{safeAfter.sourceLabel}</Text>
                    </Card>
                  )}
                </View>
              )}

              {/* Highlighted Improvements Card (Figma 394:1693) */}
              {scoreDelta !== null && (
                <Card style={styles.deltaCard}>
                  <View style={styles.deltaHeader}>
                    <Text style={styles.deltaTitle}>Đối chiếu chỉ số giữa 2 mốc</Text>
                    <View
                      style={[
                        styles.deltaPill,
                        {
                          backgroundColor:
                            scoreDelta >= 0 ? colors.softMint : colors.status.errorBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.deltaPillText,
                          {
                            color:
                              scoreDelta >= 0 ? colors.teal : colors.status.errorDark,
                          },
                        ]}
                      >
                        {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} điểm tổng
                      </Text>
                    </View>
                  </View>

                  <View style={styles.deltaGrid}>
                    {[
                      { name: 'Độ ẩm', a: safeAfter.hydration, b: safeBefore.hydration },
                      { name: 'Lỗ chân lông', a: safeAfter.pores, b: safeBefore.pores },
                      { name: 'Độ dịu da', a: safeAfter.redness, b: safeBefore.redness },
                      { name: 'Sắc tố', a: safeAfter.pigmentation, b: safeBefore.pigmentation },
                    ].map(row => {
                      if (typeof row.a !== 'number' || typeof row.b !== 'number') return null;
                      const diff = row.a - row.b;
                      return (
                        <View key={row.name} style={styles.deltaItem}>
                          <Text style={styles.deltaItemName}>{row.name}</Text>
                          <Text style={styles.deltaItemNums}>
                            {row.b}% → {row.a}%
                          </Text>
                          <Text
                            style={[
                              styles.deltaItemDiff,
                              {
                                color:
                                  diff >= 0 ? colors.teal : colors.status.errorDark,
                              },
                            ]}
                          >
                            {diff >= 0 ? `+${diff}%` : `${diff}%`}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </Card>
              )}
            </>
          )}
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
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.full,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: borderRadius.full,
  },
  modeBtnActive: {
    backgroundColor: colors.primary,
  },
  modeBtnText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.subtle,
  },
  modeBtnTextActive: {
    color: colors.text.slateDark,
    fontWeight: typography.weight.bold,
  },
  selectorBlock: {
    gap: 4,
  },
  selectorLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.subtle,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 4,
  },
  milestoneChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.subtle,
    borderWidth: 1,
    borderColor: colors.border.slate,
  },
  milestoneChipActive: {
    backgroundColor: colors.softMint,
    borderColor: colors.primary,
  },
  milestoneChipText: {
    fontSize: 11.5,
    color: colors.text.secondary,
  },
  milestoneChipTextActive: {
    color: colors.teal,
    fontWeight: typography.weight.bold,
  },
  sliderCard: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 12,
  },
  sliderStage: {
    width: '100%',
    height: 320,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.background.darkSurface,
  },
  sliderImgFull: {
    width: '100%',
    height: '100%',
  },
  sliderClipOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  sliderDivider: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2.5,
    backgroundColor: '#FFFFFF',
  },
  sliderKnob: {
    position: 'absolute',
    top: '50%',
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 4,
    elevation: 4,
  },
  topLeftBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  topRightBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: colors.teal,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dateCaptionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateCaptionLeft: {
    flex: 1,
    fontSize: 11.5,
    color: colors.text.subtle,
  },
  dateCaptionRight: {
    flex: 1,
    fontSize: 11.5,
    color: colors.teal,
    textAlign: 'right',
    fontFamily: typography.fontFamily.semibold,
  },
  tagPill: {
    position: 'absolute',
    bottom: 10,
    backgroundColor: 'rgba(15,23,42,0.78)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  tagPillText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.white,
  },
  sliderStepsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  splitStepBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
  },
  splitStepBtnActive: {
    backgroundColor: colors.softMint,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  splitStepText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.subtle,
  },
  splitStepTextActive: {
    color: colors.teal,
    fontWeight: typography.weight.bold,
  },
  sideBySideRow: {
    flexDirection: 'row',
    gap: 12,
  },
  sideCard: {
    flex: 1,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border.slate,
    alignItems: 'center',
    gap: 4,
  },
  sideImg: {
    width: '100%',
    height: 190,
    borderRadius: borderRadius.md,
    marginBottom: 4,
  },
  sideTag: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  sideDate: {
    fontSize: 11,
    color: colors.text.subtle,
  },
  sideSub: {
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
    color: colors.teal,
  },
  deltaCard: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 12,
  },
  deltaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  deltaTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  deltaPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  deltaPillText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  deltaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  deltaItem: {
    width: '48%',
    backgroundColor: colors.canvas,
    borderRadius: borderRadius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: 2,
  },
  deltaItemName: {
    fontSize: 11.5,
    color: colors.text.subtle,
  },
  deltaItemNums: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  deltaItemDiff: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
});
