import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { resolveImageSource } from '../utils/imageSource';
import { Ingredient } from '../types';

interface SavedContentModalProps {
  visible: boolean;
  onClose: () => void;
  initialTab?: 'articles' | 'ingredients';
  onOpenIngredientLibrary?: () => void;
}

export const SavedContentModal: React.FC<SavedContentModalProps> = ({
  visible,
  onClose,
  initialTab = 'articles',
  onOpenIngredientLibrary,
}) => {
  const {
    articles,
    bookmarkedArticleIds,
    toggleBookmark,
    setSelectedArticle,
    ingredients,
    bookmarkedIngredientIds,
    toggleIngredientBookmark,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'articles' | 'ingredients'>(initialTab);
  const [expandedIngId, setExpandedIngId] = useState<string | null>(null);

  const savedArticles = articles.filter(a => bookmarkedArticleIds.includes(a.id));
  const savedIngredients = ingredients.filter(i => bookmarkedIngredientIds.includes(i.id));

  const getEwgBadge = (rating?: Ingredient['ewgRating']) => {
    if (rating === 'caution') return { label: 'Thận trọng (EWG 3-6)', bg: '#FEF3C7', text: '#D97706' };
    if (rating === 'warning') return { label: 'Cảnh báo (EWG 7-10)', bg: '#FEE2E2', text: '#DC2626' };
    return { label: 'An toàn (EWG 1-2)', bg: '#E6FDF8', text: '#0D9488' };
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Nội dung đã lưu"
          subtitle={`${savedArticles.length} bài viết · ${savedIngredients.length} hoạt chất`}
          onBack={onClose}
        />

        {/* 2-Tab Switcher */}
        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabPill, activeTab === 'articles' && styles.tabPillActive]}
            onPress={() => setActiveTab('articles')}
            activeOpacity={0.85}
          >
            <Ionicons
              name="document-text-outline"
              size={15}
              color={activeTab === 'articles' ? '#FFFFFF' : colors.text.secondary}
            />
            <Text style={[styles.tabText, activeTab === 'articles' && styles.tabTextActive]}>
              Bài viết ({savedArticles.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabPill, activeTab === 'ingredients' && styles.tabPillActive]}
            onPress={() => setActiveTab('ingredients')}
            activeOpacity={0.85}
          >
            <Ionicons
              name="flask-outline"
              size={15}
              color={activeTab === 'ingredients' ? '#FFFFFF' : colors.text.secondary}
            />
            <Text style={[styles.tabText, activeTab === 'ingredients' && styles.tabTextActive]}>
              Hoạt chất ({savedIngredients.length})
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {activeTab === 'articles' ? (
            savedArticles.length === 0 ? (
              <Card style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="bookmark-outline" size={30} color={colors.teal} />
                </View>
                <Text style={styles.emptyTitle}>Chưa có bài viết nào được lưu</Text>
                <Text style={styles.emptyBody}>
                  Khi đọc bài viết kiến thức da liễu ở tab Khám phá, hãy chạm biểu tượng dấu trang để lưu lại xem nhanh tại đây.
                </Text>
              </Card>
            ) : (
              <View style={styles.listGap}>
                {savedArticles.map(article => {
                  const imgSrc = resolveImageSource(article.image);
                  return (
                    <Card key={article.id} style={styles.itemCard}>
                      <TouchableOpacity
                        style={styles.articleRow}
                        activeOpacity={0.8}
                        onPress={() => {
                          onClose();
                          setSelectedArticle(article);
                        }}
                      >
                        {imgSrc ? (
                          <Image source={imgSrc} style={styles.articleThumb} resizeMode="cover" />
                        ) : (
                          <View style={[styles.articleThumb, styles.thumbFallback]}>
                            <Ionicons name="newspaper-outline" size={22} color={colors.teal} />
                          </View>
                        )}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={styles.articleMetaTop}>
                            <Badge label={article.category} variant="primaryLight" />
                            <Text style={styles.readTimeText}>{article.readTime}</Text>
                          </View>
                          <Text style={styles.itemTitle} numberOfLines={2}>
                            {article.title}
                          </Text>
                          <Text style={styles.authorSub} numberOfLines={1}>
                            {article.author}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.unsaveBtn}
                          onPress={() => toggleBookmark(article.id)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityLabel="Bỏ lưu bài viết"
                        >
                          <Ionicons name="bookmark" size={18} color={colors.teal} />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    </Card>
                  );
                })}
              </View>
            )
          ) : savedIngredients.length === 0 ? (
            <Card style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="flask-outline" size={30} color={colors.teal} />
              </View>
              <Text style={styles.emptyTitle}>Chưa có hoạt chất nào được lưu</Text>
              <Text style={styles.emptyBody}>
                Mở Từ điển hoạt chất ở tab Khám phá và bấm biểu tượng lưu trên các hoạt chất bạn quan tâm (Niacinamide, BHA, Retinol…).
              </Text>
              {onOpenIngredientLibrary && (
                <TouchableOpacity
                  style={styles.exploreCta}
                  onPress={() => {
                    onClose();
                    onOpenIngredientLibrary();
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.exploreCtaText}>Mở Từ điển hoạt chất</Text>
                </TouchableOpacity>
              )}
            </Card>
          ) : (
            <View style={styles.listGap}>
              {savedIngredients.map(ing => {
                const badge = getEwgBadge(ing.ewgRating);
                const isOpen = expandedIngId === ing.id;
                return (
                  <Card key={ing.id} style={styles.itemCard}>
                    <TouchableOpacity
                      style={styles.ingTopRow}
                      activeOpacity={0.8}
                      onPress={() => setExpandedIngId(isOpen ? null : ing.id)}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.itemTitle}>{ing.name}</Text>
                        <Text style={styles.ingViSub}>{ing.vietnameseName}</Text>
                        <View style={styles.ingPillRow}>
                          <View style={[styles.ewgPill, { backgroundColor: badge.bg }]}>
                            <Text style={[styles.ewgPillText, { color: badge.text }]}>
                              {badge.label}
                            </Text>
                          </View>
                          <Text style={styles.phText}>pH {ing.phRange}</Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.unsaveBtn}
                        onPress={() => toggleIngredientBookmark(ing.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        accessibilityLabel="Bỏ lưu hoạt chất"
                      >
                        <Ionicons name="bookmark" size={18} color={colors.teal} />
                      </TouchableOpacity>
                    </TouchableOpacity>

                    <Text style={styles.ingBenefitText} numberOfLines={isOpen ? undefined : 2}>
                      {ing.benefits}
                    </Text>

                    {isOpen && (
                      <View style={styles.ingExpandedBox}>
                        <Text style={styles.ingExpandedNote}>{ing.howToUse}</Text>
                      </View>
                    )}
                  </Card>
                );
              })}
            </View>
          )}
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 12,
    paddingBottom: 8,
  },
  tabPill: {
    flex: 1,
    height: 40,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.subtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabPillActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.secondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 10,
    paddingBottom: 32,
  },
  listGap: {
    gap: 12,
  },
  itemCard: {
    padding: 14,
  },
  articleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  articleThumb: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6FDF8',
  },
  articleMetaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  readTimeText: {
    fontSize: 11,
    color: colors.text.light,
  },
  itemTitle: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 20,
  },
  authorSub: {
    fontSize: 12,
    color: colors.text.subtle,
    marginTop: 3,
  },
  unsaveBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFFCF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ingTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  ingViSub: {
    fontSize: 12.5,
    color: colors.text.subtle,
    marginTop: 2,
  },
  ingPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  ewgPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
  },
  ewgPillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
  },
  phText: {
    fontSize: 11.5,
    color: colors.text.light,
    fontFamily: typography.fontFamily.medium,
  },
  ingBenefitText: {
    fontSize: 12.5,
    color: colors.text.muted,
    lineHeight: 18,
    marginTop: 8,
  },
  ingExpandedBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  ingExpandedNote: {
    fontSize: 12.5,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  emptyCard: {
    padding: 26,
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E6FDF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 13,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 19,
  },
  exploreCta: {
    marginTop: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  exploreCtaText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
});
