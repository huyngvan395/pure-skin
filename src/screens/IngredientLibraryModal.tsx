import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { ProductImage } from '../components/common/ProductImage';
import { ProductDetailModal } from './ProductDetailModal';
import { ScanIngredientCameraModal } from './ScanIngredientCameraModal';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';
import { Ingredient, ProductIngredientScanResult, ProductItem } from '../types';
import { analyzeProductIngredientsWithAI } from '../services/aiService';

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
  const {
    ingredients,
    user,
    addProductToShelf,
    catalogProducts,
    shelfProducts,
    bookmarkedIngredientIds,
    toggleIngredientBookmark,
  } = useApp();
  const [activeTab, setActiveTab] = useState<'scanner' | 'dictionary'>(initialTab);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedLetter, setSelectedLetter] = useState<string>('Tất cả');
  const [selectedIngredient, setSelectedIngredient] = useState<Ingredient | null>(null);
  const [showMatchingProducts, setShowMatchingProducts] = useState<boolean>(false);
  const [selectedMatchedProduct, setSelectedMatchedProduct] = useState<ProductItem | null>(null);

  // AI Product Ingredient Scanner State
  const [scanProdName, setScanProdName] = useState<string>(catalogProducts[0]?.name || '');
  const [scanBrand, setScanBrand] = useState<string>(catalogProducts[0]?.brand || '');
  const [rawInciInput, setRawInciInput] = useState<string>(catalogProducts[0]?.inciList || '');
  const [capturedLabelImage, setCapturedLabelImage] = useState<string | null>(null);
  const [isAnalyzingInci, setIsAnalyzingInci] = useState<boolean>(false);
  const [inciResult, setInciResult] = useState<ProductIngredientScanResult | null>(null);
  const [inciResultFilter, setInciResultFilter] = useState<'all' | 'safe' | 'caution'>('all');
  const [savedToShelfToast, setSavedToShelfToast] = useState<boolean>(false);
  const [showCameraScanner, setShowCameraScanner] = useState<boolean>(false);

  const [prevVisible, setPrevVisible] = useState<boolean>(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setActiveTab(initialTab);
    }
  }

  const handleAnalyzeInci = useCallback(
    async (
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
    },
    [scanProdName, scanBrand, rawInciInput, user]
  );

  // Run initial product scan on first load so the user immediately sees a complete example
  useEffect(() => {
    if (!visible || inciResult || !catalogProducts[0]) return;
    let active = true;
    const firstProd = catalogProducts[0];
    analyzeProductIngredientsWithAI({
      productName: firstProd.name,
      brand: firstProd.brand,
      rawInciText: firstProd.inciList || '',
      userProfile: user,
    })
      .then(result => {
        if (active) setInciResult(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [visible, inciResult, catalogProducts, user]);

  const handleSelectSampleProduct = (prod: ProductItem) => {
    setScanProdName(prod.name);
    setScanBrand(prod.brand);
    setRawInciInput(prod.inciList || '');
    setCapturedLabelImage(prod.image || null);
    handleAnalyzeInci(prod.name, prod.brand, prod.inciList || '', undefined, prod.image);
  };

  const handleCameraScanLabel = () => {
    setShowCameraScanner(true);
  };

  const handleLabelCaptureComplete = async (payload: {
    uri: string;
    base64?: string;
    source: 'camera' | 'gallery';
  }) => {
    setCapturedLabelImage(payload.uri);
    const labelTitle =
      scanProdName.trim() ||
      (payload.source === 'camera' ? 'Sản phẩm quét từ Camera' : 'Sản phẩm tải từ Thư viện');
    await handleAnalyzeInci(
      labelTitle,
      scanBrand || 'Quét nhãn thực tế',
      rawInciInput,
      payload.base64,
      payload.uri
    );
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

  const filteredIngredients = ingredients.filter(ing => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      ing.name.toLowerCase().includes(q) ||
      ing.vietnameseName.toLowerCase().includes(q) ||
      ing.benefits.toLowerCase().includes(q);
    if (selectedLetter === 'Tất cả') return matchesSearch;
    const upperName = ing.name.trim().toUpperCase();
    const parenMatch = upperName.match(/\(([A-Z])/);
    const words = upperName.split(/\s+/);
    const matchesLetter =
      upperName.startsWith(selectedLetter) ||
      (parenMatch && parenMatch[1] === selectedLetter) ||
      words.some(w => w.startsWith(selectedLetter));
    return matchesSearch && matchesLetter;
  });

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

  const getIngredientDetailMeta = (ing: Ingredient) => {
    const lower = ing.name.toLowerCase();
    const shortName = ing.name.split(' (')[0].trim();

    if (lower.includes('niacinamide')) {
      return {
        shortName,
        primaryTag: 'Làm sáng da',
        concentrationRange: '2% – 10%',
        concentrationPercent: 68,
        concentrationLevel: 'Dịu nhẹ (Người mới)',
        benefitItems: [
          {
            title: 'Làm sáng tông da',
            desc: 'Giảm thâm nám và đều màu da cho làn da rạng rỡ.',
          },
          {
            title: 'Se khít lỗ chân lông',
            desc: 'Giúp se khít và giảm sự xuất hiện của lỗ chân lông to.',
          },
          {
            title: 'Tăng cường hàng rào da',
            desc: 'Cải thiện chức năng hàng rào da và giảm mất nước.',
          },
          {
            title: 'Đặc tính chống lão hóa',
            desc: 'Làm mờ nếp nhăn li ti đồng thời cải thiện độ đàn hồi da.',
          },
          {
            title: 'Điều tiết dầu',
            desc: 'Cân bằng tiết bã nhờn cho làn da khỏe, bớt dầu.',
          },
        ],
        sideEffects: [
          {
            title: 'Kích ứng nhẹ',
            desc: 'Một số người có thể bị đỏ hoặc châm chích tạm thời, đặc biệt khi mới bắt đầu.',
          },
          {
            title: 'Phản ứng dị ứng hiếm gặp',
            desc: 'Rất ít người có thể bị viêm da tiếp xúc hoặc dị ứng.',
          },
        ],
        sideEffectNote:
          'Nhìn chung dung nạp tốt với hầu hết loại da. Hãy bắt đầu với nồng độ thấp (2% - 5%).',
        compatibilityNote:
          'Niacinamide rất linh hoạt và tương thích với hầu hết hoạt chất dưỡng da.',
        frequency: 'Hai lần mỗi ngày',
        bestTime: 'Sáng & Tối',
        skinTypes: 'Mọi loại da',
      };
    }

    const benefitParts = ing.benefits
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const benefitItems =
      benefitParts.length > 0
        ? benefitParts.map(part => ({
            title: part.charAt(0).toUpperCase() + part.slice(1),
            desc: `Hỗ trợ ${part.toLowerCase()} hiệu quả và an toàn theo cơ chế da liễu.`,
          }))
        : [{ title: 'Chăm sóc chuyên sâu', desc: ing.benefits }];

    let primaryTag = 'Phục hồi & Dưỡng da';
    let concentrationRange = '2% – 10%';
    let concentrationPercent = 65;
    let concentrationLevel = 'Dịu nhẹ (Người mới)';
    let frequency = 'Hai lần mỗi ngày';
    let bestTime = 'Sáng & Tối';
    let skinTypes = 'Mọi loại da';

    if (lower.includes('retinol')) {
      primaryTag = 'Chống lão hóa';
      concentrationRange = '0.25% – 0.5%';
      concentrationPercent = 38;
      concentrationLevel = 'Bắt đầu chậm (2 lần/tuần)';
      frequency = '2-3 lần / tuần';
      bestTime = 'Buổi tối';
      skinTypes = 'Da lão hóa, da mụn';
    } else if (lower.includes('bha') || lower.includes('salicylic')) {
      primaryTag = 'Làm sạch lỗ chân lông';
      concentrationRange = '0.5% – 2%';
      concentrationPercent = 52;
      concentrationLevel = 'Trung bình (Tăng dần tần suất)';
      frequency = '2-3 lần / tuần';
      bestTime = 'Buổi tối';
      skinTypes = 'Da dầu, da hỗn hợp, mụn';
    } else if (lower.includes('aha') || lower.includes('alpha hydroxy')) {
      primaryTag = 'Tẩy tế bào chết';
      concentrationRange = '5% – 10%';
      concentrationPercent = 55;
      concentrationLevel = 'Bắt đầu nồng độ 5%';
      frequency = '2-3 lần / tuần';
      bestTime = 'Buổi tối';
      skinTypes = 'Da xỉn màu, da thường';
    } else if (lower.includes('vitamin c') || lower.includes('ascorbic')) {
      primaryTag = 'Chống oxy hóa';
      concentrationRange = '10% – 15%';
      concentrationPercent = 64;
      concentrationLevel = 'Dịu nhẹ đến Trung bình';
      frequency = 'Một lần mỗi ngày';
      bestTime = 'Buổi sáng';
      skinTypes = 'Da thâm nám, xỉn màu';
    } else if (lower.includes('hyaluronic')) {
      primaryTag = 'Cấp ẩm sâu';
      concentrationRange = '1% – 2%';
      concentrationPercent = 72;
      concentrationLevel = 'Rất dịu nhẹ (Mọi loại da)';
      frequency = 'Hai lần mỗi ngày';
      bestTime = 'Sáng & Tối';
      skinTypes = 'Mọi loại da, da thiếu nước';
    } else if (lower.includes('panthenol') || lower.includes('b5')) {
      primaryTag = 'Làm dịu phục hồi';
      concentrationRange = '2% – 5%';
      concentrationPercent = 76;
      concentrationLevel = 'Rất dịu nhẹ (Da nhạy cảm)';
      frequency = 'Hai lần mỗi ngày';
      bestTime = 'Sáng & Tối';
      skinTypes = 'Da nhạy cảm, da tổn thương';
    } else if (lower.includes('azelaic')) {
      primaryTag = 'Giảm mụn & Mờ thâm';
      concentrationRange = '10% – 15%';
      concentrationPercent = 58;
      concentrationLevel = 'Dịu nhẹ (Da mụn nhạy cảm)';
      frequency = '1-2 lần / ngày';
      bestTime = 'Sáng hoặc Tối';
      skinTypes = 'Da mụn, da ửng đỏ';
    } else if (lower.includes('argan')) {
      primaryTag = 'Khóa ẩm tự nhiên';
      concentrationRange = '100% nguyên chất';
      concentrationPercent = 80;
      concentrationLevel = 'Dịu nhẹ (2-3 giọt)';
      frequency = 'Một lần mỗi ngày';
      bestTime = 'Buổi tối';
      skinTypes = 'Da khô, da thường';
    }

    return {
      shortName,
      primaryTag,
      concentrationRange,
      concentrationPercent,
      concentrationLevel,
      benefitItems,
      sideEffects: [
        {
          title: 'Kích ứng nhẹ',
          desc:
            ing.ewgRating === 'caution'
              ? 'Có thể gây châm chích, khô bong nhẹ trong 1-2 tuần đầu làm quen hoạt chất.'
              : 'Một số người có thể bị đỏ hoặc châm chích tạm thời, đặc biệt khi mới bắt đầu.',
        },
        {
          title: 'Phản ứng dị ứng hiếm gặp',
          desc: 'Rất ít người có thể bị viêm da tiếp xúc hoặc dị ứng. Nên thử trên vùng da nhỏ trước.',
        },
      ],
      sideEffectNote:
        ing.ewgRating === 'caution'
          ? 'Bắt đầu với nồng độ thấp và luôn kết hợp kem dưỡng phục hồi + chống nắng ban ngày.'
          : 'Nhìn chung dung nạp tốt với hầu hết loại da. Hãy bắt đầu với nồng độ thấp.',
      compatibilityNote:
        ing.conflicts.length === 0
          ? `${shortName} rất linh hoạt và tương thích với hầu hết hoạt chất dưỡng da.`
          : `Nên tách buổi Sáng/Tối hoặc dùng cách ngày với nhóm hoạt chất dễ gây kích ứng chéo.`,
      frequency,
      bestTime,
      skinTypes,
    };
  };

  const getMatchingProductsForIngredient = (ing: Ingredient): ProductItem[] => {
    const pool = [...catalogProducts];
    shelfProducts.forEach(sp => {
      if (!pool.some(p => p.id === sp.id || p.name === sp.name)) {
        pool.push(sp);
      }
    });
    const keywords = [
      ing.name.split(' (')[0].toLowerCase().trim(),
      ing.vietnameseName.toLowerCase().trim(),
    ].filter(k => k.length >= 3);

    if (ing.name.toLowerCase().includes('bha') || ing.name.toLowerCase().includes('salicylic')) {
      keywords.push('bha', 'salicylic');
    }
    if (ing.name.toLowerCase().includes('panthenol') || ing.name.toLowerCase().includes('b5')) {
      keywords.push('panthenol', 'b5');
    }
    if (ing.name.toLowerCase().includes('hyaluronic')) {
      keywords.push('hyaluronic', 'hyaluronate');
    }

    const matched = pool.filter(prod => {
      const hay = `${prod.name} ${prod.inciList || ''} ${(prod.activeIngredients || []).join(' ')}`.toLowerCase();
      return keywords.some(kw => hay.includes(kw));
    });

    return matched.length > 0 ? matched : pool.slice(0, 4);
  };

  const renderDetail = (ing: Ingredient) => {
    const badge = getEwgBadge(ing.ewgRating);
    const meta = getIngredientDetailMeta(ing);
    const matchedProducts = getMatchingProductsForIngredient(ing);

    return (
      <View style={styles.detailContainer}>
        <ScrollView contentContainerStyle={styles.detailScroll} showsVerticalScrollIndicator={false}>
          {/* Hero Mint Gradient (Synced with Figma 37:2808) */}
          <LinearGradient
            colors={['rgba(85, 219, 186, 0.16)', '#FFFFFF']}
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.85, y: 1 }}
            style={styles.detailHeroGradient}
          >
            <Text style={styles.detailHeroTitle}>{ing.name}</Text>
            <Text style={styles.detailHeroSub}>{ing.vietnameseName}</Text>
            <View style={styles.detailHeroBadgesRow}>
              <View style={[styles.detailHeroBadge, { backgroundColor: badge.bg }]}>
                <Ionicons name="shield-checkmark-outline" size={13} color={badge.text} />
                <Text style={[styles.detailHeroBadgeText, { color: badge.text }]}>
                  {badge.label}
                </Text>
              </View>
              <View style={[styles.detailHeroBadge, { backgroundColor: 'rgba(255, 206, 206, 0.45)' }]}>
                <Ionicons name="sparkles" size={12} color="#DB2777" />
                <Text style={[styles.detailHeroBadgeText, { color: '#DB2777' }]}>
                  {meta.primaryTag}
                </Text>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.detailCardsWrap}>
            {/* Card 1: Tổng quan + Thanh Nồng độ khuyến nghị + Khoảng pH */}
            <View style={styles.detailCard}>
              <View style={styles.detailCardHead}>
                <View style={styles.detailCardIconMint}>
                  <Ionicons name="book-outline" size={18} color={colors.teal} />
                </View>
                <Text style={styles.detailCardTitle}>Tổng quan</Text>
              </View>

              <Text style={styles.detailBodyText}>{ing.description}</Text>

              <View style={styles.detailDivider} />

              {/* Recommended Concentration Bar */}
              <View style={styles.concentrationBox}>
                <View style={styles.concentrationHeaderRow}>
                  <Text style={styles.concentrationLabel}>Nồng độ khuyến nghị</Text>
                  <Text style={styles.concentrationValue}>{meta.concentrationRange}</Text>
                </View>
                <View style={styles.concentrationTrack}>
                  <View
                    style={[
                      styles.concentrationFill,
                      { width: `${meta.concentrationPercent}%` },
                    ]}
                  />
                </View>
                <Text style={styles.concentrationHint}>{meta.concentrationLevel}</Text>
              </View>

              <View style={styles.overviewMetaGrid}>
                <View style={styles.overviewMetaCol}>
                  <Text style={styles.overviewMetaLabel}>Nồng độ</Text>
                  <Text style={styles.overviewMetaVal}>{meta.concentrationRange}</Text>
                </View>
                <View style={styles.overviewMetaCol}>
                  <Text style={styles.overviewMetaLabel}>Khoảng pH</Text>
                  <Text style={styles.overviewMetaVal}>{ing.phRange}</Text>
                </View>
              </View>
            </View>

            {/* Card 2: Lợi ích */}
            <View style={styles.detailCard}>
              <View style={styles.detailCardHead}>
                <View style={styles.detailCardIconMint}>
                  <Ionicons name="heart" size={17} color={colors.primary} />
                </View>
                <Text style={styles.detailCardTitle}>Lợi ích</Text>
              </View>

              <View style={styles.bulletList}>
                {meta.benefitItems.map((item, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <View style={styles.checkCircleMint}>
                      <Ionicons name="checkmark" size={13} color={colors.teal} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>{item.title}</Text>
                      <Text style={styles.bulletDesc}>{item.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Card 3: Tác dụng phụ */}
            <View style={styles.detailCard}>
              <View style={styles.detailCardHead}>
                <View style={styles.detailCardIconRose}>
                  <Ionicons name="warning" size={17} color="#E11D48" />
                </View>
                <Text style={styles.detailCardTitle}>Tác dụng phụ</Text>
              </View>

              <View style={styles.bulletList}>
                {meta.sideEffects.map((item, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <View style={styles.infoCircleRose}>
                      <Ionicons name="information" size={13} color="#E11D48" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bulletTitle}>{item.title}</Text>
                      <Text style={styles.bulletDesc}>{item.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={styles.detailDivider} />

              <View style={styles.detailSoftNoteBox}>
                <Ionicons name="bulb-outline" size={16} color={colors.teal} style={{ marginTop: 1 }} />
                <Text style={styles.detailSoftNoteText}>{meta.sideEffectNote}</Text>
              </View>
            </View>

            {/* Card 4: Tương thích */}
            <View style={styles.detailCard}>
              <View style={styles.detailCardHead}>
                <View style={styles.detailCardIconMint}>
                  <Ionicons name="layers-outline" size={18} color={colors.teal} />
                </View>
                <Text style={styles.detailCardTitle}>Tương thích</Text>
              </View>

              <View style={styles.compatSubHead}>
                <Ionicons name="thumbs-up" size={13} color={colors.teal} />
                <Text style={styles.compatSubTitle}>Kết hợp tốt với</Text>
              </View>
              <View style={styles.compatTagWrap}>
                {ing.synergy.map((syn, idx) => (
                  <View key={idx} style={styles.compatMintTag}>
                    <Text style={styles.compatMintTagText}>{syn}</Text>
                  </View>
                ))}
              </View>

              <View style={[styles.compatSubHead, { marginTop: 16 }]}>
                <Ionicons name="ban-outline" size={14} color="#E11D48" />
                <Text style={styles.compatSubTitle}>Tránh kết hợp với</Text>
              </View>
              <View style={styles.compatTagWrap}>
                {ing.conflicts.length > 0 ? (
                  ing.conflicts.map((conf, idx) => (
                    <View key={idx} style={styles.compatRoseTag}>
                      <Text style={styles.compatRoseTagText}>{conf}</Text>
                    </View>
                  ))
                ) : (
                  <View style={styles.compatRoseTag}>
                    <Text style={styles.compatRoseTagText}>Chưa ghi nhận</Text>
                  </View>
                )}
              </View>

              <View style={[styles.detailSoftNoteBox, { marginTop: 16 }]}>
                <Ionicons name="checkmark-circle" size={16} color={colors.teal} style={{ marginTop: 1 }} />
                <Text style={styles.detailSoftNoteText}>{meta.compatibilityNote}</Text>
              </View>
            </View>

            {/* Card 5: Cách dùng khuyến nghị */}
            <LinearGradient
              colors={['rgba(85, 219, 186, 0.14)', '#FFFFFF']}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={styles.recommendedUsageCard}
            >
              <View style={styles.recommendedStarCircle}>
                <Ionicons name="star" size={26} color={colors.primary} />
              </View>
              <Text style={styles.recommendedUsageTitle}>Cách dùng khuyến nghị</Text>
              <Text style={styles.recommendedUsageSub}>Để có kết quả tối ưu</Text>

              <View style={styles.usageRowsWrap}>
                <View style={styles.usageRowItem}>
                  <Text style={styles.usageRowLabel}>Tần suất</Text>
                  <Text style={styles.usageRowValue}>{meta.frequency}</Text>
                </View>
                <View style={styles.usageRowItem}>
                  <Text style={styles.usageRowLabel}>Thời điểm tốt nhất</Text>
                  <Text style={styles.usageRowValue}>{meta.bestTime}</Text>
                </View>
                <View style={styles.usageRowItem}>
                  <Text style={styles.usageRowLabel}>Loại da phù hợp</Text>
                  <Text style={styles.usageRowValue}>{meta.skinTypes}</Text>
                </View>
              </View>
            </LinearGradient>

            {/* Matching products preview when user clicks CTA */}
            {showMatchingProducts && (
              <View style={styles.detailCard}>
                <View style={styles.matchingProductsHead}>
                  <Text style={styles.detailCardTitle}>
                    Sản phẩm chứa {meta.shortName} ({matchedProducts.length})
                  </Text>
                  <TouchableOpacity onPress={() => setShowMatchingProducts(false)}>
                    <Ionicons name="close-circle" size={20} color={colors.text.light} />
                  </TouchableOpacity>
                </View>
                <View style={{ gap: 10, marginTop: 10 }}>
                  {matchedProducts.map(prod => (
                    <TouchableOpacity
                      key={prod.id}
                      style={styles.matchedProdRow}
                      onPress={() => setSelectedMatchedProduct(prod)}
                      activeOpacity={0.8}
                    >
                      <ProductImage
                        imageUri={prod.image}
                        productName={prod.name}
                        brand={prod.brand}
                        category={prod.category}
                        width={48}
                        height={48}
                        borderRadius={10}
                      />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.matchedProdBrand} numberOfLines={1}>
                          {prod.brand}
                        </Text>
                        <Text style={styles.matchedProdName} numberOfLines={1}>
                          {prod.name}
                        </Text>
                        <Text style={styles.matchedProdPrice}>{prod.price}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={colors.teal} />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
          </View>
        </ScrollView>

        {/* Sticky Mint Primary CTA Footer (Synced with Figma 37:2808) */}
        <View style={styles.detailFooterBar}>
          <TouchableOpacity
            style={styles.detailPrimaryCta}
            onPress={() => setShowMatchingProducts(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="flask-outline" size={18} color="#FFFFFF" />
            <Text style={styles.detailPrimaryCtaText} numberOfLines={1}>
              Tìm sản phẩm chứa {meta.shortName}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer
        edges={['top', 'bottom']}
        backgroundColor={selectedIngredient ? '#F8FAFC' : colors.background.white}
      >
        <Header
          title={selectedIngredient ? 'Thành phần' : 'Thư viện thành phần'}
          onBack={
            selectedIngredient
              ? () => {
                  setShowMatchingProducts(false);
                  setSelectedIngredient(null);
                }
              : onClose
          }
          rightAction={
            selectedIngredient ? (
              <TouchableOpacity
                style={styles.headerBookmarkBtn}
                onPress={() => toggleIngredientBookmark(selectedIngredient.id)}
                activeOpacity={0.75}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons
                  name={
                    bookmarkedIngredientIds.includes(selectedIngredient.id)
                      ? 'bookmark'
                      : 'bookmark-outline'
                  }
                  size={20}
                  color={
                    bookmarkedIngredientIds.includes(selectedIngredient.id)
                      ? colors.teal
                      : colors.text.primary
                  }
                />
              </TouchableOpacity>
            ) : undefined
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
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  Quét nhãn AI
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
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  Từ điển ({ingredients.length})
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
                        Chụp ảnh bao bì sản phẩm hoặc chọn sản phẩm thực tế để AI kiểm tra độ an toàn EWG &amp; mức độ hợp với &ldquo;{user.skinType}&rdquo;.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cameraUploadRow}>
                    <TouchableOpacity
                      style={styles.cameraScanBtn}
                      onPress={handleCameraScanLabel}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="camera" size={17} color="#FFFFFF" />
                      <Text
                        style={styles.cameraScanBtnText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                      >
                        Chụp nhãn
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.galleryScanBtn}
                      onPress={handleGalleryScanLabel}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="image-outline" size={17} color="#0D9488" />
                      <Text
                        style={styles.galleryScanBtnText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                      >
                        Tải ảnh
                      </Text>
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
                  {catalogProducts.map(prod => {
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

                    {/* Detailed Ingredient-by-Ingredient Breakdown + 3 Filter Pills (Figma 37:3198) */}
                    <Text style={styles.breakdownHeading}>
                      Chi tiết từng thành phần ({inciResult.parsedIngredients.length} chất):
                    </Text>

                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                      {(
                        [
                          { id: 'all', label: 'Tất cả' },
                          { id: 'safe', label: 'An toàn' },
                          { id: 'caution', label: 'Thận trọng' },
                        ] as const
                      ).map(pill => {
                        const active = inciResultFilter === pill.id;
                        return (
                          <TouchableOpacity
                            key={pill.id}
                            onPress={() => setInciResultFilter(pill.id)}
                            style={{
                              paddingHorizontal: 14,
                              paddingVertical: 7,
                              borderRadius: 999,
                              backgroundColor: active ? colors.primary : '#F3F4F6',
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 12.5,
                                fontWeight: active ? '700' : '500',
                                color: active ? '#FFFFFF' : '#4B5563',
                              }}
                            >
                              {pill.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {inciResult.parsedIngredients
                      .filter(item => {
                        if (inciResultFilter === 'all') return true;
                        if (inciResultFilter === 'safe') return item.rating === 'safe';
                        return item.rating === 'caution' || item.rating === 'warning';
                      })
                      .map((item, idx) => {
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
              <View style={styles.dictionaryWrap}>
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

                {/* Compact horizontal alphabet filter (Synced with Figma 37:2597 & 110:211) */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.alphabetContent}
                  style={styles.alphabetScroll}
                >
                  {['Tất cả', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')].map(letter => (
                    <TouchableOpacity
                      key={letter}
                      onPress={() => setSelectedLetter(letter)}
                      style={[
                        styles.alphabetChip,
                        selectedLetter === letter && styles.alphabetChipActive,
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.alphabetChipText,
                          selectedLetter === letter && styles.alphabetChipTextActive,
                        ]}
                      >
                        {letter}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Dictionary List */}
                <ScrollView
                  contentContainerStyle={styles.listContent}
                  showsVerticalScrollIndicator={false}
                >
                  {filteredIngredients.length === 0 ? (
                    <View style={styles.emptyDictCard}>
                      <Ionicons name="search-outline" size={28} color={colors.text.light} />
                      <Text style={styles.emptyDictTitle}>
                        Không tìm thấy hoạt chất phù hợp
                      </Text>
                      <Text style={styles.emptyDictSub}>
                        Thử chọn chữ cái khác hoặc xem toàn bộ {ingredients.length} hoạt chất.
                      </Text>
                      <TouchableOpacity
                        style={styles.resetFilterBtn}
                        onPress={() => {
                          setSelectedLetter('Tất cả');
                          setSearchQuery('');
                        }}
                      >
                        <Text style={styles.resetFilterText}>Xem tất cả</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    filteredIngredients.map(ing => {
                      const badge = getEwgBadge(ing.ewgRating);
                      return (
                        <TouchableOpacity
                          key={ing.id}
                          style={styles.ingredientCard}
                          onPress={() => setSelectedIngredient(ing)}
                          activeOpacity={0.75}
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
                              <Ionicons name="chevron-forward" size={14} color={colors.teal} />
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            )}
          </View>
        )}

        <ProductDetailModal
          visible={Boolean(selectedMatchedProduct)}
          product={selectedMatchedProduct}
          onClose={() => setSelectedMatchedProduct(null)}
        />

        <ScanIngredientCameraModal
          visible={showCameraScanner}
          isAnalyzing={isAnalyzingInci}
          onClose={() => setShowCameraScanner(false)}
          onCaptureComplete={handleLabelCaptureComplete}
        />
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
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  cameraScanBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  galleryScanBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: '#0D9488',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  galleryScanBtnText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    flexShrink: 1,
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
  dictionaryWrap: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingTop: 12,
  },
  alphabetScroll: {
    flexGrow: 0,
    marginBottom: 12,
  },
  alphabetContent: {
    paddingHorizontal: spacing.screenPadding,
    gap: 6,
  },
  alphabetChip: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alphabetChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  alphabetChipText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: '#64748B',
  },
  alphabetChipTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: borderRadius.full,
    paddingHorizontal: 14,
    height: 44,
    marginHorizontal: spacing.screenPadding,
    marginBottom: 10,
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
    gap: 10,
  },
  emptyDictCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyDictTitle: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.primary,
    marginTop: 4,
  },
  emptyDictSub: {
    fontSize: 12.5,
    color: colors.text.subtle,
    textAlign: 'center',
  },
  resetFilterBtn: {
    marginTop: 8,
    backgroundColor: colors.softMint,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
  },
  resetFilterText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.teal,
  },
  ingredientCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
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
    color: colors.teal,
  },
  headerBookmarkBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  detailScroll: {
    paddingBottom: 24,
  },
  detailHeroGradient: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 24,
    paddingBottom: 24,
    alignItems: 'center',
  },
  detailHeroTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#111827',
    textAlign: 'center',
  },
  detailHeroSub: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: typography.fontFamily.regular,
    color: '#4B5563',
    textAlign: 'center',
    marginTop: 6,
  },
  detailHeroBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  detailHeroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  detailHeroBadgeText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
  },
  detailCardsWrap: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 16,
    gap: 14,
  },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  detailCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  detailCardIconMint: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(85, 219, 186, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailCardIconRose: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 206, 206, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailCardTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
  },
  detailBodyText: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: typography.fontFamily.regular,
    color: '#4B5563',
  },
  detailDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  concentrationBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 14,
  },
  concentrationHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  concentrationLabel: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
    color: '#374151',
  },
  concentrationValue: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: colors.teal,
  },
  concentrationTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  concentrationFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  concentrationHint: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
    marginTop: 6,
  },
  overviewMetaGrid: {
    flexDirection: 'row',
    gap: 16,
  },
  overviewMetaCol: {
    flex: 1,
  },
  overviewMetaLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
    marginBottom: 3,
  },
  overviewMetaVal: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
    color: '#111827',
  },
  bulletList: {
    gap: 14,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  checkCircleMint: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(85, 219, 186, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  infoCircleRose: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 206, 206, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  bulletTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  bulletDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: typography.fontFamily.regular,
    color: '#4B5563',
  },
  detailSoftNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(85, 219, 186, 0.08)',
    borderRadius: 12,
    padding: 12,
  },
  detailSoftNoteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.fontFamily.regular,
    color: '#374151',
  },
  compatSubHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  compatSubTitle: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
    color: '#111827',
  },
  compatTagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  compatMintTag: {
    backgroundColor: 'rgba(85, 219, 186, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  compatMintTagText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
    color: colors.teal,
  },
  compatRoseTag: {
    backgroundColor: 'rgba(255, 206, 206, 0.38)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  compatRoseTagText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
    color: '#DB2777',
  },
  recommendedUsageCard: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(85, 219, 186, 0.25)',
    alignItems: 'center',
  },
  recommendedStarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(85, 219, 186, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  recommendedUsageTitle: {
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  recommendedUsageSub: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: '#4B5563',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  usageRowsWrap: {
    width: '100%',
    gap: 10,
  },
  usageRowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  usageRowLabel: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: '#374151',
  },
  usageRowValue: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'right',
    flexShrink: 1,
    marginLeft: 12,
  },
  matchingProductsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  matchedProdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  matchedProdBrand: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.teal,
    textTransform: 'uppercase',
  },
  matchedProdName: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: '#111827',
    marginTop: 1,
  },
  matchedProdPrice: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
    marginTop: 2,
  },
  detailFooterBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: 12,
  },
  detailPrimaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    height: 52,
    borderRadius: 12,
    paddingHorizontal: 16,
    shadowColor: '#55DBBA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 3,
  },
  detailPrimaryCtaText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: '#FFFFFF',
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
});
