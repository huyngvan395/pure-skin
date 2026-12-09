import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { ProductImage } from '../components/common/ProductImage';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';
import { ProductItem } from '../types';
import { ProductDetailModal } from './ProductDetailModal';
import { EditNotePopupModal } from './EditNotePopupModal';
import { AiAnalyzeShelfModal } from './AiAnalyzeShelfModal';

interface ProductShelfModalProps {
  visible: boolean;
  onClose: () => void;
}

export const ProductShelfModal: React.FC<ProductShelfModalProps> = ({
  visible,
  onClose,
}) => {
  const { shelfProducts, addProductToShelf, removeProductFromShelf, updateProductNote } = useApp();
  const [activeCategory, setActiveCategory] = useState<'all' | 'skincare' | 'sunscreen'>('all');
  const [isAddingProduct, setIsAddingProduct] = useState<boolean>(false);
  const [showAiAnalyzeShelf, setShowAiAnalyzeShelf] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [noteEditProduct, setNoteEditProduct] = useState<ProductItem | null>(null);

  // New product inputs
  const [newTitle, setNewTitle] = useState<string>('');
  const [newBrand, setNewBrand] = useState<string>('');
  const [newPrice, setNewPrice] = useState<string>('350.000đ');
  const [newImageUri, setNewImageUri] = useState<string>('');

  const filteredProducts = shelfProducts.filter(p => {
    if (activeCategory === 'all') return true;
    return p.category === activeCategory;
  });

  const handlePickProductPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        setNewImageUri(res.assets[0].uri);
      }
    } catch {
      // Ignore
    }
  };

  const handleAdd = () => {
    if (!newTitle.trim()) return;
    addProductToShelf({
      name: newTitle.trim(),
      brand: newBrand.trim() || 'Dược mỹ phẩm',
      price: newPrice.trim() || '350.000đ',
      rating: 4.8,
      category: newTitle.toLowerCase().includes('chống nắng') ? 'sunscreen' : 'skincare',
      iconName: 'flask',
      expiryDays: 240,
      ewgScore: 1,
      image: newImageUri || undefined,
    });
    setNewTitle('');
    setNewBrand('');
    setNewImageUri('');
    setIsAddingProduct(false);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Kệ mỹ phẩm của tôi"
          subtitle={`${shelfProducts.length} sản phẩm thực tế đang sử dụng`}
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* AI Compatibility Banner -> Opens AiAnalyzeShelfModal (Figma 37:3699) */}
          <View style={styles.aiCompatibilityCard}>
            <View style={styles.aiBadgeRow}>
              <View style={styles.aiSparkle}>
                <Ionicons name="sparkles" size={16} color={colors.text.white} />
              </View>
              <Text style={styles.aiCompatibilityTitle}>AI Phân tích xung đột tủ mỹ phẩm</Text>
            </View>
            <Text style={styles.aiCompatibilityDesc}>
              Gửi toàn bộ {shelfProducts.length} sản phẩm trên kệ lên AI để phát hiện trùng lặp công dụng, xung đột hoạt chất và gợi ý thứ tự thoa an toàn Sáng / Tối.
            </Text>
            <TouchableOpacity
              style={styles.analyzeBtn}
              onPress={() => setShowAiAnalyzeShelf(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="shield-checkmark-outline" size={16} color={colors.teal} />
              <Text style={styles.analyzeBtnText}>Phân tích toàn bộ kệ bằng AI →</Text>
            </TouchableOpacity>
          </View>

          {/* Category Tabs (Figma 37:3379) */}
          <View style={styles.categoryRow}>
            <TouchableOpacity
              style={[styles.catPill, { flex: 1, alignItems: 'center' }, activeCategory === 'all' && styles.catPillActive]}
              onPress={() => setActiveCategory('all')}
            >
              <Text
                style={[styles.catText, activeCategory === 'all' && styles.catTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                Tất cả ({shelfProducts.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.catPill, { flex: 1, alignItems: 'center' }, activeCategory === 'skincare' && styles.catPillActive]}
              onPress={() => setActiveCategory('skincare')}
            >
              <Text
                style={[styles.catText, activeCategory === 'skincare' && styles.catTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                Chăm sóc da
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.catPill, { flex: 1, alignItems: 'center' }, activeCategory === 'sunscreen' && styles.catPillActive]}
              onPress={() => setActiveCategory('sunscreen')}
            >
              <Text
                style={[styles.catText, activeCategory === 'sunscreen' && styles.catTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                Chống nắng
              </Text>
            </TouchableOpacity>
          </View>

          {/* Product Cards Grid with Real Product Images (Figma 37:3379) */}
          <View style={styles.gridContainer}>
            {filteredProducts.map(prod => (
              <TouchableOpacity
                key={prod.id}
                style={styles.productCard}
                onPress={() => setSelectedProduct(prod)}
                activeOpacity={0.85}
              >
                {/* Real Product Image Wrapper */}
                <View style={styles.productImageHeader}>
                  <ProductImage
                    imageUri={prod.image}
                    productName={prod.name}
                    brand={prod.brand}
                    category={prod.category}
                    width={110}
                    height={92}
                    borderRadius={12}
                    style={styles.centeredProductImg}
                  />
                  <View style={styles.ewgCornerBadge}>
                    <Text style={styles.ewgCornerText}>EWG {prod.ewgScore || 1}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => removeProductFromShelf(prod.id)}
                    style={styles.deleteMini}
                  >
                    <Ionicons name="trash-outline" size={15} color={colors.status.error} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.prodBrand} numberOfLines={1}>
                  {prod.brand}
                </Text>
                <Text style={styles.prodName} numberOfLines={2}>
                  {prod.name}
                </Text>

                {prod.activeIngredients && prod.activeIngredients.length > 0 && (
                  <Text style={styles.prodActives} numberOfLines={1}>
                    {prod.activeIngredients.join(' · ')}
                  </Text>
                )}

                <View style={styles.prodMetaRow}>
                  <Text style={styles.prodPrice}>{prod.price}</Text>
                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={12} color={colors.status.warning} />
                    <Text style={styles.ratingText}>{prod.rating}</Text>
                  </View>
                </View>

                <View style={styles.expiryTag}>
                  <Ionicons name="time-outline" size={12} color={colors.text.subtle} />
                  <Text style={styles.expiryText} numberOfLines={1}>
                    HSD: còn {prod.expiryDays} ngày
                  </Text>
                </View>

                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    marginTop: 6,
                    paddingVertical: 4,
                    paddingHorizontal: 8,
                    borderRadius: borderRadius.md,
                    backgroundColor: colors.softMint,
                  }}
                  onPress={() => setNoteEditProduct(prod)}
                >
                  <Ionicons name="create-outline" size={12} color={colors.teal} />
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '600',
                      color: colors.teal,
                      flex: 1,
                    }}
                    numberOfLines={1}
                  >
                    {prod.note ? prod.note : 'Thêm ghi chú'}
                  </Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>

          {/* Add Product Form or Button */}
          {isAddingProduct ? (
            <View style={styles.addCardForm}>
              <Text style={styles.addFormHeading}>Thêm sản phẩm thực tế vào kệ</Text>

              <TouchableOpacity
                style={styles.pickPhotoBtn}
                onPress={handlePickProductPhoto}
                activeOpacity={0.8}
              >
                <Ionicons name="camera-outline" size={18} color="#0D9488" />
                <Text style={styles.pickPhotoText}>
                  {newImageUri ? 'Đã chọn ảnh sản phẩm ✓' : 'Chọn ảnh sản phẩm từ thư viện (Tùy chọn)'}
                </Text>
              </TouchableOpacity>

              <TextInput
                style={styles.formInput}
                placeholder="Tên sản phẩm (VD: La Roche-Posay Cicaplast B5+)"
                placeholderTextColor={colors.text.light}
                value={newTitle}
                onChangeText={setNewTitle}
              />
              <TextInput
                style={styles.formInput}
                placeholder="Thương hiệu (VD: La Roche-Posay)"
                placeholderTextColor={colors.text.light}
                value={newBrand}
                onChangeText={setNewBrand}
              />
              <TextInput
                style={styles.formInput}
                placeholder="Giá tiền (VD: 365.000đ)"
                placeholderTextColor={colors.text.light}
                value={newPrice}
                onChangeText={setNewPrice}
              />
              <View style={styles.formBtnRow}>
                <TouchableOpacity
                  onPress={() => setIsAddingProduct(false)}
                  style={styles.cancelBtn}
                >
                  <Text style={styles.cancelText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleAdd} style={styles.confirmAddBtn}>
                  <Text style={styles.confirmAddText}>Thêm vào kệ</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.addShelfBtn}
              onPress={() => setIsAddingProduct(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
              <Text style={styles.addShelfText}>+ Thêm sản phẩm mới vào kệ</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* Product Detail Modal (Figma 37:3587) */}
        <ProductDetailModal
          visible={Boolean(selectedProduct)}
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />

        {/* Quick Edit Note Popup (Figma 110:441) */}
        <EditNotePopupModal
          visible={Boolean(noteEditProduct)}
          productName={noteEditProduct?.name || ''}
          initialNote={noteEditProduct?.note}
          onClose={() => setNoteEditProduct(null)}
          onSave={note => {
            if (noteEditProduct) {
              updateProductNote(noteEditProduct.id, note);
            }
          }}
        />

        {/* AI Analyze Entire Shelf Modal (Figma 37:3699) */}
        <AiAnalyzeShelfModal
          visible={showAiAnalyzeShelf}
          onClose={() => setShowAiAnalyzeShelf(false)}
        />
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  closeBtn: {
    padding: 6,
  },
  scrollContent: {
    padding: spacing.screenPadding,
    paddingBottom: 40,
  },
  aiCompatibilityCard: {
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  aiBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  aiSparkle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  aiCompatibilityTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  aiCompatibilityDesc: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: '#134E4A',
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.background.white,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    ...shadows.sm,
  },
  analyzeBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  categoryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.subtle,
  },
  catPillActive: {
    backgroundColor: colors.primary,
  },
  catText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  catTextActive: {
    color: colors.background.white,
    fontFamily: typography.fontFamily.bold,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
    marginBottom: spacing.xl,
  },
  productCard: {
    width: '48%',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  productImageHeader: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    paddingVertical: 8,
    marginBottom: spacing.xs,
  },
  centeredProductImg: {
    alignSelf: 'center',
  },
  ewgCornerBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  ewgCornerText: {
    fontSize: 9,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  deleteMini: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prodBrand: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  prodName: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    minHeight: 34,
    lineHeight: 16,
  },
  prodActives: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
    marginBottom: 4,
  },
  prodMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 6,
  },
  prodPrice: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  expiryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    overflow: 'hidden',
  },
  expiryText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  addShelfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: 14,
    gap: spacing.xs,
    backgroundColor: '#F0FDF9',
  },
  addShelfText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.primary,
  },
  addCardForm: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  addFormHeading: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  pickPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E6FDF8',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: spacing.sm,
  },
  pickPhotoText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  formInput: {
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: typography.size.sm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  formBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: 4,
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  cancelText: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
  },
  confirmAddBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: borderRadius.md,
  },
  confirmAddText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.background.white,
  },
});
