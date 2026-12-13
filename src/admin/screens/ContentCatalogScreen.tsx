import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import {
  IconEdit,
  IconEye,
  IconEyeOff,
  IconFlask,
} from '../components/AdminIcons';
import {
  AdminButton,
  AdminCard,
  AdminModal,
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
} from '../components/AdminUI';
import {
  deleteCatalogProduct,
  deleteQuizOption,
  fetchContentCatalog,
  saveCatalogProduct,
  saveQuizOption,
  toggleCatalogProductActive,
  toggleQuizOptionActive,
} from '../services/adminService';
import { adminColors, adminFont, adminRadius, getSkinTypeStyle } from '../theme/adminTheme';
import {
  AdminCatalogProduct,
  AdminQuizOption,
  AdminSessionUser,
  CatalogCategory,
  QuizGroupKey,
} from '../types';
import { exportToCsv } from '../utils/csvExport';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

type ContentTab = 'quiz' | 'catalog' | 'routines' | 'ingredients';
type CatalogFilter = 'all' | 'skincare' | 'sunscreen' | 'routine';

const QUIZ_GROUPS: { key: QuizGroupKey; title: string }[] = [
  { key: 'skin_type', title: 'Loại da' },
  { key: 'main_concern', title: 'Vấn đề chính' },
  { key: 'sensitivity', title: 'Độ nhạy cảm' },
  { key: 'lifestyle', title: 'Lối sống' },
  { key: 'goals', title: 'Mục tiêu' },
];

const ROUTINE_TEMPLATES = [
  {
    id: 'rt-oily',
    title: 'Chu trình Sáng & Tối · Da dầu & Lỗ chân lông to',
    skinType: 'Da dầu',
    stepsMorning: [
      'Sữa rửa mặt tạo bọt dịu nhẹ',
      'Serum Niacinamide 10%',
      'Gel dưỡng ẩm không dầu',
      'Kem chống nắng SPF 50+',
    ],
    stepsEvening: [
      'Nước tẩy trang Micellar',
      'Sữa rửa mặt làm sạch sâu',
      'BHA 2% (T2-T5)',
      'Kem phục hồi B5',
    ],
  },
  {
    id: 'rt-dry',
    title: 'Chu trình Phục hồi màng ẩm · Da khô & Nhạy cảm',
    skinType: 'Da khô / Nhạy cảm',
    stepsMorning: [
      'Sữa rửa mặt Ceramide không bọt',
      'Toner cấp ẩm không hương liệu',
      'Ampoule Rau má',
      'Kem chống nắng phổ rộng',
    ],
    stepsEvening: [
      'Tẩy trang dịu nhẹ',
      'Sữa rửa mặt cấp ẩm',
      'Serum Hyaluronic Acid',
      'Kem dưỡng phục hồi Ceramide',
    ],
  },
];

function getQuizBadgeStyle(title: string, idx: number): { bg: string; fg: string } {
  const known = getSkinTypeStyle(title);
  if (known.bg !== adminColors.surfaceMuted) return known;
  const fallbacks = [
    { bg: adminColors.infoBg, fg: adminColors.infoRoyal },
    { bg: adminColors.orangeBg, fg: adminColors.orangeDark },
    { bg: adminColors.purpleBg, fg: adminColors.purpleDark },
    { bg: adminColors.roseBg, fg: adminColors.roseDark },
    { bg: adminColors.successBg, fg: adminColors.successDeep },
  ];
  return fallbacks[idx % fallbacks.length];
}

export interface ContentCatalogScreenProps {
  sessionUser: AdminSessionUser;
  globalSearch: string;
  syncVersion?: number;
  onRegisterExporter: (fn: () => void) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ContentCatalogScreen: React.FC<ContentCatalogScreenProps> = ({
  sessionUser,
  globalSearch,
  syncVersion = 0,
  onRegisterExporter,
  onToast,
}) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 1120;

  const [activeTab, setActiveTab] = useState<ContentTab>('quiz');
  const [activeQuizGroup, setActiveQuizGroup] = useState<QuizGroupKey>('skin_type');
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('all');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [migrationRequired, setMigrationRequired] = useState(false);

  const [quizOptions, setQuizOptions] = useState<AdminQuizOption[]>([]);
  const [products, setProducts] = useState<AdminCatalogProduct[]>([]);

  // Quiz modal state
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<AdminQuizOption | null>(null);
  const [qCode, setQCode] = useState('');
  const [qTitle, setQTitle] = useState('');
  const [qDesc, setQDesc] = useState('');
  const [qOrder, setQOrder] = useState('1');
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Product modal state
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<AdminCatalogProduct | null>(null);
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pCategory, setPCategory] = useState<CatalogCategory>('skincare');
  const [pStep, setPStep] = useState('Làm sạch · Sáng & Tối');
  const [pPrice, setPPrice] = useState('350.000đ');
  const [pEwg, setPEwg] = useState('1');
  const [pIngredients, setPIngredients] = useState('');
  const [pSuitable, setPSuitable] = useState('Mọi loại da');
  const [savingProd, setSavingProd] = useState(false);
  const modalOpenRef = useRef(false);

  useEffect(() => {
    modalOpenRef.current = quizModalOpen || prodModalOpen;
  }, [quizModalOpen, prodModalOpen]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchContentCatalog();
    setQuizOptions(res.quizOptions);
    setProducts(res.products);
    setMigrationRequired(res.migrationRequired);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchContentCatalog().then(res => {
      if (cancelled) return;
      setQuizOptions(res.quizOptions);
      setProducts(res.products);
      setMigrationRequired(res.migrationRequired);
      setError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (syncVersion <= 0 || modalOpenRef.current) return;
    let cancelled = false;
    fetchContentCatalog().then(res => {
      if (cancelled || modalOpenRef.current) return;
      setQuizOptions(res.quizOptions);
      setProducts(res.products);
      setMigrationRequired(res.migrationRequired);
      setError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [syncVersion]);

  const q = globalSearch.trim().toLowerCase();

  const visibleQuizOptions = useMemo(() => {
    return quizOptions.filter(opt => {
      if (opt.groupKey !== activeQuizGroup) return false;
      if (!q) return true;
      return `${opt.title} ${opt.description} ${opt.code}`.toLowerCase().includes(q);
    });
  }, [quizOptions, activeQuizGroup, q]);

  const skincareCount = useMemo(
    () => products.filter(p => p.category === 'skincare').length,
    [products]
  );
  const sunscreenCount = useMemo(
    () => products.filter(p => p.category === 'sunscreen').length,
    [products]
  );

  const visibleProducts = useMemo(() => {
    return products.filter(p => {
      if (catalogFilter === 'skincare' && p.category !== 'skincare') return false;
      if (catalogFilter === 'sunscreen' && p.category !== 'sunscreen') return false;
      if (
        catalogFilter === 'routine' &&
        !p.stepType.toLowerCase().includes('sáng') &&
        !p.stepType.toLowerCase().includes('tối')
      ) {
        return false;
      }
      if (!q) return true;
      return `${p.name} ${p.brand} ${p.stepType} ${p.suitableFor} ${p.activeIngredients.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, catalogFilter, q]);

  const activeIngredientsSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        count: number;
        products: string[];
        minEwg: number;
        suitable: Set<string>;
        benefit: string;
      }
    >();
    const inferBenefit = (name: string): string => {
      const s = name.toLowerCase();
      if (s.includes('niacinamide') || s.includes('zinc')) return 'Kiềm dầu, thu nhỏ lỗ chân lông';
      if (s.includes('salicylic') || s.includes('bha')) return 'Làm sạch sâu, giảm mụn ẩn';
      if (s.includes('ceramide') || s.includes('panthenol') || s.includes('madecassoside'))
        return 'Phục hồi hàng rào bảo vệ da';
      if (s.includes('hyaluronic') || s.includes('glycerin') || s.includes('beta-glucan'))
        return 'Cấp ẩm sâu, giữ nước cho biểu bì';
      if (s.includes('centella')) return 'Làm dịu mẩn đỏ, kháng kích ứng';
      if (s.includes('mexoryl') || s.includes('airlicium')) return 'Chống tia UVA/UVB phổ rộng';
      return 'Hỗ trợ cân bằng và nuôi dưỡng da';
    };
    for (const p of products) {
      for (const ing of p.activeIngredients) {
        const key = ing.trim();
        if (!key) continue;
        const curr = map.get(key);
        if (curr) {
          curr.count += 1;
          curr.products.push(p.name);
          curr.minEwg = Math.min(curr.minEwg, p.ewgScore);
          if (p.suitableFor) curr.suitable.add(p.suitableFor);
        } else {
          map.set(key, {
            name: key,
            count: 1,
            products: [p.name],
            minEwg: p.ewgScore,
            suitable: new Set(p.suitableFor ? [p.suitableFor] : ['Mọi loại da']),
            benefit: inferBenefit(key),
          });
        }
      }
    }
    return Array.from(map.values())
      .map(v => ({ ...v, suitableText: Array.from(v.suitable).slice(0, 2).join(', ') }))
      .sort((a, b) => b.count - a.count);
  }, [products]);

  useEffect(() => {
    onRegisterExporter(() => {
      exportToCsv(
        `pureskin-danh-muc-san-pham-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          'Mã',
          'Tên sản phẩm',
          'Thương hiệu',
          'Danh mục',
          'Bước Routine',
          'An toàn EWG',
          'Giá tham khảo',
          'Hoạt chất',
          'Trạng thái',
        ],
        products.map(p => [
          p.code,
          p.name,
          p.brand,
          p.category,
          p.stepType,
          `EWG ${p.ewgScore}`,
          p.price,
          p.activeIngredients.join('; '),
          p.isActive ? 'Đang dùng' : 'Đang ẩn',
        ])
      );
      onToast('success', 'Đã xuất danh mục sản phẩm PureSkin (CSV UTF-8).');
    });
  }, [products, onRegisterExporter, onToast]);

  const openQuizModal = (option?: AdminQuizOption) => {
    if (option) {
      setEditingQuiz(option);
      setQCode(option.code);
      setQTitle(option.title);
      setQDesc(option.description);
      setQOrder(String(option.sortOrder));
    } else {
      setEditingQuiz(null);
      setQCode('');
      setQTitle('');
      setQDesc('');
      setQOrder(String(visibleQuizOptions.length + 1));
    }
    setQuizModalOpen(true);
  };

  const handleSaveQuiz = async () => {
    if (!qTitle.trim()) {
      onToast('error', 'Vui lòng nhập tiêu đề lựa chọn Quiz.');
      return;
    }
    setSavingQuiz(true);
    const res = await saveQuizOption(
      {
        id: editingQuiz?.id,
        groupKey: activeQuizGroup,
        code: qCode.trim() || `opt_${Date.now().toString().slice(-4)}`,
        title: qTitle,
        description: qDesc,
        sortOrder: Number(qOrder) || 1,
        isActive: editingQuiz ? editingQuiz.isActive : true,
      },
      sessionUser.name
    );
    setSavingQuiz(false);
    if (!res.success) {
      onToast('error', res.error || 'Không thể lưu lựa chọn Quiz.');
      return;
    }
    setQuizModalOpen(false);
    onToast('success', editingQuiz ? 'Đã cập nhật lựa chọn Quiz.' : 'Đã thêm lựa chọn Quiz mới.');
    loadData();
  };

  const handleToggleQuiz = async (opt: AdminQuizOption) => {
    const res = await toggleQuizOptionActive(opt, sessionUser.name);
    if (!res.success) {
      onToast('error', res.error || 'Không thể cập nhật trạng thái.');
      return;
    }
    onToast('success', `${opt.isActive ? 'Đã ẩn' : 'Đã hiển thị'} lựa chọn "${opt.title}".`);
    loadData();
  };

  const handleDeleteQuiz = async (opt: AdminQuizOption) => {
    const res = await deleteQuizOption(opt, sessionUser.name);
    if (!res.success) {
      onToast('error', res.error || 'Không thể xóa lựa chọn Quiz.');
      return;
    }
    setQuizModalOpen(false);
    onToast('info', `Đã xóa lựa chọn "${opt.title}".`);
    loadData();
  };

  const openProdModal = (prod?: AdminCatalogProduct) => {
    if (prod) {
      setEditingProd(prod);
      setPCode(prod.code);
      setPName(prod.name);
      setPBrand(prod.brand);
      setPCategory(prod.category);
      setPStep(prod.stepType);
      setPPrice(prod.price);
      setPEwg(String(prod.ewgScore));
      setPIngredients(prod.activeIngredients.join(', '));
      setPSuitable(prod.suitableFor);
    } else {
      setEditingProd(null);
      setPCode(`p${products.length + 1}`);
      setPName('');
      setPBrand('');
      setPCategory('skincare');
      setPStep('Làm sạch · Sáng & Tối');
      setPPrice('350.000đ');
      setPEwg('1');
      setPIngredients('');
      setPSuitable('Mọi loại da');
    }
    setProdModalOpen(true);
  };

  const handleSaveProd = async () => {
    if (!pName.trim() || !pBrand.trim()) {
      onToast('error', 'Vui lòng nhập tên sản phẩm và thương hiệu.');
      return;
    }
    setSavingProd(true);
    const res = await saveCatalogProduct(
      {
        id: editingProd?.id,
        code: pCode,
        name: pName,
        brand: pBrand,
        category: pCategory,
        stepType: pStep,
        price: pPrice,
        ewgScore: Number(pEwg) || 1,
        activeIngredients: pIngredients
          .split(',')
          .map(s => s.trim())
          .filter(Boolean),
        suitableFor: pSuitable,
        isActive: editingProd ? editingProd.isActive : true,
      },
      sessionUser.name
    );
    setSavingProd(false);
    if (!res.success) {
      onToast('error', res.error || 'Không thể lưu sản phẩm.');
      return;
    }
    setProdModalOpen(false);
    onToast('success', editingProd ? 'Đã cập nhật sản phẩm.' : 'Đã thêm sản phẩm mới vào danh mục.');
    loadData();
  };

  const handleToggleProd = async (prod: AdminCatalogProduct) => {
    const res = await toggleCatalogProductActive(prod, sessionUser.name);
    if (!res.success) {
      onToast('error', res.error || 'Không thể đổi trạng thái hiển thị.');
      return;
    }
    onToast('success', `${prod.isActive ? 'Đã ẩn' : 'Đã mở hiển thị'} "${prod.name}".`);
    loadData();
  };

  const handleDeleteProd = async (prod: AdminCatalogProduct) => {
    const res = await deleteCatalogProduct(prod, sessionUser.name);
    if (!res.success) {
      onToast('error', res.error || 'Không thể xóa sản phẩm.');
      return;
    }
    setProdModalOpen(false);
    onToast('info', `Đã xóa sản phẩm "${prod.name}".`);
    loadData();
  };

  const renderCatalogBlock = () => (
    <AdminCard style={{ padding: 0, overflow: 'hidden' }}>
      <View style={styles.catalogHeader}>
        <Text style={styles.sectionTitle}>Danh mục Sản phẩm & Liệu trình gợi ý</Text>

        <View style={styles.catalogFiltersRow}>
          {(
            [
              { key: 'all', label: `Tất cả (${products.length})` },
              { key: 'skincare', label: `Skincare (${skincareCount})` },
              { key: 'sunscreen', label: `Sunscreen (${sunscreenCount})` },
              { key: 'routine', label: 'Routine Sáng/Tối' },
            ] as const
          ).map(f => {
            const active = catalogFilter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setCatalogFilter(f.key)}
                style={[styles.filterPill, active && styles.filterPillMintActive, webPointer]}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    active && styles.filterPillMintActiveText,
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
          <View style={styles.filterDivider} />
          <AdminButton
            label="+ Thêm sản phẩm"
            variant="mintOutline"
            size="sm"
            disabled={migrationRequired}
            onPress={() => openProdModal()}
          />
        </View>
      </View>

      <View style={styles.tableHeader}>
        <Text style={[styles.th, { flex: 2.1 }]}>SẢN PHẨM & THƯƠNG HIỆU</Text>
        <Text style={[styles.th, { width: 108 }]}>DANH MỤC</Text>
        <Text style={[styles.th, { flex: 1.25 }]}>BƯỚC ROUTINE</Text>
        <Text style={[styles.th, { width: 132 }]}>AN TOÀN EWG</Text>
        <Text style={[styles.th, { width: 112 }]}>GIÁ THAM KHẢO</Text>
        <Text style={[styles.th, { width: 118 }]}>TRẠNG THÁI</Text>
        <Text style={[styles.th, { width: 146, textAlign: 'right' }]}>THAO TÁC</Text>
      </View>

      {loading ? (
        <View style={{ padding: 20, gap: 12 }}>
          {[0, 1, 2, 3].map(i => (
            <SkeletonBlock key={i} height={44} />
          ))}
        </View>
      ) : visibleProducts.length === 0 ? (
        <EmptyState
          title="Không có sản phẩm phù hợp"
          description="Thử chọn bộ lọc 'Tất cả' hoặc bấm 'Thêm sản phẩm' để thêm mới."
        />
      ) : (
        visibleProducts.map(p => {
          const isSun = p.category === 'sunscreen';
          const iconBg = isSun ? adminColors.orangeBg : adminColors.softMint;
          const iconCol = isSun ? adminColors.orangeDark : adminColors.teal;
          const catBg = isSun
            ? adminColors.orangeBg
            : p.category === 'makeup'
            ? adminColors.purpleBg
            : adminColors.softMint;
          const catFg = isSun
            ? adminColors.orangeDark
            : p.category === 'makeup'
            ? adminColors.purpleDark
            : adminColors.teal;

          return (
            <View key={p.id} style={styles.tr}>
              <View style={[styles.productCell, { flex: 2.1 }]}>
                <View style={[styles.productIconBox, { backgroundColor: iconBg }]}>
                  <IconFlask size={16} color={iconCol} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.cellBold} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.cellSub} numberOfLines={1}>
                    {p.brand}
                    {p.activeIngredients.length > 0
                      ? ` · ${p.activeIngredients.slice(0, 2).join(', ')}`
                      : ''}
                  </Text>
                </View>
              </View>

              <View style={{ width: 108 }}>
                <View style={[styles.catBadge, { backgroundColor: catBg }]}>
                  <Text style={[styles.catBadgeText, { color: catFg }]}>{p.category}</Text>
                </View>
              </View>

              <Text style={[styles.cellRegular, { flex: 1.25 }]} numberOfLines={1}>
                {p.stepType}
              </Text>

              <View style={{ width: 132 }}>
                <View
                  style={[
                    styles.ewgBadge,
                    {
                      backgroundColor:
                        p.ewgScore <= 2 ? adminColors.successBg : adminColors.warningBg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.ewgText,
                      {
                        color:
                          p.ewgScore <= 2 ? adminColors.successDark : adminColors.warningDark,
                      },
                    ]}
                  >
                    EWG {p.ewgScore} · {p.ewgScore <= 2 ? 'An toàn' : 'Lưu ý'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.cellBold, { width: 112 }]}>{p.price}</Text>

              <View style={{ width: 118 }}>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: p.isActive
                        ? adminColors.softMint
                        : adminColors.surfaceMuted,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.statusDotSm,
                      {
                        backgroundColor: p.isActive
                          ? adminColors.success
                          : adminColors.textLight,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: p.isActive ? adminColors.teal : adminColors.textSubtle },
                    ]}
                  >
                    {p.isActive ? 'Đang dùng' : 'Đang ẩn'}
                  </Text>
                </View>
              </View>

              <View style={styles.rowActionsCell}>
                <AdminButton
                  label="Sửa"
                  variant="secondary"
                  size="xs"
                  onPress={() => openProdModal(p)}
                  leftIcon={<IconEdit size={12} color={adminColors.teal} />}
                />
                <AdminButton
                  label={p.isActive ? 'Ẩn' : 'Hiện'}
                  variant={p.isActive ? 'secondary' : 'mintOutline'}
                  size="xs"
                  onPress={() => handleToggleProd(p)}
                />
              </View>
            </View>
          );
        })
      )}
    </AdminCard>
  );

  return (
    <View style={styles.page}>
      {error ? (
        <ErrorBanner
          tone={migrationRequired ? 'warning' : 'error'}
          message={error}
          onRetry={loadData}
        />
      ) : null}

      {/* Full-Width White Primary Tab Bar (1:1 Figma Screen 04) */}
      <View style={styles.fullTabBar}>
        {(
          [
            { key: 'quiz', label: 'Bộ câu hỏi Quiz (5 nhóm)' },
            { key: 'catalog', label: `Danh mục Sản phẩm (${products.length})` },
            { key: 'routines', label: `Mẫu Chu trình (${ROUTINE_TEMPLATES.length})` },
            {
              key: 'ingredients',
              label: `Thư viện Hoạt chất (${activeIngredientsSummary.length})`,
            },
          ] as const
        ).map(t => {
          const active = activeTab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={[styles.primaryTab, active && styles.primaryTabActive, webPointer]}
            >
              <Text style={[styles.primaryTabText, active && styles.primaryTabTextActive]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* DEFAULT TAB: BLOCK 1 (QUIZ 5-COL GRID) + BLOCK 2 (CATALOG TABLE) */}
      {activeTab === 'quiz' ? (
        <View style={{ gap: 18 }}>
          {/* Block 1: Bộ câu hỏi khảo sát da */}
          <AdminCard style={{ gap: 16 }}>
            <View style={styles.quizSectionHeader}>
              <Text style={styles.sectionTitle}>Bộ câu hỏi khảo sát da</Text>
              <AdminButton
                label="+ Thêm lựa chọn"
                variant="mintOutline"
                size="sm"
                disabled={migrationRequired}
                onPress={() => openQuizModal()}
              />
            </View>

            {/* Compact Group Pills (Active = #111827 dark pill white text) */}
            <View style={styles.groupPillRow}>
              {QUIZ_GROUPS.map(g => {
                const active = activeQuizGroup === g.key;
                const count = quizOptions.filter(o => o.groupKey === g.key).length;
                return (
                  <Pressable
                    key={g.key}
                    onPress={() => setActiveQuizGroup(g.key)}
                    style={[
                      styles.groupPill,
                      active && styles.groupPillDarkActive,
                      webPointer,
                    ]}
                  >
                    <Text
                      style={[
                        styles.groupPillText,
                        active && styles.groupPillTextActive,
                      ]}
                    >
                      {g.title} ({count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* 5-Column Minimalist Quiz Card Grid */}
            {loading ? (
              <View style={[styles.quizGridFallback]}>
                {[0, 1, 2, 3, 4].map(i => (
                  <View key={i} style={styles.quizCard}>
                    <SkeletonBlock width="45%" height={18} />
                    <SkeletonBlock width="70%" height={16} />
                    <SkeletonBlock width="90%" height={12} />
                  </View>
                ))}
              </View>
            ) : visibleQuizOptions.length === 0 ? (
              <EmptyState
                title="Chưa có lựa chọn nào trong nhóm này"
                description="Bấm '+ Thêm lựa chọn' để bổ sung vào bộ khảo sát PureSkin."
              />
            ) : (
              <View
                style={
                  Platform.OS === 'web'
                    ? ({
                        display: 'grid',
                        gridTemplateColumns: isWide
                          ? 'repeat(5, minmax(0, 1fr))'
                          : 'repeat(2, minmax(0, 1fr))',
                        gap: 14,
                      } as any)
                    : styles.quizGridFallback
                }
              >
                {visibleQuizOptions.map((opt, idx) => {
                  const pctStyle = getQuizBadgeStyle(opt.title, idx);
                  return (
                    <View
                      key={opt.id}
                      style={[styles.quizCard, !opt.isActive && { opacity: 0.6 }]}
                    >
                      <View style={styles.quizCardTop}>
                        <View style={[styles.pctPill, { backgroundColor: pctStyle.bg }]}>
                          <Text style={[styles.pctPillText, { color: pctStyle.fg }]}>
                            {opt.usagePercent ?? 0}% chọn
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.activeDot,
                            {
                              backgroundColor: opt.isActive
                                ? adminColors.success
                                : adminColors.textLight,
                            },
                          ]}
                        />
                      </View>

                      <View style={{ gap: 4 }}>
                        <Text style={styles.quizCardTitle} numberOfLines={1}>
                          {opt.title}
                        </Text>
                        <Text style={styles.quizCardDesc} numberOfLines={1}>
                          {opt.description || 'Lựa chọn khảo sát PureSkin'}
                        </Text>
                      </View>

                      <View style={styles.quizCardActions}>
                        <AdminButton
                          label="Sửa"
                          variant="secondary"
                          size="xs"
                          onPress={() => openQuizModal(opt)}
                          leftIcon={<IconEdit size={12} color={adminColors.teal} />}
                        />
                        <AdminButton
                          label={opt.isActive ? 'Ẩn' : 'Hiện'}
                          variant={opt.isActive ? 'secondary' : 'mintOutline'}
                          size="xs"
                          onPress={() => handleToggleQuiz(opt)}
                          leftIcon={
                            opt.isActive ? (
                              <IconEyeOff size={12} color={adminColors.textSubtle} />
                            ) : (
                              <IconEye size={12} color={adminColors.teal} />
                            )
                          }
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </AdminCard>

          {/* Block 2: Danh mục Sản phẩm & Liệu trình gợi ý */}
          {renderCatalogBlock()}
        </View>
      ) : null}

      {/* TAB 2: CATALOG FOCUSED */}
      {activeTab === 'catalog' ? renderCatalogBlock() : null}

      {/* TAB 3: ROUTINE TEMPLATES */}
      {activeTab === 'routines' ? (
        <View style={styles.twoColGrid}>
          {ROUTINE_TEMPLATES.map(rt => {
            const isSensitive = rt.skinType.toLowerCase().includes('nhạy cảm');
            const badgeStyle = isSensitive
              ? { bg: adminColors.roseBg, fg: adminColors.roseDark }
              : getSkinTypeStyle(rt.skinType);
            return (
              <AdminCard key={rt.id} style={{ flex: 1, minWidth: 360, gap: 14 }}>
                <View style={styles.quizCardTop}>
                  <Text style={styles.sectionTitle}>{rt.title}</Text>
                  <View style={[styles.catBadge, { backgroundColor: badgeStyle.bg }]}>
                    <Text style={[styles.catBadgeText, { color: badgeStyle.fg }]}>
                      {rt.skinType}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={styles.routineBox}>
                    <Text style={styles.routineTitle}>Buổi sáng (AM)</Text>
                    {rt.stepsMorning.map((st, idx) => (
                      <Text key={st} style={styles.routineStep}>
                        {idx + 1}. {st}
                      </Text>
                    ))}
                  </View>
                  <View style={styles.routineBox}>
                    <Text style={styles.routineTitle}>Buổi tối (PM)</Text>
                    {rt.stepsEvening.map((st, idx) => (
                      <Text key={st} style={styles.routineStep}>
                        {idx + 1}. {st}
                      </Text>
                    ))}
                  </View>
                </View>
              </AdminCard>
            );
          })}
        </View>
      ) : null}

      {/* TAB 4: ACTIVE INGREDIENTS LIBRARY (Structured Table matching Figma 04f) */}
      {activeTab === 'ingredients' ? (
        <AdminCard style={{ padding: 0, overflow: 'hidden' }}>
          <View style={styles.catalogHeader}>
            <View>
              <Text style={styles.sectionTitle}>Thư viện Hoạt chất PureSkin</Text>
              <Text style={styles.cellSub}>
                Quản lý danh mục hoạt chất, chỉ số an toàn EWG, công dụng và độ tương thích loại da
              </Text>
            </View>
            <View style={[styles.catBadge, { backgroundColor: adminColors.softMint }]}>
              <Text style={[styles.catBadgeText, { color: adminColors.teal }]}>
                {activeIngredientsSummary.length} hoạt chất đang áp dụng
              </Text>
            </View>
          </View>

          <View style={styles.tableHeader}>
            <Text style={[styles.th, { flex: 1.5 }]}>TÊN HOẠT CHẤT</Text>
            <Text style={[styles.th, { width: 132 }]}>AN TOÀN EWG</Text>
            <Text style={[styles.th, { flex: 1.6 }]}>CÔNG DỤNG CHÍNH</Text>
            <Text style={[styles.th, { flex: 1.4 }]}>TƯƠNG THÍCH LOẠI DA</Text>
            <Text style={[styles.th, { width: 110, textAlign: 'right' }]}>SẢN PHẨM</Text>
          </View>

          {activeIngredientsSummary.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu hoạt chất"
              description="Thêm sản phẩm kèm danh sách hoạt chất trong tab Danh mục Sản phẩm."
            />
          ) : (
            activeIngredientsSummary.map(item => (
              <View key={item.name} style={styles.tr}>
                <View style={[styles.productCell, { flex: 1.5 }]}>
                  <View style={[styles.productIconBox, { backgroundColor: adminColors.softMint }]}>
                    <IconFlask size={15} color={adminColors.teal} />
                  </View>
                  <Text style={styles.cellBold} numberOfLines={1}>
                    {item.name}
                  </Text>
                </View>

                <View style={{ width: 132 }}>
                  <View
                    style={[
                      styles.ewgBadge,
                      {
                        backgroundColor:
                          item.minEwg <= 2 ? adminColors.successBg : adminColors.warningBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.ewgText,
                        {
                          color:
                            item.minEwg <= 2 ? adminColors.successDark : adminColors.warningDark,
                        },
                      ]}
                    >
                      EWG {item.minEwg} · {item.minEwg <= 2 ? 'An toàn' : 'Lưu ý'}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.cellRegular, { flex: 1.6 }]} numberOfLines={1}>
                  {item.benefit}
                </Text>

                <Text style={[styles.cellSub, { flex: 1.4 }]} numberOfLines={1}>
                  {item.suitableText}
                </Text>

                <View style={{ width: 110, alignItems: 'flex-end' }}>
                  <View style={[styles.catBadge, { backgroundColor: adminColors.softMint }]}>
                    <Text style={[styles.catBadgeText, { color: adminColors.teal }]}>
                      {item.count} sản phẩm
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </AdminCard>
      ) : null}

      {/* QUIZ CRUD MODAL (04b-1 Add / 04b-2 Edit) */}
      <AdminModal
        visible={quizModalOpen}
        title={editingQuiz ? 'Chỉnh sửa lựa chọn khảo sát' : 'Thêm lựa chọn khảo sát'}
        subtitle={`Nhóm câu hỏi: ${QUIZ_GROUPS.find(g => g.key === activeQuizGroup)?.title}`}
        onClose={() => setQuizModalOpen(false)}
        footer={
          <View style={styles.modalFooterSplit}>
            {editingQuiz ? (
              <AdminButton
                label="Xóa lựa chọn"
                variant="destructive"
                size="sm"
                onPress={() => handleDeleteQuiz(editingQuiz)}
              />
            ) : (
              <View />
            )}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <AdminButton
                label="Hủy"
                variant="secondary"
                onPress={() => setQuizModalOpen(false)}
              />
              <AdminButton
                label={editingQuiz ? 'Lưu thay đổi' : 'Thêm lựa chọn'}
                variant="primary"
                loading={savingQuiz}
                onPress={handleSaveQuiz}
              />
            </View>
          </View>
        }
      >
        <View style={styles.formField}>
          <Text style={styles.formLabel}>Tiêu đề hiển thị *</Text>
          <TextInput
            value={qTitle}
            onChangeText={setQTitle}
            placeholder="Ví dụ: Da hỗn hợp thiên dầu"
            style={styles.input}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={[styles.formField, { flex: 1 }]}>
            <Text style={styles.formLabel}>Mã định danh (code)</Text>
            <TextInput
              value={qCode}
              onChangeText={setQCode}
              placeholder="combo_oily"
              autoCapitalize="none"
              style={styles.input}
            />
          </View>
          <View style={[styles.formField, { width: 120 }]}>
            <Text style={styles.formLabel}>Thứ tự</Text>
            <TextInput
              value={qOrder}
              onChangeText={setQOrder}
              keyboardType="numeric"
              style={styles.input}
            />
          </View>
        </View>
        <View style={styles.formField}>
          <Text style={styles.formLabel}>Mô tả ngắn</Text>
          <TextInput
            value={qDesc}
            onChangeText={setQDesc}
            placeholder="Mô tả ngắn gọn hiển thị dưới lựa chọn..."
            multiline
            style={[styles.input, { height: 76, paddingTop: 10 }]}
          />
        </View>
      </AdminModal>

      {/* CATALOG PRODUCT CRUD MODAL (04c) */}
      <AdminModal
        visible={prodModalOpen}
        title={editingProd ? 'Chỉnh sửa sản phẩm danh mục' : 'Thêm sản phẩm vào danh mục'}
        subtitle="Đồng bộ trực tiếp với danh mục sản phẩm gợi ý trên ứng dụng PureSkin"
        width={580}
        onClose={() => setProdModalOpen(false)}
        footer={
          <View style={styles.modalFooterSplit}>
            {editingProd ? (
              <AdminButton
                label="Xóa sản phẩm"
                variant="destructive"
                size="sm"
                onPress={() => handleDeleteProd(editingProd)}
              />
            ) : (
              <View />
            )}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <AdminButton
                label="Hủy"
                variant="secondary"
                onPress={() => setProdModalOpen(false)}
              />
              <AdminButton
                label={editingProd ? 'Lưu sản phẩm' : 'Thêm sản phẩm'}
                variant="primary"
                loading={savingProd}
                onPress={handleSaveProd}
              />
            </View>
          </View>
        }
      >
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={[styles.formField, { flex: 1.5 }]}>
            <Text style={styles.formLabel}>Tên sản phẩm *</Text>
            <TextInput
              value={pName}
              onChangeText={setPName}
              placeholder="Effaclar Purifying Foaming Gel"
              style={styles.input}
            />
          </View>
          <View style={[styles.formField, { flex: 1 }]}>
            <Text style={styles.formLabel}>Thương hiệu *</Text>
            <TextInput
              value={pBrand}
              onChangeText={setPBrand}
              placeholder="La Roche-Posay"
              style={styles.input}
            />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={[styles.formField, { flex: 1 }]}>
            <Text style={styles.formLabel}>Mã sản phẩm</Text>
            <TextInput value={pCode} onChangeText={setPCode} style={styles.input} />
          </View>
          <View style={[styles.formField, { flex: 1 }]}>
            <Text style={styles.formLabel}>Giá tham khảo</Text>
            <TextInput value={pPrice} onChangeText={setPPrice} style={styles.input} />
          </View>
          <View style={[styles.formField, { width: 96 }]}>
            <Text style={styles.formLabel}>Điểm EWG</Text>
            <TextInput
              value={pEwg}
              onChangeText={setPEwg}
              keyboardType="numeric"
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.formField}>
          <Text style={styles.formLabel}>Danh mục</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['skincare', 'sunscreen', 'makeup'] as const).map(cat => (
              <Pressable
                key={cat}
                onPress={() => setPCategory(cat)}
                style={[styles.catChip, pCategory === cat && styles.catChipActive, webPointer]}
              >
                <Text
                  style={[styles.catChipText, pCategory === cat && { color: adminColors.teal }]}
                >
                  {cat === 'skincare'
                    ? 'Skincare'
                    : cat === 'sunscreen'
                    ? 'Sunscreen'
                    : 'Makeup'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.formField}>
          <Text style={styles.formLabel}>Bước Routine</Text>
          <TextInput value={pStep} onChangeText={setPStep} style={styles.input} />
        </View>

        <View style={styles.formField}>
          <Text style={styles.formLabel}>Hoạt chất chính (ngăn cách bằng dấu phẩy)</Text>
          <TextInput
            value={pIngredients}
            onChangeText={setPIngredients}
            placeholder="Niacinamide 10%, Zinc PCA 1%"
            style={styles.input}
          />
        </View>

        <View style={styles.formField}>
          <Text style={styles.formLabel}>Phù hợp với loại da</Text>
          <TextInput value={pSuitable} onChangeText={setPSuitable} style={styles.input} />
        </View>
      </AdminModal>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    gap: 18,
    paddingBottom: 32,
  },
  fullTabBar: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: adminColors.surface,
    borderWidth: 1,
    borderColor: adminColors.border,
    borderRadius: 14,
    padding: 6,
    gap: 6,
  },
  primaryTab: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  primaryTabActive: {
    backgroundColor: adminColors.softMint,
  },
  primaryTabText: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '500',
    color: adminColors.textMuted,
  },
  primaryTabTextActive: {
    color: adminColors.teal,
    fontWeight: '700',
  },
  quizSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    fontFamily: adminFont.family,
    fontSize: 15.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  groupPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  groupPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: adminRadius.full,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surface,
  },
  groupPillDarkActive: {
    backgroundColor: adminColors.darkPill,
    borderColor: adminColors.darkPill,
  },
  groupPillText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: adminColors.textSecondary,
  },
  groupPillTextActive: {
    color: adminColors.textWhite,
    fontWeight: '600',
  },
  quizGridFallback: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  quizCard: {
    backgroundColor: adminColors.surfaceSubtle,
    borderWidth: 1,
    borderColor: adminColors.border,
    borderRadius: 14,
    padding: 15,
    gap: 12,
    minWidth: 0,
  },
  quizCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pctPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: adminRadius.full,
  },
  pctPillText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '600',
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  quizCardTitle: {
    fontFamily: adminFont.family,
    fontSize: 14.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  quizCardDesc: {
    fontFamily: adminFont.family,
    fontSize: 12,
    color: adminColors.textSubtle,
  },
  quizCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  catalogHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
  },
  catalogFiltersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  filterDivider: {
    width: 1,
    height: 22,
    backgroundColor: adminColors.border,
    marginHorizontal: 2,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: adminRadius.md,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surface,
  },
  filterPillMintActive: {
    backgroundColor: adminColors.softMint,
    borderColor: adminColors.mintBorder,
  },
  filterPillText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '500',
    color: adminColors.textSecondary,
  },
  filterPillMintActiveText: {
    color: adminColors.teal,
    fontWeight: '600',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.border,
    gap: 12,
  },
  th: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '700',
    color: adminColors.textSubtle,
    letterSpacing: 0.4,
  },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
  },
  productCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minWidth: 0,
  },
  productIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellBold: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  cellRegular: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSecondary,
  },
  cellSub: {
    fontFamily: adminFont.family,
    fontSize: 12,
    color: adminColors.textSubtle,
  },
  catBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 7,
  },
  catBadgeText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '600',
  },
  ewgBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 7,
  },
  ewgText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '600',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: adminRadius.full,
  },
  statusDotSm: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '600',
  },
  rowActionsCell: {
    width: 146,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
  },
  twoColGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  routineBox: {
    flex: 1,
    backgroundColor: adminColors.surfaceSubtle,
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.borderSubtle,
    padding: 14,
    gap: 6,
  },
  routineTitle: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '700',
    color: adminColors.teal,
    marginBottom: 2,
  },
  routineStep: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSecondary,
    lineHeight: 19,
  },
  ingredientGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  ingredientCard: {
    width: 260,
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.border,
    padding: 14,
    gap: 6,
    backgroundColor: adminColors.surfaceSubtle,
  },
  modalFooterSplit: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  formField: {
    gap: 6,
  },
  formLabel: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '600',
    color: adminColors.textSecondary,
  },
  input: {
    height: 40,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 12,
    fontFamily: adminFont.family,
    fontSize: 13,
    color: adminColors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: adminRadius.md,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surface,
  },
  catChipActive: {
    backgroundColor: adminColors.softMint,
    borderColor: adminColors.mintBorder,
  },
  catChipText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '600',
    color: adminColors.textMuted,
  },
});
