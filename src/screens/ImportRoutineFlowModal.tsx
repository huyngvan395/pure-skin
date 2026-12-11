import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { ProductImage } from '../components/common/ProductImage';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { getOpenAiModel } from '../services/supabase';
import {
  ProductItem,
  RoutineImportAnalysisResult,
  RoutineStep,
} from '../types';
import {
  analyzeImportedRoutineWithAI,
  analyzeProductIngredientsWithAI,
} from '../services/aiService';

interface ImportRoutineFlowModalProps {
  visible: boolean;
  onClose: () => void;
  onApplied?: (msg: string) => void;
}

type ImportStep = 'start' | 'scan_product' | 'select' | 'analysis';

interface SelectedImportProduct {
  id: string;
  name: string;
  brand: string;
  category: string;
  activeIngredients: string[];
  image?: string;
}

const SLOT_LABELS: Record<'morning' | 'night' | 'both', string> = {
  morning: 'Buổi sáng',
  night: 'Buổi tối',
  both: 'Sáng & Tối',
};

export const ImportRoutineFlowModal: React.FC<ImportRoutineFlowModalProps> = ({
  visible,
  onClose,
  onApplied,
}) => {
  const {
    catalogProducts,
    shelfProducts,
    ingredients,
    user,
    saveCustomRoutine,
  } = useApp();

  const [step, setStep] = useState<ImportStep>('start');
  const [searchQuery, setSearchQuery] = useState('');
  const [customName, setCustomName] = useState('');
  const [customActive, setCustomActive] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<SelectedImportProduct[]>([]);

  // AI Analysis State (Figma 45:558)
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<RoutineImportAnalysisResult | null>(null);

  // Product Scanner State (Quét sản phẩm bằng AI Vision)
  const [scanningProduct, setScanningProduct] = useState(false);
  const [scanProductError, setScanProductError] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  // Review Schedule Popup State (Figma 389:433)
  const [showSchedulePopup, setShowSchedulePopup] = useState(false);
  const [editableSlots, setEditableSlots] = useState<
    Record<string, 'morning' | 'night' | 'both'>
  >({});

  const resetAndClose = () => {
    setStep('start');
    setSearchQuery('');
    setCustomName('');
    setCustomActive('');
    setAiError(null);
    setScanProductError(null);
    setScanNotice(null);
    setShowSchedulePopup(false);
    onClose();
  };

  // Merge Supabase admin_catalog_products + shelfProducts without duplicates
  const searchableProducts = useMemo(() => {
    const map = new Map<string, ProductItem>();
    for (const p of [...catalogProducts, ...shelfProducts]) {
      const key = p.name.trim().toLowerCase();
      if (key && !map.has(key)) map.set(key, p);
    }
    const q = searchQuery.trim().toLowerCase();
    const list = Array.from(map.values());
    if (!q) return list;
    return list.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.activeIngredients || []).some(a => a.toLowerCase().includes(q)) ||
        (p.stepType || '').toLowerCase().includes(q)
    );
  }, [catalogProducts, shelfProducts, searchQuery]);

  const toggleProduct = (prod: ProductItem) => {
    setSelectedProducts(prev => {
      const exists = prev.some(x => x.name.toLowerCase() === prod.name.toLowerCase());
      if (exists) {
        return prev.filter(x => x.name.toLowerCase() !== prod.name.toLowerCase());
      }
      return [
        ...prev,
        {
          id: prod.id,
          name: prod.name,
          brand: prod.brand,
          category: prod.stepType || prod.category || 'skincare',
          activeIngredients: prod.activeIngredients || [],
          image: prod.image,
        },
      ];
    });
  };

  const handleAddCustomProduct = () => {
    if (!customName.trim()) return;
    const actives = customActive
      .split(/[,;]+/)
      .map(s => s.trim())
      .filter(Boolean);
    setSelectedProducts(prev => [
      ...prev,
      {
        id: `custom_${Date.now()}`,
        name: customName.trim(),
        brand: 'Sản phẩm cá nhân',
        category: 'skincare',
        activeIngredients: actives,
      },
    ]);
    setCustomName('');
    setCustomActive('');
  };

  const handleImportFromShelf = () => {
    const prefilled: SelectedImportProduct[] = shelfProducts.slice(0, 8).map(p => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      category: p.stepType || p.category || 'skincare',
      activeIngredients: p.activeIngredients || [],
      image: p.image,
    }));
    setSelectedProducts(prefilled);
    setStep('select');
  };

  const handleScanProductPhoto = async (source: 'camera' | 'library') => {
    setScanProductError(null);
    try {
      let pickerResult: ImagePicker.ImagePickerResult;

      if (source === 'camera' && Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setScanProductError('Vui lòng cấp quyền Camera hoặc chọn ảnh nhãn sản phẩm từ thư viện.');
          return;
        }
        pickerResult = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 0.85,
          base64: true,
        });
      } else {
        if (Platform.OS !== 'web') {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) {
            setScanProductError('Vui lòng cấp quyền Thư viện ảnh để chọn ảnh sản phẩm.');
            return;
          }
        }
        pickerResult = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 0.85,
          base64: true,
        });
      }

      if (pickerResult.canceled || !pickerResult.assets?.[0]) {
        return;
      }

      const asset = pickerResult.assets[0];
      let base64Data = asset.base64 || '';

      // On Web, extract base64 from data URI or blob URI if picker didn't populate asset.base64
      if (!base64Data && Platform.OS === 'web' && asset.uri) {
        if (asset.uri.startsWith('data:image/')) {
          base64Data = asset.uri.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/i, '');
        } else {
          const blob = await fetch(asset.uri).then(r => r.blob());
          base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const res = typeof reader.result === 'string' ? reader.result : '';
              resolve(res.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/i, ''));
            };
            reader.onerror = () => reject(new Error('Không đọc được dữ liệu ảnh sản phẩm.'));
            reader.readAsDataURL(blob);
          });
        }
      }

      if (!base64Data) {
        setScanProductError('Không lấy được dữ liệu ảnh rõ nét. Vui lòng thử chụp/chọn ảnh khác.');
        return;
      }

      setScanningProduct(true);
      const scanned = await analyzeProductIngredientsWithAI({
        productName: 'Sản phẩm quét từ ảnh',
        brand: 'Dược mỹ phẩm',
        base64Image: base64Data,
        mimeType: asset.mimeType || 'image/jpeg',
        userProfile: user,
      });

      const actives = Array.from(
        new Set([
          ...(scanned.beneficialActives || []),
          ...(scanned.cautionIngredients || []),
          ...(scanned.parsedIngredients || []).slice(0, 6).map(i => i.name),
        ])
      ).filter(Boolean);

      const newScannedProduct: SelectedImportProduct = {
        id: `scan_prod_${Date.now()}`,
        name: scanned.productName || 'Sản phẩm đã quét AI',
        brand: scanned.brand || 'Dược mỹ phẩm',
        category: 'skincare',
        activeIngredients: actives,
      };

      setSelectedProducts(prev => {
        const exists = prev.some(
          p => p.name.toLowerCase() === newScannedProduct.name.toLowerCase()
        );
        return exists ? prev : [newScannedProduct, ...prev];
      });
      setScanNotice(`Đã quét & thêm "${newScannedProduct.name}" (${actives.length} hoạt chất)`);
      setStep('select');
    } catch (err: any) {
      setScanProductError(
        err?.message || 'Không thể nhận diện nhãn sản phẩm từ ảnh này. Hãy thử chụp rõ hơn.'
      );
    } finally {
      setScanningProduct(false);
    }
  };

  const runAiAnalysis = async () => {
    if (selectedProducts.length === 0) return;
    setStep('analysis');
    setLoadingAi(true);
    setAiError(null);
    setAnalysis(null);
    try {
      const res = await analyzeImportedRoutineWithAI({
        products: selectedProducts,
        userProfile: user,
      });
      setAnalysis(res);
      const slotMap: Record<string, 'morning' | 'night' | 'both'> = {};
      for (const item of res.items) {
        slotMap[item.productName] = item.recommendedSlot;
      }
      setEditableSlots(slotMap);
    } catch (err: any) {
      setAiError(
        err?.message ||
          'Không thể phân tích xung đột chu trình lúc này. Vui lòng kiểm tra mạng và thử lại.'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  const cycleSlot = (productName: string) => {
    setEditableSlots(prev => {
      const cur = prev[productName] || 'both';
      const next: 'morning' | 'night' | 'both' =
        cur === 'morning' ? 'night' : cur === 'night' ? 'both' : 'morning';
      return { ...prev, [productName]: next };
    });
  };

  const handleConfirmSchedule = () => {
    if (!analysis) return;
    const morningSteps: RoutineStep[] = [];
    const nightSteps: RoutineStep[] = [];

    analysis.items.forEach((item, idx) => {
      const slot = editableSlots[item.productName] || item.recommendedSlot;
      const matched = selectedProducts.find(
        p => p.name.toLowerCase() === item.productName.toLowerCase()
      );
      const baseStep: Omit<RoutineStep, 'id' | 'order'> = {
        name: matched?.category || 'Dưỡng da',
        category: matched?.category || 'skincare',
        completed: false,
        durationMinutes: 2,
        productName: item.productName,
        productBrand: matched?.brand,
        productImage: matched?.image,
        description: item.feedback,
      };
      if (slot === 'morning' || slot === 'both') {
        morningSteps.push({
          ...baseStep,
          id: `imp_am_${Date.now()}_${idx}`,
          order: morningSteps.length + 1,
        });
      }
      if (slot === 'night' || slot === 'both') {
        nightSteps.push({
          ...baseStep,
          id: `imp_pm_${Date.now()}_${idx}`,
          order: nightSteps.length + 1,
        });
      }
    });

    if (morningSteps.length > 0) saveCustomRoutine('morning', morningSteps);
    if (nightSteps.length > 0) saveCustomRoutine('night', nightSteps);
    setShowSchedulePopup(false);
    onApplied?.('Đã áp dụng lịch chu trình Sáng / Tối tối ưu từ AI!');
    resetAndClose();
  };

  const statusMeta = (status: 'safe' | 'caution' | 'conflict') => {
    if (status === 'conflict') {
      return {
        label: 'Xung đột',
        bg: colors.status.errorBg,
        fg: colors.status.errorDark,
        icon: 'warning-outline' as const,
      };
    }
    if (status === 'caution') {
      return {
        label: 'Lưu ý',
        bg: colors.status.warningBg,
        fg: colors.status.warningDark,
        icon: 'alert-circle-outline' as const,
      };
    }
    return {
      label: 'Tương thích',
      bg: colors.softMint,
      fg: colors.teal,
      icon: 'checkmark-circle-outline' as const,
    };
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={resetAndClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title={
            step === 'start'
              ? 'Nhập chu trình'
              : step === 'scan_product'
              ? 'Quét sản phẩm'
              : step === 'select'
              ? 'Thêm sản phẩm'
              : 'Phân tích AI'
          }
          subtitle={
            step === 'start'
              ? 'Bước 1/3 · Chọn cách nhập'
              : step === 'scan_product'
              ? 'Chụp nhãn bao bì hoặc tải ảnh thành phần'
              : step === 'select'
              ? `Bước 2/3 · Đã chọn ${selectedProducts.length} sản phẩm`
              : `Bước 3/3 · Soi xung đột hoạt chất (OpenAI ${getOpenAiModel()})`
          }
          onBack={() => {
            if (step === 'analysis') setStep('select');
            else if (step === 'select' || step === 'scan_product') setStep('start');
            else resetAndClose();
          }}
        />

        {/* STEP 1: Import Routine Start (Figma 45:300) */}
        {step === 'start' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.stepPill}>
              <Text style={styles.stepPillText}>Bước 1/3 · Nhập sản phẩm</Text>
            </View>
            <Text style={styles.heroTitle}>Cho AI biết bạn đang dùng sản phẩm gì</Text>
            <Text style={styles.heroSubtitle}>
              Giúp AI hiểu chu trình hiện tại của bạn bằng cách thêm sản phẩm. Hệ thống sẽ phát hiện xung đột hoạt chất và tối ưu khung giờ Sáng / Tối.
            </Text>

            <View style={styles.methodGrid}>
              <TouchableOpacity
                style={styles.methodCardPrimary}
                onPress={() => {
                  setScanProductError(null);
                  setStep('scan_product');
                }}
                activeOpacity={0.85}
              >
                <View style={styles.methodIconCircle}>
                  <Ionicons name="camera-outline" size={26} color={colors.teal} />
                </View>
                <Text style={styles.methodTitle}>Quét sản phẩm</Text>
                <Text style={styles.methodDesc}>
                  Chụp bao bì hoặc tải ảnh bảng thành phần để AI tự động nhận diện sản phẩm & hoạt chất vào chu trình
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.methodCardSecondary}
                onPress={() => setStep('select')}
                activeOpacity={0.85}
              >
                <View style={styles.methodIconCircle}>
                  <Ionicons name="search-outline" size={26} color={colors.teal} />
                </View>
                <Text style={styles.methodTitle}>Nhập thủ công & Tìm kiếm</Text>
                <Text style={styles.methodDesc}>
                  Chọn nhanh từ danh mục dược mỹ phẩm chuẩn hóa hoặc gõ tên sản phẩm bạn đang dùng
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.methodCardSecondary}
                onPress={handleImportFromShelf}
                activeOpacity={0.85}
              >
                <View style={[styles.methodIconCircle, { backgroundColor: colors.status.infoBg }]}>
                  <Ionicons name="cube-outline" size={26} color={colors.status.info} />
                </View>
                <Text style={styles.methodTitle}>Nạp từ Kệ mỹ phẩm ({shelfProducts.length})</Text>
                <Text style={styles.methodDesc}>
                  Tự động chọn các sản phẩm hiện có trên kệ của bạn để kiểm tra xung đột ngay
                </Text>
              </TouchableOpacity>
            </View>

            <Card style={styles.tipCard}>
              <View style={styles.tipRow}>
                <Ionicons name="bulb-outline" size={18} color={colors.teal} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.tipTitle}>Mẹo nhanh</Text>
                  <Text style={styles.tipDesc}>
                    Quét nhãn bao bì hoặc thêm đủ sản phẩm có hoạt chất mạnh như Retinol, BHA, AHA, Vitamin C, Niacinamide để AI phát hiện chính xác xung đột.
                  </Text>
                </View>
              </View>
            </Card>

            <Card style={styles.privacyCard}>
              <View style={styles.tipRow}>
                <Ionicons name="shield-checkmark-outline" size={18} color={colors.status.success} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.tipTitle}>An toàn & Riêng tư</Text>
                  <Text style={styles.tipDesc}>
                    Dữ liệu chu trình của bạn được bảo vệ theo tài khoản cá nhân trên Supabase.
                  </Text>
                </View>
              </View>
            </Card>
          </ScrollView>
        )}

        {/* STEP 1B: AI Product Label Scanner */}
        {step === 'scan_product' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <Card style={styles.scanHeroCard}>
              <View style={styles.scanHeroIconCircle}>
                <Ionicons name="scan-outline" size={34} color={colors.teal} />
              </View>
              <Text style={styles.scanHeroTitle}>Quét nhãn bao bì hoặc bảng thành phần</Text>
              <Text style={styles.scanHeroSub}>
                Chụp mặt trước sản phẩm hoặc mặt sau bảng thành phần INCI dưới ánh sáng rõ. AI ({getOpenAiModel()}) sẽ tự động đọc tên, hãng và hoạt chất chính để thêm vào chu trình.
              </Text>

              {scanningProduct ? (
                <View style={styles.scanningBox}>
                  <ActivityIndicator size="large" color={colors.teal} />
                  <Text style={styles.scanningTitle}>AI đang đọc nhãn & tách hoạt chất...</Text>
                  <Text style={styles.scanningSub}>Vui lòng đợi trong giây lát</Text>
                </View>
              ) : (
                <View style={styles.scanBtnGroup}>
                  {Platform.OS !== 'web' && (
                    <Button
                      title="Chụp ảnh sản phẩm bằng Camera"
                      size="lg"
                      onPress={() => handleScanProductPhoto('camera')}
                    />
                  )}
                  <TouchableOpacity
                    style={Platform.OS === 'web' ? styles.scanPrimaryBtn : styles.scanSecondaryBtn}
                    onPress={() => handleScanProductPhoto('library')}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name="images-outline"
                      size={18}
                      color={Platform.OS === 'web' ? '#FFFFFF' : colors.teal}
                    />
                    <Text
                      style={
                        Platform.OS === 'web' ? styles.scanPrimaryBtnText : styles.scanSecondaryBtnText
                      }
                    >
                      {Platform.OS === 'web'
                        ? 'Chọn ảnh sản phẩm từ máy tính'
                        : 'Chọn ảnh sản phẩm từ thư viện'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {scanProductError && (
                <View style={styles.scanErrorBox}>
                  <Ionicons name="alert-circle" size={16} color={colors.status.error} />
                  <Text style={styles.scanErrorText}>{scanProductError}</Text>
                </View>
              )}
            </Card>

            <TouchableOpacity
              style={styles.switchManualLink}
              onPress={() => setStep('select')}
              activeOpacity={0.75}
            >
              <Text style={styles.switchManualText}>
                Hoặc chuyển sang tìm kiếm / nhập tên sản phẩm thủ công →
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {/* STEP 2: Manual Input / Search (Figma 45:396) */}
        {step === 'select' && (
          <View style={{ flex: 1 }}>
            <ScrollView
              contentContainerStyle={[styles.scrollContent, { paddingBottom: 110 }]}
              showsVerticalScrollIndicator={false}
            >
              {scanNotice && (
                <View style={styles.scanSuccessBanner}>
                  <Ionicons name="checkmark-circle" size={18} color={colors.teal} />
                  <Text style={styles.scanSuccessText}>{scanNotice}</Text>
                  <TouchableOpacity onPress={() => setStep('scan_product')} activeOpacity={0.75}>
                    <Text style={styles.scanMoreText}>Quét thêm</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Search Box */}
              <View style={styles.searchBar}>
                <Ionicons name="search-outline" size={18} color={colors.text.light} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Tìm kiếm sản phẩm dưỡng da, hoạt chất..."
                  placeholderTextColor={colors.text.placeholder}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {Boolean(searchQuery) && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={16} color={colors.text.light} />
                  </TouchableOpacity>
                )}
              </View>

              {/* Quick Custom Input Box */}
              <Card style={styles.customBox}>
                <Text style={styles.customBoxTitle}>Hoặc thêm nhanh sản phẩm ngoài danh mục</Text>
                <TextInput
                  style={styles.customInput}
                  placeholder="Tên sản phẩm (VD: Obagi Retinol 0.5%)"
                  placeholderTextColor={colors.text.light}
                  value={customName}
                  onChangeText={setCustomName}
                />
                <View style={styles.customRow}>
                  <TextInput
                    style={[styles.customInput, { flex: 1, marginBottom: 0 }]}
                    placeholder="Hoạt chất chính (VD: Retinol, BHA 2%)"
                    placeholderTextColor={colors.text.light}
                    value={customActive}
                    onChangeText={setCustomActive}
                  />
                  <TouchableOpacity
                    style={styles.customAddBtn}
                    onPress={handleAddCustomProduct}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="add" size={20} color={colors.text.slateDark} />
                  </TouchableOpacity>
                </View>
              </Card>

              {/* Popular Ingredients Quick Filter */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.ingFilterRow}
              >
                {ingredients.slice(0, 8).map(ing => (
                  <TouchableOpacity
                    key={ing.id}
                    style={styles.ingChip}
                    onPress={() => setSearchQuery(ing.name)}
                  >
                    <Text style={styles.ingChipText}>{ing.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={styles.listHeaderRow}>
                <Text style={styles.listHeaderTitle}>Sản phẩm trong danh mục</Text>
                <Text style={styles.listHeaderCount}>{searchableProducts.length} kết quả</Text>
              </View>

              {searchableProducts.length === 0 ? (
                <View style={styles.emptySearchBox}>
                  <Ionicons name="search-outline" size={28} color={colors.text.light} />
                  <Text style={styles.emptySearchText}>
                    Không tìm thấy sản phẩm khớp &ldquo;{searchQuery}&rdquo;. Bạn có thể gõ tên vào ô &ldquo;Thêm nhanh sản phẩm ngoài danh mục&rdquo; ở trên.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {searchableProducts.map(prod => {
                    const isPicked = selectedProducts.some(
                      s => s.name.toLowerCase() === prod.name.toLowerCase()
                    );
                    return (
                      <TouchableOpacity
                        key={prod.id}
                        style={[styles.prodPickCard, isPicked && styles.prodPickCardActive]}
                        onPress={() => toggleProduct(prod)}
                        activeOpacity={0.8}
                      >
                        <ProductImage
                          imageUri={prod.image}
                          productName={prod.name}
                          brand={prod.brand}
                          category={prod.category}
                          width={46}
                          height={46}
                          borderRadius={10}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.prodPickName} numberOfLines={1}>
                            {prod.name}
                          </Text>
                          <Text style={styles.prodPickSub} numberOfLines={1}>
                            {prod.brand}
                            {prod.activeIngredients?.length
                              ? ` · ${prod.activeIngredients.slice(0, 2).join(', ')}`
                              : ''}
                          </Text>
                        </View>
                        <View style={[styles.checkBox, isPicked && styles.checkBoxActive]}>
                          {isPicked && (
                            <Ionicons name="checkmark" size={14} color={colors.text.slateDark} />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </ScrollView>

            {/* Sticky Footer Bar */}
            <View style={styles.stickyFooter}>
              <View style={styles.stickyFooterTop}>
                <Text style={styles.stickyCountText}>
                  Đã chọn {selectedProducts.length} sản phẩm
                </Text>
                {selectedProducts.length > 0 && (
                  <TouchableOpacity onPress={() => setSelectedProducts([])}>
                    <Text style={styles.clearAllText}>Xóa tất cả</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Button
                title="Phân tích xung đột bằng AI"
                size="lg"
                disabled={selectedProducts.length === 0}
                onPress={runAiAnalysis}
              />
            </View>
          </View>
        )}

        {/* STEP 3: AI Routine Analysis (Figma 45:558) */}
        {step === 'analysis' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {loadingAi ? (
              <Card style={styles.loadingCard}>
                <ActivityIndicator size="large" color={colors.teal} />
                <Text style={styles.loadingTitle}>AI đang kiểm tra xung đột hoạt chất...</Text>
                <Text style={styles.loadingSub}>
                  Đang đối chiếu {selectedProducts.length} sản phẩm theo độ pH, nồng độ và loại da {user.skinType}
                </Text>
              </Card>
            ) : aiError ? (
              <Card style={styles.errorCard}>
                <Ionicons name="alert-circle" size={32} color={colors.status.error} />
                <Text style={styles.errorTitle}>Không thể hoàn tất phân tích AI</Text>
                <Text style={styles.errorMsg}>{aiError}</Text>
                <Button
                  title="Thử phân tích lại"
                  size="md"
                  onPress={runAiAnalysis}
                  style={{ width: '100%' }}
                />
              </Card>
            ) : analysis ? (
              <>
                {/* Score & Issue KPI Card */}
                <Card style={styles.analysisHeroCard}>
                  <Text style={styles.analysisSectionLbl}>Đánh giá tổng thể</Text>
                  <Text style={styles.analysisSummary}>{analysis.summary}</Text>

                  <View style={styles.kpiPair}>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiLabel}>Điểm chu trình</Text>
                      <Text style={[styles.kpiValue, { color: colors.teal }]}>
                        {analysis.scoreOutOf10.toFixed(1)}/10
                      </Text>
                    </View>
                    <View style={styles.kpiBox}>
                      <Text style={styles.kpiLabel}>Vấn đề phát hiện</Text>
                      <Text
                        style={[
                          styles.kpiValue,
                          {
                            color:
                              analysis.issueCount > 0
                                ? colors.status.errorDark
                                : colors.status.success,
                          },
                        ]}
                      >
                        {analysis.issueCount}
                      </Text>
                    </View>
                  </View>
                </Card>

                {/* Missing Essentials */}
                {analysis.missingEssentials.length > 0 && (
                  <Card style={styles.missingCard}>
                    <View style={styles.missingHeader}>
                      <Ionicons name="alert-circle-outline" size={18} color={colors.status.warningDark} />
                      <Text style={styles.missingTitle}>Sản phẩm thiết yếu còn thiếu</Text>
                    </View>
                    {analysis.missingEssentials.map((m, idx) => (
                      <Text key={idx} style={styles.missingItem}>
                        • {m}
                      </Text>
                    ))}
                  </Card>
                )}

                {/* Per-Product Analysis Items */}
                <Text style={styles.listHeaderTitle}>Sản phẩm của bạn ({analysis.items.length})</Text>
                <View style={{ gap: 10 }}>
                  {analysis.items.map((item, idx) => {
                    const meta = statusMeta(item.status);
                    return (
                      <Card key={`${item.productName}_${idx}`} style={styles.resultItemCard}>
                        <View style={styles.resultItemTop}>
                          <Text style={styles.resultItemName} numberOfLines={2}>
                            {item.productName}
                          </Text>
                          <View style={styles.slotBadge}>
                            <Text style={styles.slotBadgeText}>
                              {SLOT_LABELS[item.recommendedSlot]}
                            </Text>
                          </View>
                        </View>

                        <View style={[styles.verdictPill, { backgroundColor: meta.bg }]}>
                          <Ionicons name={meta.icon} size={14} color={meta.fg} />
                          <Text style={[styles.verdictPillText, { color: meta.fg }]}>
                            {meta.label}
                          </Text>
                        </View>

                        <Text style={styles.resultFeedback}>{item.feedback}</Text>
                      </Card>
                    );
                  })}
                </View>

                <Button
                  title="Xem lại & Xây dựng chu trình"
                  size="lg"
                  onPress={() => setShowSchedulePopup(true)}
                  style={{ marginTop: 8 }}
                />
              </>
            ) : null}
          </ScrollView>
        )}

        {/* STEP 4 POPUP: Review Schedule Popup (Figma 389:433) */}
        <Modal
          visible={showSchedulePopup}
          transparent
          animationType="fade"
          onRequestClose={() => setShowSchedulePopup(false)}
        >
          <View style={styles.popupBackdrop}>
            <View style={styles.popupCard}>
              <Text style={styles.popupTitle}>Xem lại lịch trình</Text>
              <Text style={styles.popupSub}>
                AI đã tối ưu thời gian. Chạm vào nhãn buổi để điều chỉnh trước khi áp dụng.
              </Text>

              <ScrollView style={styles.popupList} showsVerticalScrollIndicator={false}>
                {(analysis?.items || []).map((item, idx) => {
                  const slot = editableSlots[item.productName] || item.recommendedSlot;
                  return (
                    <View key={`sched_${idx}`} style={styles.schedRow}>
                      <Text style={styles.schedName} numberOfLines={2}>
                        {item.productName}
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.schedSlotBtn,
                          slot === 'morning' && { backgroundColor: colors.status.warningBg },
                          slot === 'night' && { backgroundColor: colors.status.purpleBg },
                          slot === 'both' && { backgroundColor: colors.softMint },
                        ]}
                        onPress={() => cycleSlot(item.productName)}
                      >
                        <Ionicons
                          name={
                            slot === 'morning'
                              ? 'sunny-outline'
                              : slot === 'night'
                              ? 'moon-outline'
                              : 'sync-outline'
                          }
                          size={14}
                          color={
                            slot === 'morning'
                              ? colors.status.warningDark
                              : slot === 'night'
                              ? colors.status.purple
                              : colors.teal
                          }
                        />
                        <Text
                          style={[
                            styles.schedSlotText,
                            {
                              color:
                                slot === 'morning'
                                  ? colors.status.warningDark
                                  : slot === 'night'
                                  ? colors.status.purple
                                  : colors.teal,
                            },
                          ]}
                        >
                          {SLOT_LABELS[slot]}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>

              <View style={styles.popupBtnRow}>
                <TouchableOpacity
                  style={styles.popupCancelBtn}
                  onPress={() => setShowSchedulePopup(false)}
                >
                  <Text style={styles.popupCancelText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.popupConfirmBtn}
                  onPress={handleConfirmSchedule}
                >
                  <Text style={styles.popupConfirmText}>Xác nhận</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
  stepPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.softMint,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
  },
  stepPillText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  heroTitle: {
    fontSize: typography.size.xxl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 32,
  },
  heroSubtitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 21,
  },
  methodGrid: {
    gap: 12,
    marginTop: 4,
  },
  methodCardPrimary: {
    backgroundColor: colors.mintTint,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    borderColor: colors.primary,
    padding: spacing.lg,
    gap: 8,
  },
  methodCardSecondary: {
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.slate,
    padding: spacing.lg,
    gap: 8,
  },
  methodIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  methodDesc: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  tipCard: {
    padding: spacing.md,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border.slate,
  },
  privacyCard: {
    padding: spacing.md,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.mintBorderStrong,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  tipTitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 2,
  },
  tipDesc: {
    fontSize: 12,
    color: colors.text.slate,
    lineHeight: 18,
  },
  scanHeroCard: {
    padding: spacing.lg,
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
  },
  scanHeroIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanHeroTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    textAlign: 'center',
  },
  scanHeroSub: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 19,
  },
  scanningBox: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  scanningTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  scanningSub: {
    fontSize: 12,
    color: colors.text.subtle,
  },
  scanBtnGroup: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  scanPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
  },
  scanPrimaryBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
  scanSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: borderRadius.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.primary,
    paddingHorizontal: 16,
  },
  scanSecondaryBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.teal,
  },
  scanErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.status.errorBg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: borderRadius.md,
    width: '100%',
  },
  scanErrorText: {
    flex: 1,
    fontSize: 12,
    color: colors.status.errorDark,
    lineHeight: 17,
  },
  switchManualLink: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  switchManualText: {
    fontSize: 13,
    fontWeight: typography.weight.semibold,
    color: colors.teal,
  },
  scanSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.softMint,
    borderWidth: 1,
    borderColor: colors.mintBorderStrong,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  scanSuccessText: {
    flex: 1,
    fontSize: 12,
    fontWeight: typography.weight.semibold,
    color: colors.tealDark,
  },
  scanMoreText: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    color: colors.teal,
    textDecorationLine: 'underline',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.primary,
  },
  customBox: {
    padding: 12,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 8,
  },
  customBoxTitle: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.secondary,
  },
  customInput: {
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.border.medium,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.text.primary,
  },
  customRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  customAddBtn: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ingFilterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  ingChip: {
    backgroundColor: colors.softMint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  ingChipText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.semibold,
    color: colors.teal,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listHeaderTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  listHeaderCount: {
    fontSize: 12,
    color: colors.text.subtle,
  },
  emptySearchBox: {
    alignItems: 'center',
    padding: 24,
    gap: 8,
    backgroundColor: colors.canvas,
    borderRadius: borderRadius.md,
  },
  emptySearchText: {
    fontSize: 12.5,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 19,
  },
  prodPickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.border.slate,
  },
  prodPickCardActive: {
    backgroundColor: colors.mintTint,
    borderColor: colors.primary,
  },
  prodPickName: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  prodPickSub: {
    fontSize: 11.5,
    color: colors.text.subtle,
    marginTop: 2,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background.white,
    borderTopWidth: 1,
    borderTopColor: colors.border.slate,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 10,
    paddingBottom: 16,
    gap: 8,
  },
  stickyFooterTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stickyCountText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  clearAllText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
    color: colors.status.error,
  },
  loadingCard: {
    padding: 32,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
    backgroundColor: colors.mintTint,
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
  errorMsg: {
    fontSize: 12.5,
    color: colors.text.body,
    textAlign: 'center',
    lineHeight: 19,
  },
  analysisHeroCard: {
    padding: spacing.lg,
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
    gap: 10,
  },
  analysisSectionLbl: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  analysisSummary: {
    fontSize: 13.5,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  kpiPair: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  kpiLabel: {
    fontSize: 11.5,
    color: colors.text.subtle,
  },
  kpiValue: {
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    marginTop: 2,
  },
  missingCard: {
    padding: 14,
    backgroundColor: colors.status.warningSoft,
    borderWidth: 1,
    borderColor: colors.status.warningBorder,
    gap: 6,
  },
  missingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  missingTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.status.warningDark,
  },
  missingItem: {
    fontSize: 12.5,
    color: colors.text.body,
    lineHeight: 18,
  },
  resultItemCard: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border.slate,
    gap: 8,
  },
  resultItemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultItemName: {
    flex: 1,
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  slotBadge: {
    backgroundColor: colors.background.subtle,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  slotBadgeText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.secondary,
  },
  verdictPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  verdictPillText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  resultFeedback: {
    fontSize: 12.5,
    color: colors.text.slate,
    lineHeight: 19,
  },
  popupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  popupCard: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '80%',
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.xl,
    padding: 20,
    gap: 12,
  },
  popupTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  popupSub: {
    fontSize: 12.5,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  popupList: {
    maxHeight: 280,
  },
  schedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  schedName: {
    flex: 1,
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.primary,
  },
  schedSlotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  schedSlotText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  popupBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  popupCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.medium,
    alignItems: 'center',
  },
  popupCancelText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.secondary,
  },
  popupConfirmBtn: {
    flex: 1.3,
    paddingVertical: 12,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  popupConfirmText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.slateDark,
  },
});
