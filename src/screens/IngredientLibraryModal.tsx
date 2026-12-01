import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Image,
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
import { Ingredient, ProductIngredientScanResult, ProductItem } from '../types';
import { analyzeProductIngredientsWithAI } from '../services/aiService';
import { SHELF_PRODUCTS } from '../constants/mockData';

interface IngredientLibraryModalProps {
  visible: boolean;
  onClose: () => void;
  initialTab?: 'scanner' | 'dictionary';
}

export const IngredientLibraryModal: React.FC<IngredientLibraryModalProps> = ({
  visible,
  onClose,
  initialTab = 'scanner',
}) => {
  const { ingredients, user, addProductToShelf } = useApp();
  const [activeTab, setActiveTab] = useState<'scanner' | 'dictionary'>(initialTab);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIngredient, setSelectedIngredient] = useState<Ingredient | null>(null);

  // AI Product Ingredient Scanner State
  const [scanProdName, setScanProdName] = useState<string>(SHELF_PRODUCTS[0].name);
  const [scanBrand, setScanBrand] = useState<string>(SHELF_PRODUCTS[0].brand);
  const [rawInciInput, setRawInciInput] = useState<string>(SHELF_PRODUCTS[0].inciList || '');
  const [capturedLabelImage, setCapturedLabelImage] = useState<string | null>(null);
  const [isAnalyzingInci, setIsAnalyzingInci] = useState<boolean>(false);
  const [inciResult, setInciResult] = useState<ProductIngredientScanResult | null>(null);
  const [savedToShelfToast, setSavedToShelfToast] = useState<boolean>(false);

  useEffect(() => {
    if (visible) {
      setActiveTab(initialTab);
    }
  }, [visible, initialTab]);

  // Run initial product scan on first load so the user immediately sees a complete example
  useEffect(() => {
    if (visible && !inciResult) {
      handleAnalyzeInci(
        SHELF_PRODUCTS[0].name,
        SHELF_PRODUCTS[0].brand,
        SHELF_PRODUCTS[0].inciList || ''
      );
    }
  }, [visible]);

  const handleAnalyzeInci = async (
    customName?: string,
    customBrand?: string,
    customInci?: string,
    base64Img?: string,
    imgUri?: string
  ) => {
    setIsAnalyzingInci(true);
    setSavedToShelfToast(false);
    try {
      const result = await analyzeProductIngredientsWithAI({
        productName: customName ?? scanProdName,
        brand: customBrand ?? scanBrand,
        rawInciText: customInci ?? rawInciInput,
        base64Image: base64Img,
        imageUri: imgUri,
        userProfile: user,
      });
      setInciResult(result);
    } finally {
      setIsAnalyzingInci(false);
    }
  };

  const handleSelectSampleProduct = (prod: ProductItem) => {
    setScanProdName(prod.name);
    setScanBrand(prod.brand);
    setRawInciInput(prod.inciList || '');
    setCapturedLabelImage(prod.image || null);
    handleAnalyzeInci(prod.name, prod.brand, prod.inciList || '', undefined, prod.image);
  };

  const handleCameraScanLabel = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
        base64: true,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        setCapturedLabelImage(asset.uri);
        const labelTitle = scanProdName.trim() || 'Sản phẩm quét từ Camera';
        await handleAnalyzeInci(
          labelTitle,
          scanBrand || 'Quét nhãn thực tế',
          rawInciInput,
          asset.base64 || undefined,
          asset.uri
        );
      }
    } catch {
      // Fallback
    }
  };

  const handleGalleryScanLabel = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.85,
        base64: true,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        setCapturedLabelImage(asset.uri);
        const labelTitle = scanProdName.trim() || 'Sản phẩm tải từ Thư viện';
        await handleAnalyzeInci(
          labelTitle,
          scanBrand || 'Quét nhãn INCI',
          rawInciInput,
          asset.base64 || undefined,
          asset.uri
        );
      }
    } catch {
      // Fallback
    }
  };

  const handleSaveScannedProductToShelf = () => {
    if (!inciResult) return;
    addProductToShelf({
      name: inciResult.productName,
      brand: inciResult.brand,
      price: '350.000đ',
      rating: 4.8,
      category: 'skincare',
      iconName: 'flask',
      expiryDays: 240,
      ewgScore: inciResult.overallSafety === 'safe' ? 1 : inciResult.overallSafety === 'caution' ? 3 : 6,
      image: capturedLabelImage || undefined,
      activeIngredients: inciResult.beneficialActives.slice(0, 3),
      inciList: inciResult.rawInci,
    });
    setSavedToShelfToast(true);
  };

  const filteredIngredients = ingredients.filter(
    ing =>
      ing.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ing.vietnameseName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ing.benefits.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getEwgBadge = (rating?: string) => {
    switch (rating) {
      case 'safe':
        return { label: 'An toàn (EWG 1-2)', bg: '#E6FDF8', text: '#0D9488' };
      case 'caution':
      case 'moderate':
        return { label: 'Thận trọng (EWG 3-6)', bg: '#FEF3C7', text: '#D97706' };
      case 'warning':
      case 'danger':
      case 'high':
        return { label: 'Cảnh báo (EWG 7-10)', bg: '#FEE2E2', text: '#DC2626' };
      default:
        return { label: 'Tiêu chuẩn (EWG 1-3)', bg: '#E6FDF8', text: '#0D9488' };
    }
  };

  const renderDetail = (ing: Ingredient) => {
    const badge = getEwgBadge(ing.ewgRating);
    return (
      <ScrollView contentContainerStyle={styles.detailScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.detailHero}>
          <View style={[styles.ewgPill, { backgroundColor: badge.bg }]}>
            <Text style={[styles.ewgText, { color: badge.text }]}>{badge.label}</Text>
          </View>
          <Text style={styles.detailTitle}>{ing.name}</Text>
          <Text style={styles.detailSub}>
            {ing.vietnameseName} · pH {ing.phRange}
          </Text>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="sparkles" size={18} color={colors.primary} />
            <Text style={styles.cardHeaderTitle}>Công dụng chính</Text>
          </View>
          <Text style={styles.cardBodyText}>{ing.benefits}</Text>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="flask-outline" size={18} color={colors.primary} />
            <Text style={styles.cardHeaderTitle}>Cơ chế hoạt động sinh học</Text>
          </View>
          <Text style={styles.cardBodyText}>{ing.description}</Text>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="time-outline" size={18} color={colors.primary} />
            <Text style={styles.cardHeaderTitle}>Hướng dẫn sử dụng & Tần suất</Text>
          </View>
          <Text style={styles.cardBodyText}>{ing.howToUse}</Text>
        </View>

        {ing.synergy.length > 0 && (
          <View style={[styles.infoCard, { backgroundColor: '#F0FDF9', borderColor: '#CCFBF1' }]}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="link-outline" size={18} color="#0D9488" />
              <Text style={[styles.cardHeaderTitle, { color: '#0D9488' }]}>
                Cặp đôi hoàn hảo (Nên kết hợp)
              </Text>
            </View>
            <View style={styles.tagFlexRow}>
              {ing.synergy.map((syn, idx) => (
                <View key={idx} style={styles.synergyTag}>
                  <Text style={styles.synergyTagText}>+ {syn}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {ing.conflicts.length > 0 && (
          <View style={[styles.infoCard, { backgroundColor: '#FEF2F2', borderColor: '#FEE2E2' }]}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="alert-circle-outline" size={18} color="#EF4444" />
              <Text style={[styles.cardHeaderTitle, { color: '#EF4444' }]}>
                Lưu ý xung đột (Tránh dùng chung)
              </Text>
            </View>
            <View style={styles.tagFlexRow}>
              {ing.conflicts.map((conf, idx) => (
                <View key={idx} style={styles.conflictTag}>
                  <Text style={styles.conflictTagText}>✕ {conf}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <TouchableOpacity
          style={styles.backToListBtn}
          onPress={() => setSelectedIngredient(null)}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={18} color={colors.text.secondary} />
          <Text style={styles.backToListText}>Quay lại danh sách thành phần</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title={
            selectedIngredient
              ? selectedIngredient.name
              : activeTab === 'scanner'
              ? 'Quét thành phần sản phẩm (INCI)'
              : 'Từ điển hoạt chất'
          }
          onBack={selectedIngredient ? () => setSelectedIngredient(null) : onClose}
          rightAction={
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </TouchableOpacity>
          }
        />

        {selectedIngredient ? (
          renderDetail(selectedIngredient)
        ) : (
          <View style={styles.container}>
            {/* Mode Switcher Tabs */}
            <View style={styles.modeTabRow}>
              <TouchableOpacity
                style={[styles.modeTabBtn, activeTab === 'scanner' && styles.modeTabBtnActive]}
                onPress={() => setActiveTab('scanner')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="scan-outline"
                  size={16}
                  color={activeTab === 'scanner' ? '#FFFFFF' : colors.text.secondary}
                />
                <Text
                  style={[styles.modeTabText, activeTab === 'scanner' && styles.modeTabTextActive]}
                >
                  Quét nhãn sản phẩm AI
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modeTabBtn, activeTab === 'dictionary' && styles.modeTabBtnActive]}
                onPress={() => setActiveTab('dictionary')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="library-outline"
                  size={16}
                  color={activeTab === 'dictionary' ? '#FFFFFF' : colors.text.secondary}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    activeTab === 'dictionary' && styles.modeTabTextActive,
                  ]}
                >
                  Từ điển hoạt chất ({ingredients.length})
                </Text>
              </TouchableOpacity>
            </View>

            {activeTab === 'scanner' ? (
              <ScrollView
                contentContainerStyle={styles.scannerScroll}
                showsVerticalScrollIndicator={false}
              >
                {/* 1. Camera / Photo Upload Banner */}
                <View style={styles.scannerHeroCard}>
                  <View style={styles.scannerHeroTop}>
                    <View style={styles.scannerIconCircle}>
                      <Ionicons name="barcode-outline" size={24} color="#0D9488" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.scannerHeroTitle}>
                        Máy quét Bảng thành phần Mỹ phẩm (INCI)
                      </Text>
                      <Text style={styles.scannerHeroSub}>
                        Chụp ảnh bao bì sản phẩm hoặc chọn sản phẩm thực tế để AI kiểm tra độ an toàn EWG & mức độ hợp với "{user.skinType}".
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cameraUploadRow}>
                    <TouchableOpacity
                      style={styles.cameraScanBtn}
                      onPress={handleCameraScanLabel}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="camera" size={18} color="#FFFFFF" />
                      <Text style={styles.cameraScanBtnText}>Chụp nhãn thành phần</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.galleryScanBtn}
                      onPress={handleGalleryScanLabel}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="image-outline" size={18} color="#0D9488" />
                      <Text style={styles.galleryScanBtnText}>Tải ảnh bao bì</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* 2. Quick Select Popular Real Products (with Real Photos) */}
                <Text style={styles.sectionLabel}>
                  Hoặc chọn nhanh sản phẩm thực tế để quét thành phần:
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.sampleProductsScroll}
                >
                  {SHELF_PRODUCTS.map(prod => {
                    const isSelected = scanProdName === prod.name;
                    return (
                      <TouchableOpacity
                        key={prod.id}
                        style={[
                          styles.sampleProductChip,
                          isSelected && styles.sampleProductChipActive,
                        ]}
                        onPress={() => handleSelectSampleProduct(prod)}
                        activeOpacity={0.8}
                      >
                        <ProductImage
                          imageUri={prod.image}
                          productName={prod.name}
                          brand={prod.brand}
                          category={prod.category}
                          width={42}
                          height={42}
                          borderRadius={8}
                        />
                        <View style={styles.sampleChipTextWrap}>
                          <Text style={styles.sampleChipBrand} numberOfLines={1}>
                            {prod.brand}
                          </Text>
                          <Text style={styles.sampleChipName} numberOfLines={2}>
                            {prod.name}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {/* 3. Editable INCI Input Box */}
                <View style={styles.inciInputCard}>
                  <Text style={styles.inputLabel}>Tên sản phẩm đang kiểm tra</Text>
                  <TextInput
                    style={styles.singleLineInput}
                    value={scanProdName}
                    onChangeText={setScanProdName}
                    placeholder="VD: La Roche-Posay Effaclar Duo+"
                    placeholderTextColor={colors.text.light}
                  />

                  <Text style={styles.inputLabel}>
                    Bảng thành phần (INCI) — Có thể dán từ web hoặc chỉnh sửa:
                  </Text>
                  <TextInput
                    style={styles.multilineInciInput}
                    multiline
                    numberOfLines={3}
                    value={rawInciInput}
                    onChangeText={setRawInciInput}
                    placeholder="Dán danh sách thành phần cách nhau bởi dấu phẩy (VD: Aqua, Niacinamide, Glycerin, Panthenol...)"
                    placeholderTextColor={colors.text.light}
                  />

                  <TouchableOpacity
                    style={styles.analyzeNowBtn}
                    onPress={() => handleAnalyzeInci()}
                    disabled={isAnalyzingInci}
                    activeOpacity={0.85}
                  >
                    {isAnalyzingInci ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                        <Text style={styles.analyzeNowBtnText}>
                          Phân tích bảng thành phần với AI
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>

                {/* 4. AI INCI Analysis Result Card */}
                {inciResult && (
                  <View style={styles.resultContainer}>
                    <View style={styles.compatibilityCard}>
                      <View style={styles.compatTopRow}>
                        <ProductImage
                          imageUri={inciResult.imageUri}
                          productName={inciResult.productName}
                          brand={inciResult.brand}
                          width={64}
                          height={64}
                          borderRadius={12}
                        />
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <Text style={styles.compatBrand}>{inciResult.brand}</Text>
                          <Text style={styles.compatProdTitle}>{inciResult.productName}</Text>
                          <View style={styles.scoreBadgeRow}>
                            <View style={styles.compatScorePill}>
                              <Ionicons name="shield-checkmark" size={13} color="#0D9488" />
                              <Text style={styles.compatScoreText}>
                                {inciResult.compatibilityScore}% Phù hợp với bạn
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>

                      <Text style={styles.compatSummaryText}>{inciResult.summary}</Text>

                      {/* Key Beneficial Actives */}
                      {inciResult.beneficialActives.length > 0 && (
                        <View style={styles.activesSection}>
                          <Text style={styles.activesLabel}>
                            ✦ Hoạt chất vàng có lợi trong sản phẩm:
                          </Text>
                          <View style={styles.tagFlexRow}>
                            {inciResult.beneficialActives.map((act, i) => (
                              <View key={i} style={styles.synergyTag}>
                                <Text style={styles.synergyTagText}>✓ {act}</Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      )}

                      {/* Caution Ingredients if any */}
                      {inciResult.cautionIngredients.length > 0 && (
                        <View style={styles.activesSection}>
                          <Text style={[styles.activesLabel, { color: '#D97706' }]}>
                            ⚠ Thành phần cần lưu ý nồng độ / tần suất:
                          </Text>
                          <View style={styles.tagFlexRow}>
                            {inciResult.cautionIngredients.map((caut, i) => (
                              <View
                                key={i}
                                style={[styles.conflictTag, { backgroundColor: '#FEF3C7' }]}
                              >
                                <Text style={[styles.conflictTagText, { color: '#B45309' }]}>
                                  ! {caut}
                                </Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      )}

                      {/* Add to My Shelf Button */}
                      <TouchableOpacity
                        style={[
                          styles.saveShelfBtn,
                          savedToShelfToast && styles.saveShelfBtnDone,
                        ]}
                        onPress={handleSaveScannedProductToShelf}
                        activeOpacity={0.85}
                      >
                        <Ionicons
                          name={savedToShelfToast ? 'checkmark-circle' : 'cube-outline'}
                          size={18}
                          color={savedToShelfToast ? '#0D9488' : '#FFFFFF'}
                        />
                        <Text
                          style={[
                            styles.saveShelfBtnText,
                            savedToShelfToast && { color: '#0D9488' },
                          ]}
                        >
                          {savedToShelfToast
                            ? 'Đã lưu vào Kệ mỹ phẩm của bạn!'
                            : '+ Lưu sản phẩm này vào Kệ của tôi'}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {/* Detailed Ingredient-by-Ingredient Breakdown */}
                    <Text style={styles.breakdownHeading}>
                      Chi tiết từng thành phần ({inciResult.parsedIngredients.length} chất):
                    </Text>

                    {inciResult.parsedIngredients.map((item, idx) => {
                      const badge = getEwgBadge(item.rating);
                      return (
                        <View key={idx} style={styles.parsedItemCard}>
                          <View style={styles.parsedItemHeader}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.parsedItemName}>
                                {idx + 1}. {item.name}
                              </Text>
                              <Text style={styles.parsedItemFunc}>{item.vietnameseFunction}</Text>
                            </View>
                            <View style={[styles.ewgPill, { backgroundColor: badge?.bg || '#E6FDF8' }]}>
                              <Text style={[styles.ewgText, { color: badge?.text || '#0D9488' }]}>
                                EWG {item.ewgScore ?? 1}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.parsedItemNote}>{item.note}</Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </ScrollView>
            ) : (
              <>
                {/* Search Bar */}
                <View style={styles.searchBar}>
                  <Ionicons name="search" size={18} color={colors.text.light} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Tìm kiếm thành phần, hoạt chất (VD: BHA, Retinol, B5)..."
                    placeholderTextColor={colors.text.light}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                      <Ionicons name="close-circle" size={18} color={colors.text.light} />
                    </TouchableOpacity>
                  )}
                </View>

                {/* Dictionary List */}
                <ScrollView
                  contentContainerStyle={styles.listContent}
                  showsVerticalScrollIndicator={false}
                >
                  {filteredIngredients.map(ing => {
                    const badge = getEwgBadge(ing.ewgRating);
                    return (
                      <TouchableOpacity
                        key={ing.id}
                        style={styles.ingredientCard}
                        onPress={() => setSelectedIngredient(ing)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.cardTopRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.ingNameText}>{ing.name}</Text>
                            <Text style={styles.ingViText}>{ing.vietnameseName}</Text>
                          </View>
                          <View style={[styles.ewgPill, { backgroundColor: badge.bg }]}>
                            <Text style={[styles.ewgText, { color: badge.text }]}>
                              {badge.label}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.ingBenefitsShort} numberOfLines={2}>
                          {ing.benefits}
                        </Text>

                        <View style={styles.cardFooter}>
                          <Text style={styles.phText}>Độ pH: {ing.phRange}</Text>
                          <View style={styles.arrowRow}>
                            <Text style={styles.viewDetailText}>Chi tiết</Text>
                            <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}
          </View>
        )}
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  closeBtn: {
    padding: 6,
  },
  container: {
    flex: 1,
  },
  modeTabRow: {
    flexDirection: 'row',
    marginHorizontal: spacing.screenPadding,
    marginBottom: spacing.md,
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: 4,
    gap: 6,
  },
  modeTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  modeTabBtnActive: {
    backgroundColor: colors.primary,
    ...shadows.sm,
  },
  modeTabText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  modeTabTextActive: {
    color: '#FFFFFF',
  },
  scannerScroll: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 40,
  },
  scannerHeroCard: {
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  scannerHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: spacing.md,
  },
  scannerIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerHeroTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    marginBottom: 2,
  },
  scannerHeroSub: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: '#134E4A',
    lineHeight: 16,
  },
  cameraUploadRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  cameraScanBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  cameraScanBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  galleryScanBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: '#0D9488',
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  galleryScanBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  sectionLabel: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  sampleProductsScroll: {
    gap: 10,
    paddingBottom: spacing.md,
  },
  sampleProductChip: {
    width: 190,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    padding: 8,
    borderWidth: 1.5,
    borderColor: colors.border.light,
  },
  sampleProductChipActive: {
    borderColor: colors.primary,
    backgroundColor: '#F0FDF9',
  },
  sampleChipTextWrap: {
    flex: 1,
  },
  sampleChipBrand: {
    fontSize: 9,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    textTransform: 'uppercase',
  },
  sampleChipName: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
    lineHeight: 15,
  },
  inciInputCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  inputLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  singleLineInput: {
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    height: 40,
    fontSize: typography.size.xs,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  multilineInciInput: {
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 68,
    fontSize: typography.size.xs,
    color: colors.text.primary,
    textAlignVertical: 'top',
    marginBottom: spacing.sm,
  },
  analyzeNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0D9488',
    height: 42,
    borderRadius: borderRadius.md,
  },
  analyzeNowBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  resultContainer: {
    marginTop: 4,
  },
  compatibilityCard: {
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: '#CCFBF1',
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  compatTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  compatBrand: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    textTransform: 'uppercase',
  },
  compatProdTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginVertical: 2,
  },
  scoreBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  compatScorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  compatScoreText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  compatSummaryText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
    lineHeight: 19,
    marginBottom: spacing.sm,
  },
  activesSection: {
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  activesLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  saveShelfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
  saveShelfBtnDone: {
    backgroundColor: '#E6FDF8',
    borderWidth: 1,
    borderColor: '#0D9488',
  },
  saveShelfBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  breakdownHeading: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  parsedItemCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  parsedItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  parsedItemName: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  parsedItemFunc: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: '#0D9488',
    marginTop: 1,
  },
  parsedItemNote: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.full,
    paddingHorizontal: 14,
    height: 44,
    marginHorizontal: spacing.screenPadding,
    marginBottom: spacing.md,
  },
  searchInput: {
    flex: 1,
    marginLeft: spacing.sm,
    fontSize: typography.size.sm,
    color: colors.text.secondary,
  },
  listContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: 40,
    gap: spacing.sm,
  },
  ingredientCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  ingNameText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  ingViText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 1,
  },
  ewgPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    marginLeft: 8,
  },
  ewgText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
  },
  ingBenefitsShort: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
  phText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.light,
  },
  arrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewDetailText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.primary,
  },
  detailScroll: {
    padding: spacing.screenPadding,
    paddingBottom: 40,
  },
  detailHero: {
    marginBottom: spacing.lg,
  },
  detailTitle: {
    fontSize: typography.size.xxl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  detailSub: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
    marginTop: 4,
  },
  infoCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  cardHeaderTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  cardBodyText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  tagFlexRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: spacing.xs,
  },
  synergyTag: {
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  synergyTagText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  conflictTag: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  conflictTagText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: '#DC2626',
  },
  backToListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: 14,
    marginTop: spacing.md,
  },
  backToListText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
});
