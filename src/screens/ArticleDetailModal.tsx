import React, { useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  Modal,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';
import { Article } from '../types';
import { resolveImageSource } from '../utils/imageSource';

export const ArticleDetailModal: React.FC = () => {
  const {
    articles,
    selectedArticle,
    setSelectedArticle,
    bookmarkedArticleIds,
    toggleBookmark,
  } = useApp();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const relatedArticles = useMemo<Article[]>(() => {
    if (!selectedArticle) return [];
    const others = articles.filter(a => a.id !== selectedArticle.id);
    const sameCat = others.filter(a => a.category === selectedArticle.category);
    const diffCat = others.filter(a => a.category !== selectedArticle.category);
    return [...sameCat, ...diffCat].slice(0, 2);
  }, [articles, selectedArticle]);

  if (!selectedArticle) return null;

  const isBookmarked = bookmarkedArticleIds.includes(selectedArticle.id);

  const handleOpenRelated = (article: Article) => {
    setSelectedArticle(article);
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }, 40);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: selectedArticle.title,
        message: `${selectedArticle.title} - PureSkin Skincare Guide`,
      });
    } catch {
      // Ignored
    }
  };

  const activeIngredients = [
    { name: 'Niacinamide (B3)', note: 'Kiềm dầu, củng cố màng lipid', icon: 'shield-outline' },
    { name: 'Hyaluronic Acid', note: 'Hút ẩm đa tầng, căng mọng', icon: 'water-outline' },
    { name: 'BHA 2%', note: 'Làm sạch sâu bã nhờn cổ chân lông', icon: 'sparkles-outline' },
    { name: 'Centella Asiatica', note: 'Làm dịu mẩn đỏ, phục hồi mô da', icon: 'leaf-outline' },
  ];

  const routineStepsGuide = [
    { num: 1, title: 'Làm sạch', desc: 'Loại bỏ bụi bẩn, dầu thừa và lớp trang điểm bằng sữa rửa mặt dịu nhẹ pH 5.5. Rửa mặt hai lần mỗi ngày để có kết quả tốt nhất.' },
    { num: 2, title: 'Cân bằng da', desc: 'Cân bằng độ pH sinh học và giúp da sẵn sàng hấp thụ các dưỡng chất chuyên sâu tiếp theo.' },
    { num: 3, title: 'Điều trị', desc: 'Thoa serum hoặc sản phẩm đặc trị nhắm vào các vấn đề cụ thể như mụn, lão hóa hoặc tăng sắc tố.' },
    { num: 4, title: 'Dưỡng ẩm', desc: 'Khóa ẩm và tạo hàng rào màng bảo vệ để da luôn khỏe mạnh, mềm mịn suốt 24 giờ.' },
    { num: 5, title: 'Chống nắng', desc: 'Thoa kem chống nắng quang phổ rộng SPF 30+ mỗi sáng để bảo vệ da khỏi tia UV và lão hóa sớm.' },
  ];

  return (
    <Modal
      visible={!!selectedArticle}
      animationType="slide"
      onRequestClose={() => setSelectedArticle(null)}
    >
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        {/* Fixed Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity 
            style={styles.backCircleBtn}
            onPress={() => setSelectedArticle(null)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
          </TouchableOpacity>

          <View style={styles.topRightActions}>
            <TouchableOpacity 
              style={styles.iconCircleBtn}
              onPress={() => toggleBookmark(selectedArticle.id)}
            >
              <Ionicons 
                name={isBookmarked ? "bookmark" : "bookmark-outline"} 
                size={20} 
                color={isBookmarked ? colors.primary : colors.text.secondary} 
              />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.iconCircleBtn}
              onPress={handleShare}
            >
              <Ionicons name="share-social-outline" size={20} color={colors.text.secondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Continuous Scrollable Article (Figma 63:4, height 3226px) */}
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Image */}
          {(() => {
            const heroSource = resolveImageSource(selectedArticle.image);
            return heroSource ? (
              <View style={styles.heroWrapper}>
                <Image 
                  source={heroSource} 
                  style={styles.heroImage}
                  resizeMode="cover"
                />
              </View>
            ) : null;
          })()}

          {/* Article Header & Meta */}
          <View style={styles.metaRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{selectedArticle.category}</Text>
            </View>
            <Text style={styles.readTimeText}>{selectedArticle.readTime}</Text>
            <Text style={styles.dotSeparator}>•</Text>
            <Text style={styles.dateText}>{selectedArticle.date || '15 tháng 10, 2026'}</Text>
          </View>

          <Text style={styles.articleTitle}>{selectedArticle.title}</Text>

          {/* Author Card */}
          <View style={styles.authorCard}>
            {(() => {
              const authorSource = resolveImageSource(selectedArticle.authorImage);
              return authorSource ? (
                <Image source={authorSource} style={styles.authorAvatar} />
              ) : (
                <View style={styles.authorPlaceholder}>
                  <Ionicons name="person" size={20} color={colors.primary} />
                </View>
              );
            })()}
            <View style={styles.authorInfo}>
              <Text style={styles.authorName}>{selectedArticle.author}</Text>
              <Text style={styles.authorTitle}>Chuyên gia Da liễu & Cố vấn PureSkin</Text>
            </View>
          </View>

          {/* Article Intro / Lead */}
          <Text style={styles.leadParagraph}>
            {selectedArticle.summary}
          </Text>

          {selectedArticle.id === 'art_1' ? (
            <>
              <Text style={styles.bodyParagraph}>
                Xây dựng chu trình dưỡng da hiệu quả không hề phức tạp. Với kiến thức và sản phẩm phù hợp, bạn hoàn toàn có thể sở hữu làn da khỏe mạnh, rạng rỡ giúp bạn tự tin mỗi ngày.
              </Text>

              {/* Section 1: Hiểu về loại da của bạn */}
              <Text style={styles.sectionHeading}>Hiểu về loại da của bạn</Text>
              <Text style={styles.bodyParagraph}>
                Bước đầu tiên để xây dựng chu trình hoàn hảo là hiểu loại da của mình. Có 5 nhóm chính: da thường, da khô, da dầu, da hỗn hợp và da nhạy cảm. Mỗi loại cần cách chăm sóc và công thức sản phẩm khác nhau.
              </Text>
              <Text style={styles.bodyParagraph}>
                Để xác định loại da, hãy rửa mặt bằng sữa rửa mặt dịu nhẹ và chờ 30 phút mà không thoa bất kỳ sản phẩm nào. Quan sát cảm giác và vẻ ngoài của da trong thời gian này: bóng nhờn toàn mặt (da dầu), căng rát (da khô), hoặc chỉ nhờn vùng chữ T (da hỗn hợp).
              </Text>

              {/* Active Ingredients Spotlight */}
              <View style={styles.spotlightContainer}>
                <Text style={styles.spotlightHeading}>Hoạt chất vàng được chuyên gia khuyên dùng</Text>
                <View style={styles.ingredientsGrid}>
                  {activeIngredients.map((ing, idx) => (
                    <View key={idx} style={styles.ingredientCard}>
                      <Ionicons name={ing.icon as any} size={20} color={colors.primary} />
                      <Text style={styles.ingName}>{ing.name}</Text>
                      <Text style={styles.ingDesc}>{ing.note}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Section 2: 5 bước thiết yếu (Figma 63:4) */}
              <Text style={styles.sectionHeading}>5 bước thiết yếu hằng ngày</Text>
              <View style={styles.stepsList}>
                {routineStepsGuide.map(step => (
                  <View key={step.num} style={styles.stepItemCard}>
                    <View style={styles.stepNumCircle}>
                      <Text style={styles.stepNum}>{step.num}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.stepCardTitle}>{step.title}</Text>
                      <Text style={styles.stepCardDesc}>{step.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Clinical Evidence Box */}
              <View style={styles.clinicalBox}>
                <View style={styles.clinicalHeader}>
                  <Ionicons name="medical-outline" size={20} color="#0D9488" />
                  <Text style={styles.clinicalTitle}>Chứng cứ lâm sàng</Text>
                </View>
                <Text style={styles.clinicalBody}>
                  Nghiên cứu lâm sàng trên 1.200 người tham gia cho thấy việc duy trì đều đặn 5 bước dưỡng da cơ bản giúp cải thiện 42% độ ẩm biểu bì và giảm 35% nguy cơ bùng phát mụn viêm sau 4 tuần.
                </Text>
              </View>

              {/* Section 3: Những sai lầm thường gặp cần tránh (Figma 63:4) */}
              <Text style={styles.sectionHeading}>Những sai lầm thường gặp cần tránh</Text>
              <Text style={styles.bodyParagraph}>
                Nhiều người mắc sai lầm khi dùng quá nhiều sản phẩm hoặc thay đổi chu trình quá thường xuyên. Da cần thời gian để thích nghi với sản phẩm mới, thường là 4-6 tuần trước khi thấy kết quả rõ rệt.
              </Text>
              <Text style={styles.bodyParagraph}>
                Một sai lầm phổ biến khác là tẩy tế bào chết quá mức, có thể làm tổn thương hàng rào bảo vệ da và gây nhạy cảm, mẩn đỏ, nổi mụn. Chỉ nên tẩy tế bào chết 2-3 lần mỗi tuần. Hãy nhớ, kiên trì là chìa khóa.
              </Text>
            </>
          ) : (
            selectedArticle.content
              .split(/\n\n+/)
              .map(block => block.trim())
              .filter(Boolean)
              .map((block, bIdx) => {
                const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
                const firstLine = lines[0] || '';
                const hasHeading = firstLine.endsWith(':') && lines.length > 1;
                const bodyLines = hasHeading ? lines.slice(1) : lines;
                const isNumberedList = bodyLines.every(l => /^\d+\.\s+/.test(l));

                return (
                  <View key={`sec_${bIdx}`}>
                    {hasHeading && (
                      <Text style={styles.sectionHeading}>
                        {firstLine.replace(/:$/, '')}
                      </Text>
                    )}
                    {isNumberedList ? (
                      <View style={styles.stepsList}>
                        {bodyLines.map((line, lIdx) => {
                          const stripped = line.replace(/^\d+\.\s+/, '');
                          const colonIdx = stripped.indexOf(':');
                          const stepTitle =
                            colonIdx > 0 ? stripped.slice(0, colonIdx).trim() : `Mục ${lIdx + 1}`;
                          const stepDesc =
                            colonIdx > 0 ? stripped.slice(colonIdx + 1).trim() : stripped;
                          return (
                            <View key={`st_${lIdx}`} style={styles.stepItemCard}>
                              <View style={styles.stepNumCircle}>
                                <Text style={styles.stepNum}>{lIdx + 1}</Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.stepCardTitle}>{stepTitle}</Text>
                                <Text style={styles.stepCardDesc}>{stepDesc}</Text>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    ) : (
                      bodyLines.map((p, pIdx) => (
                        <Text key={`p_${pIdx}`} style={styles.bodyParagraph}>
                          {p}
                        </Text>
                      ))
                    )}
                  </View>
                );
              })
          )}

          {/* Conclusion (Figma 63:4) */}
          <View style={styles.conclusionCard}>
            <Text style={styles.conclusionHeading}>Lời kết</Text>
            <Text style={styles.conclusionText}>
              Xây dựng chu trình dưỡng da hoàn hảo là một hành trình, không phải đích đến. Những gì hiệu quả với người khác chưa chắc hợp với bạn, vì vậy hãy kiên nhẫn và sẵn sàng điều chỉnh khi cần.
            </Text>
          </View>

          {/* Related Articles — Real Tappable Cards */}
          {relatedArticles.length > 0 && (
            <>
              <Text style={styles.sectionHeading}>Bài viết liên quan</Text>
              <View style={styles.relatedRow}>
                {relatedArticles.map(rel => (
                  <TouchableOpacity
                    key={rel.id}
                    style={styles.relatedCard}
                    activeOpacity={0.78}
                    onPress={() => handleOpenRelated(rel)}
                  >
                    <View style={styles.relatedCatBadge}>
                      <Text style={styles.relatedCatText}>{rel.category}</Text>
                    </View>
                    <Text style={styles.relatedTitle} numberOfLines={3}>
                      {rel.title}
                    </Text>
                    <View style={styles.relatedFooterRow}>
                      <Text style={styles.relatedTime}>{rel.readTime}</Text>
                      <Ionicons name="arrow-forward" size={13} color={colors.teal} />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    backgroundColor: colors.background.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  backCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing.screenPadding,
    paddingBottom: 60,
  },
  heroWrapper: {
    height: 220,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    marginBottom: spacing.md,
    ...shadows.md,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  categoryBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: borderRadius.full,
    marginRight: spacing.sm,
  },
  categoryText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.primary,
  },
  readTimeText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  dotSeparator: {
    marginHorizontal: 6,
    color: colors.text.light,
  },
  dateText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
  },
  articleTitle: {
    fontSize: typography.size.xxl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    lineHeight: 30,
    marginBottom: spacing.md,
  },
  authorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.subtle,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.lg,
  },
  authorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: spacing.md,
  },
  authorPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  authorTitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  leadParagraph: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
    lineHeight: 24,
    marginBottom: spacing.md,
  },
  bodyParagraph: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  sectionHeading: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  spotlightContainer: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginVertical: spacing.md,
  },
  spotlightHeading: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.md,
  },
  ingredientsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  ingredientCard: {
    width: '48%',
    backgroundColor: colors.background.white,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    ...shadows.sm,
  },
  ingName: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginTop: 4,
    marginBottom: 2,
  },
  ingDesc: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  stepsList: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  stepItemCard: {
    flexDirection: 'row',
    backgroundColor: colors.background.subtle,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
  },
  stepNumCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  stepNum: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.background.white,
  },
  stepCardTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: 2,
  },
  stepCardDesc: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  clinicalBox: {
    backgroundColor: '#F0FDF9',
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginVertical: spacing.md,
  },
  clinicalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  clinicalTitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    textTransform: 'uppercase',
  },
  clinicalBody: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: '#134E4A',
    lineHeight: 18,
  },
  conclusionCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginVertical: spacing.md,
  },
  conclusionHeading: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  conclusionText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
    lineHeight: 22,
  },
  relatedRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  relatedCard: {
    flex: 1,
    backgroundColor: colors.background.subtle,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.light,
    justifyContent: 'space-between',
  },
  relatedCatBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    marginBottom: 6,
  },
  relatedCatText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.teal,
  },
  relatedTitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    lineHeight: 17,
    marginBottom: 8,
  },
  relatedFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  relatedTime: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
  },
});
