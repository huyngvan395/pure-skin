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
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { ProductImage } from '../components/common/ProductImage';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { ProductItem } from '../types';
import { useApp } from '../store/AppContext';
import { EditNotePopupModal } from './EditNotePopupModal';

interface ProductDetailModalProps {
  visible: boolean;
  product: ProductItem | null;
  onClose: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  visible,
  product,
  onClose,
}) => {
  const { shelfProducts, addProductToShelf, removeProductFromShelf, updateProductNote } = useApp();
  const [showEditNote, setShowEditNote] = useState(false);

  if (!product) return null;

  const shelfMatch = shelfProducts.find(
    p => p.id === product.id || p.name.toLowerCase() === product.name.toLowerCase()
  );
  const activeProduct = shelfMatch || product;
  const isOnShelf = Boolean(shelfMatch);

  const ewgScore = activeProduct.ewgScore || 1;
  const ewgBadge =
    ewgScore <= 2
      ? { label: `EWG ${ewgScore} · Rất an toàn`, bg: colors.softMint, fg: colors.teal }
      : ewgScore <= 5
      ? { label: `EWG ${ewgScore} · Trung bình`, bg: colors.status.warningBg, fg: colors.status.warningDark }
      : { label: `EWG ${ewgScore} · Cần lưu ý`, bg: colors.status.errorBg, fg: colors.status.errorDark };

  const handleToggleShelf = () => {
    if (isOnShelf && shelfMatch) {
      removeProductFromShelf(shelfMatch.id);
      onClose();
    } else {
      addProductToShelf({
        name: product.name,
        brand: product.brand,
        price: product.price,
        rating: product.rating || 4.8,
        category: product.category || 'skincare',
        iconName: product.iconName || 'water-outline',
        expiryDays: product.expiryDays || 180,
        ewgScore: product.ewgScore || 1,
        image: product.image,
        stepType: product.stepType,
        activeIngredients: product.activeIngredients,
        suitableFor: product.suitableFor,
        inciList: product.inciList,
        note: product.note,
      });
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Chi tiết sản phẩm"
          subtitle={activeProduct.brand}
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Product Hero Card (Figma 37:3587) */}
          <Card style={styles.heroCard}>
            <ProductImage
              imageUri={activeProduct.image}
              productName={activeProduct.name}
              brand={activeProduct.brand}
              category={activeProduct.category}
              width={132}
              height={132}
              borderRadius={20}
            />
            <View style={styles.statusRow}>
              <View style={[styles.statusChip, { backgroundColor: isOnShelf ? colors.softMint : colors.status.infoBg }]}>
                <Text style={[styles.statusChipText, { color: isOnShelf ? colors.teal : colors.status.info }]}>
                  {isOnShelf ? 'Đang dùng trên kệ' : 'Danh mục PureSkin'}
                </Text>
              </View>
              <View style={[styles.statusChip, { backgroundColor: ewgBadge.bg }]}>
                <Text style={[styles.statusChipText, { color: ewgBadge.fg }]}>{ewgBadge.label}</Text>
              </View>
            </View>
            <Text style={styles.productTitle}>{activeProduct.name}</Text>
            <Text style={styles.productPrice}>{activeProduct.price}</Text>
          </Card>

          {/* Specification Rows */}
          <Card style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Thương hiệu</Text>
              <Text style={styles.infoValue}>{activeProduct.brand}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Loại / Bước dùng</Text>
              <Text style={styles.infoValue}>
                {activeProduct.stepType ||
                  (activeProduct.category === 'sunscreen' ? 'Kem chống nắng' : 'Chăm sóc da')}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Phù hợp với</Text>
              <Text style={styles.infoValue}>{activeProduct.suitableFor || 'Mọi loại da'}</Text>
            </View>
            <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.infoLabel}>Hạn mở nắp (PAO)</Text>
              <Text
                style={[
                  styles.infoValue,
                  (activeProduct.expiryDays || 180) <= 30 && { color: colors.status.errorDark },
                ]}
              >
                Còn {activeProduct.expiryDays || 180} ngày
              </Text>
            </View>
          </Card>

          {/* Active Ingredients */}
          {activeProduct.activeIngredients && activeProduct.activeIngredients.length > 0 && (
            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Hoạt chất chính</Text>
              <View style={styles.chipsWrap}>
                {activeProduct.activeIngredients.map((act, idx) => (
                  <View key={`${act}_${idx}`} style={styles.activeChip}>
                    <Text style={styles.activeChipText}>{act}</Text>
                  </View>
                ))}
              </View>
            </Card>
          )}

          {/* Personal Note Card (Figma 37:3587 + 110:441 trigger) */}
          <Card style={styles.sectionCard}>
            <View style={styles.noteHeaderRow}>
              <Text style={styles.sectionTitle}>Ghi chú cá nhân</Text>
              {isOnShelf && (
                <TouchableOpacity
                  style={styles.editNoteBtn}
                  onPress={() => setShowEditNote(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="create-outline" size={14} color={colors.teal} />
                  <Text style={styles.editNoteBtnText}>Sửa ghi chú</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.noteBodyBox}>
              <Text style={styles.noteBodyText}>
                {activeProduct.note
                  ? activeProduct.note
                  : isOnShelf
                  ? 'Chưa có ghi chú cá nhân. Bấm "Sửa ghi chú" để lưu cảm nhận da hoặc thời điểm sử dụng.'
                  : 'Thêm sản phẩm vào kệ để lưu ghi chú cá nhân và theo dõi hạn mở nắp.'}
              </Text>
            </View>
          </Card>

          {/* Bottom CTA */}
          <Button
            title={isOnShelf ? 'Xóa sản phẩm khỏi kệ' : 'Thêm vào kệ mỹ phẩm của tôi'}
            variant={isOnShelf ? 'outline' : 'primary'}
            size="lg"
            onPress={handleToggleShelf}
          />
        </ScrollView>

        {/* Edit Note Popup (Figma 110:441) */}
        <EditNotePopupModal
          visible={showEditNote}
          productName={activeProduct.name}
          initialNote={activeProduct.note}
          onClose={() => setShowEditNote(false)}
          onSave={nextNote => {
            if (shelfMatch) {
              updateProductNote(shelfMatch.id, nextNote);
            }
          }}
        />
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
  heroCard: {
    alignItems: 'center',
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 10,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  statusChipText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  productTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    textAlign: 'center',
    lineHeight: 24,
  },
  productPrice: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  infoCard: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border.slate,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: 12,
  },
  infoLabel: {
    fontSize: 12.5,
    color: colors.text.subtle,
  },
  infoValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  sectionCard: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 10,
  },
  sectionTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  activeChip: {
    backgroundColor: colors.softMint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
  },
  activeChipText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    color: colors.teal,
  },
  noteHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  editNoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.softMint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
  },
  editNoteBtnText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  noteBodyBox: {
    backgroundColor: colors.canvas,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: 12,
  },
  noteBodyText: {
    fontSize: 13,
    color: colors.text.slate,
    lineHeight: 20,
  },
});
