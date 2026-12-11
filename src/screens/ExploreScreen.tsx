import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  ScrollView, 
  TextInput 
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Badge } from '../components/common/Badge';
import { ProductImage } from '../components/common/ProductImage';
import { useApp } from '../store/AppContext';
import { IngredientLibraryModal } from './IngredientLibraryModal';
import { ProductShelfModal } from './ProductShelfModal';
import { ProductDetailModal } from './ProductDetailModal';
import { SavedContentModal } from './SavedContentModal';
import { resolveImageSource } from '../utils/imageSource';
import { ProductItem } from '../types';

export const ExploreScreen: React.FC = () => {
  const {
    articles,
    setSelectedArticle,
    shelfProducts,
    catalogProducts,
    bookmarkedArticleIds,
    bookmarkedIngredientIds,
  } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals state
  const [showIngredientLibrary, setShowIngredientLibrary] = useState<boolean>(false);
  const [libraryInitialTab, setLibraryInitialTab] = useState<'scanner' | 'dictionary'>('scanner');
  const [showShelf, setShowShelf] = useState<boolean>(false);
  const [showSavedContent, setShowSavedContent] = useState<boolean>(false);
  const [selectedCatalogProduct, setSelectedCatalogProduct] = useState<ProductItem | null>(null);
  const totalSavedCount = bookmarkedArticleIds.length + bookmarkedIngredientIds.length;

  const categories = ['Tất cả', 'Chăm sóc da', 'Chu trình', 'Thành phần', 'Sản phẩm'];

  const filteredArticles = articles.filter(article => {
    const matchesCategory = selectedCategory === 'Tất cả' || article.category === selectedCategory;
    const matchesSearch = article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          article.summary.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const featured = articles.find(a => a.isFeatured) || articles[0];

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      {/* Header with Search */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerTitle}>Khám phá</Text>
          <TouchableOpacity
            style={styles.savedHeaderBtn}
            onPress={() => setShowSavedContent(true)}
            activeOpacity={0.8}
            accessibilityLabel="Nội dung đã lưu"
          >
            <Ionicons name="bookmark-outline" size={18} color={colors.teal} />
            <Text style={styles.savedHeaderBtnText}>
              Đã lưu{totalSavedCount > 0 ? ` (${totalSavedCount})` : ''}
            </Text>
          </TouchableOpacity>
        </View>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={colors.text.light} style={{ marginRight: 8 }} />
          <TextInput 
            style={styles.searchInput}
            placeholder="Tìm kiếm bài viết, thành phần..."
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
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* AI Product Ingredient Scanner Banner (Figma 37:2597 / 37:3699) */}
        <TouchableOpacity
          style={styles.inciScannerBanner}
          onPress={() => {
            setLibraryInitialTab('scanner');
            setShowIngredientLibrary(true);
          }}
          activeOpacity={0.85}
        >
          <View style={styles.inciScannerIconCircle}>
            <Ionicons name="scan" size={22} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.inciScannerTitle}>Quét thành phần sản phẩm (AI INCI)</Text>
            <Text style={styles.inciScannerSub}>
              Chụp nhãn mỹ phẩm hoặc dán bảng thành phần để phân tích độ an toàn EWG 1-10
            </Text>
          </View>
          <View style={styles.inciScannerBadge}>
            <Text style={styles.inciScannerBadgeText}>Quét ngay</Text>
          </View>
        </TouchableOpacity>

        {/* Quick Tools Shortcuts (Figma 37:2597 & 37:3379) */}
        <View style={styles.toolShortcutsRow}>
          <TouchableOpacity 
            style={styles.toolCard}
            onPress={() => {
              setLibraryInitialTab('dictionary');
              setShowIngredientLibrary(true);
            }}
            activeOpacity={0.8}
          >
            <View style={[styles.toolIconBox, { backgroundColor: '#E6FDF8' }]}>
              <Ionicons name="library-outline" size={17} color="#0D9488" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={styles.toolTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                Từ điển hoạt chất
              </Text>
              <Text style={styles.toolSub} numberOfLines={1}>
                EWG & độ pH
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={15} color={colors.primary} />
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.toolCard}
            onPress={() => setShowShelf(true)}
            activeOpacity={0.8}
          >
            <View style={[styles.toolIconBox, { backgroundColor: '#FDF2F8' }]}>
              <Ionicons name="cube-outline" size={17} color="#DB2777" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={styles.toolTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                Kệ của tôi ({shelfProducts.length})
              </Text>
              <Text style={styles.toolSub} numberOfLines={1}>
                Sản phẩm & AI
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={15} color="#DB2777" />
          </TouchableOpacity>
        </View>

        {/* Real Products Showcase */}
        <View style={styles.realProductsSection}>
          <View style={styles.realProductsHeader}>
            <Text style={styles.realProductsTitle}>Sản phẩm thực tế chuẩn y khoa</Text>
            <TouchableOpacity onPress={() => setShowShelf(true)}>
              <Text style={styles.realProductsLink}>Xem kệ của tôi →</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.realProductsScroll}
          >
            {(catalogProducts.length > 0 ? catalogProducts : shelfProducts).slice(0, 8).map(prod => (
              <TouchableOpacity
                key={prod.id}
                style={styles.realProdCard}
                onPress={() => setSelectedCatalogProduct(prod)}
                activeOpacity={0.85}
              >
                <ProductImage
                  imageUri={prod.image}
                  productName={prod.name}
                  brand={prod.brand}
                  category={prod.category}
                  width={116}
                  height={84}
                  borderRadius={10}
                />
                <Text style={styles.realProdBrand} numberOfLines={1}>
                  {prod.brand}
                </Text>
                <Text style={styles.realProdName} numberOfLines={2}>
                  {prod.name}
                </Text>
                <View style={styles.realProdBottom}>
                  <Text style={styles.realProdPrice}>{prod.price}</Text>
                  <View style={styles.realProdEwgPill}>
                    <Text style={styles.realProdEwgText}>EWG {prod.ewgScore}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Featured Hero Banner */}
        <TouchableOpacity 
          activeOpacity={0.9}
          onPress={() => setSelectedArticle(featured)}
          style={styles.featuredContainer}
        >
          <LinearGradient
            colors={['rgba(85, 219, 186, 0.15)', 'rgba(255, 206, 206, 0.25)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.featuredCard}
          >
            <View style={styles.featuredHeader}>
              <Badge label="Nổi bật" variant="primary" />
              <Text style={styles.readTimeText}>{featured.readTime}</Text>
            </View>

            <Text style={styles.featuredTitle}>{featured.title}</Text>
            <Text style={styles.featuredSubtitle} numberOfLines={2}>
              {featured.summary}
            </Text>

            <View style={styles.authorRow}>
              {(() => {
                const featuredAuthorSource = resolveImageSource(featured.authorImage);
                return featuredAuthorSource ? (
                  <Image 
                    source={featuredAuthorSource} 
                    style={styles.authorAvatar} 
                  />
                ) : null;
              })()}
              <Text style={styles.authorName}>{featured.author}</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* Categories Bar */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesContainer}
        >
          {categories.map(cat => {
            const isSelected = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                activeOpacity={0.8}
                onPress={() => setSelectedCategory(cat)}
                style={[
                  styles.categoryPill,
                  isSelected && styles.categoryPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.categoryText,
                    isSelected && styles.categoryTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Article Feed (Continuous Reading) */}
        <View style={styles.articleList}>
          {filteredArticles.map(article => (
            <TouchableOpacity
              key={article.id}
              activeOpacity={0.8}
              onPress={() => setSelectedArticle(article)}
              style={styles.articleCard}
            >
              {(() => {
                const articleImgSource = resolveImageSource(article.image);
                return articleImgSource ? (
                  <Image 
                    source={articleImgSource} 
                    style={styles.articleImage} 
                    resizeMode="cover"
                  />
                ) : null;
              })()}

              <View style={styles.articleInfo}>
                <Badge 
                  label={article.category} 
                  variant={article.category === 'Chu trình' ? 'pinkLight' : 'primaryLight'}
                  style={{ marginBottom: 6 }} 
                />
                <Text style={styles.articleTitle} numberOfLines={2}>
                  {article.title}
                </Text>

                <View style={styles.articleMetaRow}>
                  <View style={styles.authorMeta}>
                    {(() => {
                      const miniAuthorSource = resolveImageSource(article.authorImage);
                      return miniAuthorSource ? (
                        <Image 
                          source={miniAuthorSource} 
                          style={styles.miniAuthorImg} 
                        />
                      ) : null;
                    })()}
                    <Text style={styles.miniAuthorName}>{article.author}</Text>
                  </View>
                  <Text style={styles.miniReadTime}>{article.readTime}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Ingredient Library & AI INCI Scanner Modal */}
      <IngredientLibraryModal
        visible={showIngredientLibrary}
        initialTab={libraryInitialTab}
        onClose={() => setShowIngredientLibrary(false)}
      />

      {/* Product Shelf Modal */}
      <ProductShelfModal
        visible={showShelf}
        onClose={() => setShowShelf(false)}
      />

      <ProductDetailModal
        visible={Boolean(selectedCatalogProduct)}
        product={selectedCatalogProduct}
        onClose={() => setSelectedCatalogProduct(null)}
      />

      <SavedContentModal
        visible={showSavedContent}
        onClose={() => setShowSavedContent(false)}
        onOpenIngredientLibrary={() => {
          setLibraryInitialTab('dictionary');
          setShowIngredientLibrary(true);
        }}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background.white,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  headerTitle: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  savedHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFFCF8',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  savedHeaderBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    color: colors.teal,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.primary,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: 40,
  },
  inciScannerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF9',
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: 10,
  },
  inciScannerIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inciScannerTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  inciScannerSub: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: '#134E4A',
    marginTop: 2,
    lineHeight: 15,
  },
  inciScannerBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  inciScannerBadgeText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  realProductsSection: {
    marginBottom: spacing.lg,
  },
  realProductsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  realProductsTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  realProductsLink: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
  },
  realProductsScroll: {
    gap: 10,
    paddingVertical: 4,
  },
  realProdCard: {
    width: 136,
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    padding: 8,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  realProdBrand: {
    fontSize: 9,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    textTransform: 'uppercase',
    marginTop: 6,
  },
  realProdName: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    minHeight: 36,
    lineHeight: 17,
    paddingBottom: 2,
    marginTop: 2,
  },
  realProdBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  realProdPrice: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
  },
  realProdEwgPill: {
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: borderRadius.full,
  },
  realProdEwgText: {
    fontSize: 8,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  toolShortcutsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  toolCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    paddingHorizontal: 9,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  toolIconBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
    flexShrink: 0,
  },
  toolTitle: {
    fontSize: 12.5,
    lineHeight: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  toolSub: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 1,
  },
  featuredContainer: {
    marginBottom: spacing.lg,
  },
  featuredCard: {
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  featuredHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  readTimeText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  featuredTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: 4,
    lineHeight: 24,
  },
  featuredSubtitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 18,
    marginBottom: spacing.md,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 8,
  },
  authorName: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
  },
  categoriesContainer: {
    paddingBottom: spacing.md,
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.subtle,
    marginRight: 6,
  },
  categoryPillActive: {
    backgroundColor: colors.primary,
  },
  categoryText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.medium,
    color: colors.text.subtle,
  },
  categoryTextActive: {
    color: colors.background.white,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  articleList: {
    gap: spacing.md,
  },
  articleCard: {
    flexDirection: 'row',
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    overflow: 'hidden',
  },
  articleImage: {
    width: 100,
    height: '100%',
    backgroundColor: colors.background.subtle,
  },
  articleInfo: {
    flex: 1,
    padding: spacing.sm,
    justifyContent: 'space-between',
  },
  articleTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.semibold,
    color: colors.text.secondary,
    lineHeight: 20,
    marginBottom: 6,
  },
  articleMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  authorMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAuthorImg: {
    width: 18,
    height: 18,
    borderRadius: 9,
    marginRight: 6,
  },
  miniAuthorName: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
  },
  miniReadTime: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
  },
});
