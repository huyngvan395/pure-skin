import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';

export const JOURNAL_TAG_OPTIONS: { id: string; icon: string; desc: string }[] = [
  { id: 'Căng thẳng', icon: 'pulse-outline', desc: 'Áp lực công việc / học tập' },
  { id: 'Thiếu ngủ', icon: 'moon-outline', desc: 'Ngủ dưới 6 tiếng' },
  { id: 'Sản phẩm mới', icon: 'flask-outline', desc: 'Vừa thêm hoạt chất mới' },
  { id: 'Tiếp xúc nắng', icon: 'sunny-outline', desc: 'Hoạt động ngoài trời nhiều' },
  { id: 'Đèn đỏ', icon: 'heart-outline', desc: 'Thay đổi nội tiết tố' },
  { id: 'Đồ cay nóng', icon: 'flame-outline', desc: 'Đồ dầu mỡ / đường / cay' },
  { id: 'Đeo khẩu trang', icon: 'shield-outline', desc: 'Đeo khẩu trang nhiều giờ' },
  { id: 'Uống đủ nước', icon: 'water-outline', desc: 'Uống từ 2L nước trở lên' },
];

interface TagJournalModalProps {
  visible: boolean;
  mode?: 'assign' | 'filter';
  initialSelectedTags?: string[];
  onClose: () => void;
  onConfirmTags: (tags: string[]) => void;
}

export const TagJournalModal: React.FC<TagJournalModalProps> = ({
  visible,
  mode = 'assign',
  initialSelectedTags = [],
  onClose,
  onConfirmTags,
}) => {
  const [selected, setSelected] = useState<string[]>(initialSelectedTags);
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setSelected(initialSelectedTags || []);
    }
  }

  const toggleTag = (tag: string) => {
    setSelected(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title={mode === 'filter' ? 'Lọc nhật ký theo thẻ' : 'Gắn thẻ nhật ký'}
          subtitle={
            mode === 'filter'
              ? 'Chọn yếu tố để tìm nhanh các ngày bị ảnh hưởng'
              : new Date().toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })
          }
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.heading}>
            {mode === 'filter'
              ? 'Chọn thẻ yếu tố cần lọc'
              : 'Thêm tình trạng hằng ngày'}
          </Text>
          <Text style={styles.subheading}>
            {mode === 'filter'
              ? 'Hiển thị các bản ghi nhật ký có chứa ít nhất một yếu tố bạn chọn'
              : 'Chọn các yếu tố đã ảnh hưởng đến làn da của bạn hôm nay'}
          </Text>

          {/* 2-Column Factor Grid (Figma 37:1673) */}
          <View style={styles.grid}>
            {JOURNAL_TAG_OPTIONS.map(tag => {
              const active = selected.includes(tag.id);
              return (
                <TouchableOpacity
                  key={tag.id}
                  style={[styles.tagCard, active && styles.tagCardActive]}
                  onPress={() => toggleTag(tag.id)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.iconCircle, active && styles.iconCircleActive]}>
                    <Ionicons
                      name={tag.icon as any}
                      size={22}
                      color={active ? colors.teal : colors.text.subtle}
                    />
                  </View>
                  <Text style={[styles.tagLabel, active && styles.tagLabelActive]}>
                    {tag.id}
                  </Text>
                  <Text style={styles.tagDesc}>{tag.desc}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.actionRow}>
            {selected.length > 0 && (
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={() => setSelected([])}
              >
                <Text style={styles.clearBtnText}>Bỏ chọn ({selected.length})</Text>
              </TouchableOpacity>
            )}
            <View style={{ flex: 1 }}>
              <Button
                title={
                  mode === 'filter'
                    ? selected.length > 0
                      ? `Áp dụng bộ lọc (${selected.length})`
                      : 'Hiển thị tất cả nhật ký'
                    : `Lưu thẻ (${selected.length})`
                }
                size="lg"
                onPress={() => {
                  onConfirmTags(selected);
                  onClose();
                }}
              />
            </View>
          </View>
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
  },
  heading: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  subheading: {
    fontSize: typography.size.sm,
    color: colors.text.subtle,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginBottom: spacing.xl,
  },
  tagCard: {
    width: '48%',
    backgroundColor: colors.canvas,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    borderColor: colors.border.slate,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  tagCardActive: {
    backgroundColor: colors.mintTint,
    borderColor: colors.primary,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.background.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleActive: {
    backgroundColor: colors.softMint,
  },
  tagLabel: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    textAlign: 'center',
  },
  tagLabelActive: {
    color: colors.teal,
  },
  tagDesc: {
    fontSize: 11,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 15,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.medium,
  },
  clearBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.secondary,
  },
});
