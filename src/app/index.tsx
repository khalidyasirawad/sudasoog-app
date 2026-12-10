import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Spacing } from '@/constants/theme';
import { useLocale } from '@/i18n/locale-context';
import { type Locale, translations } from '@/i18n/translations';
import { demoRankingSignals, demoUserLocation } from '@/lib/demo-ranking';
import { normalizeMarketplaceText, rankFeed } from '@/lib/ranking';

type Category = 'all' | 'electronics' | 'home' | 'vehicles';
type Ranking = 'needed' | 'contacted' | 'relevant';

const palette = Colors.dark;

export default function HomeScreen() {
  const { locale, setLocale } = useLocale();
  const [category, setCategory] = useState<Category>('all');
  const [ranking, setRanking] = useState<Ranking>('needed');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>([]);
  const copy = translations[locale];
  const isRtl = locale === 'ar';

  const products = useMemo(() => {
    const candidates = copy.products
      .filter((product) => {
        const matchesCategory = category === 'all' || product.category === category;
        const matchesQuery = normalizeMarketplaceText(
          `${product.name} ${product.store} ${product.location}`,
        ).includes(normalizeMarketplaceText(query));
        return matchesCategory && matchesQuery;
      })
      .map((product) => {
        const signals = demoRankingSignals[product.id];
        if (!signals) {
          throw new Error(`Missing demo ranking signals for product "${product.id}"`);
        }
        return {
          ...product,
          ...signals,
          relevance: getProductRelevance(product, query, category),
        };
      });

    const favoriteProducts = copy.products.filter((product) => favorites.includes(product.id));
    const categoryAffinity = getAffinity(
      favoriteProducts.map((product) => product.category),
    );
    const storeAffinity = getAffinity(
      favoriteProducts.map((product) => {
        const signals = demoRankingSignals[product.id];
        if (!signals) {
          throw new Error(`Missing demo ranking signals for product "${product.id}"`);
        }
        return signals.storeId;
      }),
    );

    return rankFeed(candidates, {
      categoryAffinity,
      storeAffinity,
      userLocation: demoUserLocation,
      mode: ranking,
    }).map((result) => result.item);
  }, [category, copy.products, favorites, query, ranking]);

  const toggleFavorite = (id: string) => {
    setFavorites((current) =>
      current.includes(id) ? current.filter((favorite) => favorite !== id) : [...current, id],
    );
  };

  const showContactNotice = (method: string) => {
    Alert.alert(copy.contactNoticeTitle, copy.contactNoticeBody.replace('{method}', method));
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.topBar, isRtl && styles.rowRtl]}>
          <View style={[styles.brandBlock, isRtl && styles.alignRight]}>
            <Text style={styles.brand}>{copy.brand}</Text>
            <Text style={styles.locationLabel}>{copy.locationLabel}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.locationAction}
              onPress={() => Alert.alert(copy.locationNoticeTitle, copy.locationNoticeBody)}
              style={[styles.locationButton, isRtl && styles.rowRtl]}>
              <Text style={styles.locationPin}>⌖</Text>
              <Text style={styles.locationText}>{copy.location}</Text>
              <Text style={styles.chevron}>{isRtl ? '‹' : '›'}</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.switchLanguage}
            onPress={() => setLocale(locale === 'ar' ? 'en' : 'ar')}
            style={styles.languageButton}>
            <Text style={styles.languageButtonText}>{copy.languageToggle}</Text>
          </Pressable>
        </View>

        <View style={[styles.intro, isRtl && styles.alignRight]}>
          <Text style={[styles.heading, isRtl && styles.textRtl]}>{copy.greeting}</Text>
          <Text style={[styles.subtitle, isRtl && styles.textRtl]}>{copy.subtitle}</Text>
        </View>

        <View style={[styles.searchBox, isRtl && styles.rowRtl]}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            accessibilityLabel={copy.searchPlaceholder}
            onChangeText={setQuery}
            placeholder={copy.searchPlaceholder}
            placeholderTextColor={palette.textSecondary}
            returnKeyType="search"
            style={[styles.searchInput, isRtl && styles.textRtl]}
            textAlign={isRtl ? 'right' : 'left'}
            value={query}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.searchAction}
            onPress={() => Alert.alert(copy.filtersTitle, copy.filtersBody)}
            style={styles.filterButton}>
            <Text style={styles.filterIcon}>☷</Text>
          </Pressable>
        </View>

        <SectionHeading title={copy.categoriesTitle} isRtl={isRtl} />
        <ScrollView
          contentContainerStyle={[styles.categoryList, isRtl && styles.rowRtl]}
          horizontal
          showsHorizontalScrollIndicator={false}>
          {copy.categories.map((item) => {
            const selected = category === item.id;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={item.id}
                onPress={() => setCategory(item.id)}
                style={[styles.categoryChip, selected && styles.categoryChipSelected]}>
                <Text style={styles.categoryIcon}>{item.icon}</Text>
                <Text style={[styles.categoryText, selected && styles.categoryTextSelected]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={[styles.sectionHeader, isRtl && styles.rowRtl]}>
          <SectionHeading title={copy.feedTitle} isRtl={isRtl} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setCategory('all');
              setQuery('');
            }}
            style={styles.seeAllButton}>
            <Text style={styles.seeAllText}>{copy.seeAll}</Text>
            <Text style={styles.seeAllArrow}>{isRtl ? '‹' : '›'}</Text>
          </Pressable>
        </View>

        <View style={[styles.rankingTabs, isRtl && styles.rowRtl]}>
          {copy.rankings.map((item) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: ranking === item.id }}
              key={item.id}
              onPress={() => setRanking(item.id)}
              style={[styles.rankingTab, ranking === item.id && styles.rankingTabSelected]}>
              <Text style={[styles.rankingText, ranking === item.id && styles.rankingTextSelected]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {products.length > 0 ? (
          products.map((product) => {
            const favorite = favorites.includes(product.id);
            return (
              <View key={product.id} style={styles.productCard}>
                <View style={[styles.productTop, isRtl && styles.rowRtl]}>
                  <View style={styles.productArt}>
                    <Text style={styles.productEmoji}>{product.emoji}</Text>
                    <Text style={styles.productCondition}>{product.condition}</Text>
                  </View>
                  <View style={[styles.productDetails, isRtl && styles.alignRight]}>
                    <View style={[styles.productTitleRow, isRtl && styles.rowRtl]}>
                      <Text numberOfLines={2} style={[styles.productName, isRtl && styles.textRtl]}>
                        {product.name}
                      </Text>
                      <Pressable
                        accessibilityLabel={favorite ? copy.removeFavorite : copy.addFavorite}
                        accessibilityRole="button"
                        onPress={() => toggleFavorite(product.id)}
                        style={styles.favoriteButton}>
                        <Text style={[styles.favoriteIcon, favorite && styles.favoriteActive]}>
                          {favorite ? '♥' : '♡'}
                        </Text>
                      </Pressable>
                    </View>
                    <Text style={[styles.price, isRtl && styles.textRtl]}>
                      {formatPrice(product.price, locale)} <Text style={styles.currency}>{copy.currency}</Text>
                    </Text>
                    <Text style={[styles.updatedAt, isRtl && styles.textRtl]}>
                      {copy.priceUpdated} {product.updatedAt}
                    </Text>
                    <View style={[styles.storeRow, isRtl && styles.rowRtl]}>
                      <Text style={styles.storeIcon}>▣</Text>
                      <Text numberOfLines={1} style={styles.storeName}>{product.store}</Text>
                      {product.verified && <Text style={styles.verifiedBadge}>✓</Text>}
                    </View>
                  </View>
                </View>

                <View style={styles.productDivider} />
                <View style={[styles.metaGrid, isRtl && styles.rowRtl]}>
                  <ProductMeta icon="⌖" label={copy.locationMeta} value={product.location} isRtl={isRtl} />
                  <ProductMeta icon="▰" label={copy.stockMeta} value={product.stock} isRtl={isRtl} />
                  <ProductMeta
                    icon="⇢"
                    label={copy.deliveryMeta}
                    value={`${product.delivery ? copy.available : copy.unavailable} · ${product.deliveryAreas} · ${product.deliveryFee}`}
                    isRtl={isRtl}
                  />
                  <ProductMeta icon="⌂" label={copy.pickupMeta} value={product.pickup} isRtl={isRtl} />
                </View>
                <View style={[styles.contactActions, isRtl && styles.rowRtl]}>
                  <ContactButton label={copy.callAction} icon="☎" onPress={() => showContactNotice(copy.callAction)} />
                  <ContactButton
                    label={copy.whatsappAction}
                    icon="◉"
                    onPress={() => showContactNotice(copy.whatsappAction)}
                    secondary
                  />
                  <ContactButton label={copy.chatAction} icon="✉" onPress={() => showContactNotice(copy.chatAction)} />
                </View>
              </View>
            );
          })
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>⌕</Text>
            <Text style={[styles.emptyTitle, isRtl && styles.textRtl]}>{copy.emptyTitle}</Text>
            <Text style={[styles.emptyText, isRtl && styles.textRtl]}>{copy.emptyBody}</Text>
          </View>
        )}
        <Text style={[styles.demoNotice, isRtl && styles.textRtl]}>{copy.demoNotice}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionHeading({ title, isRtl }: { title: string; isRtl: boolean }) {
  return <Text style={[styles.sectionTitle, isRtl && styles.textRtl]}>{title}</Text>;
}

function ProductMeta({
  icon,
  label,
  value,
  isRtl,
}: {
  icon: string;
  label: string;
  value: string;
  isRtl: boolean;
}) {
  return (
    <View style={[styles.metaItem, isRtl && styles.rowRtl]}>
      <Text style={styles.metaIcon}>{icon}</Text>
      <View style={[styles.metaCopy, isRtl && styles.alignRight]}>
        <Text style={[styles.metaLabel, isRtl && styles.textRtl]}>{label}</Text>
        <Text style={[styles.metaValue, isRtl && styles.textRtl]}>{value}</Text>
      </View>
    </View>
  );
}

function ContactButton({
  label,
  icon,
  onPress,
  secondary = false,
}: {
  label: string;
  icon: string;
  onPress: () => void;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.contactButton, secondary && styles.contactButtonSecondary]}>
      <Text style={[styles.contactIcon, secondary && styles.contactIconSecondary]}>{icon}</Text>
      <Text style={[styles.contactText, secondary && styles.contactTextSecondary]}>{label}</Text>
    </Pressable>
  );
}

function formatPrice(price: number, locale: Locale) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar' : 'en', {
    maximumFractionDigits: 0,
  }).format(price);
}

function getProductRelevance(
  product: { name: string; store: string; location: string; category: Category },
  query: string,
  category: Category,
) {
  const hasQuery = query.trim().length > 0;
  const queryMatch = hasQuery
    ? normalizeMarketplaceText(`${product.name} ${product.store} ${product.location}`).includes(
        normalizeMarketplaceText(query),
      )
    : undefined;
  const categoryMatch = category === 'all' ? undefined : product.category === category;
  const factors = [queryMatch, categoryMatch].filter(
    (value): value is boolean => value !== undefined,
  );
  return factors.length === 0
    ? 0.5
    : factors.reduce((total, matched) => total + Number(matched), 0) / factors.length;
}

function getAffinity(values: string[]) {
  if (values.length === 0) {
    return {};
  }
  const counts = values.reduce<Record<string, number>>((result, value) => {
    result[value] = (result[value] ?? 0) + 1;
    return result;
  }, {});
  const maximum = Math.max(...Object.values(counts));
  return Object.fromEntries(
    Object.entries(counts).map(([key, count]) => [key, count / maximum]),
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    alignSelf: 'center',
    gap: Spacing.three,
    maxWidth: 720,
    paddingHorizontal: Spacing.three,
    paddingBottom: 32,
    width: '100%',
  },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: Spacing.two,
  },
  brandBlock: {
    gap: 2,
  },
  brand: {
    color: palette.accent,
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  locationLabel: {
    color: palette.textSecondary,
    fontSize: 12,
  },
  locationButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
    minHeight: 48,
  },
  locationPin: {
    color: palette.accent,
    fontSize: 18,
  },
  locationText: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
  },
  chevron: {
    color: palette.textSecondary,
    fontSize: 20,
  },
  languageButton: {
    alignItems: 'center',
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 54,
    paddingHorizontal: 12,
  },
  languageButtonText: {
    color: palette.text,
    fontSize: 13,
    fontWeight: '700',
  },
  intro: {
    gap: 4,
    paddingTop: Spacing.two,
  },
  heading: {
    color: palette.text,
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 14,
  },
  searchIcon: {
    color: palette.accent,
    fontSize: 25,
  },
  searchInput: {
    color: palette.text,
    flex: 1,
    fontSize: 14,
    minHeight: 52,
    paddingVertical: 0,
  },
  filterButton: {
    alignItems: 'center',
    backgroundColor: palette.backgroundSelected,
    borderRadius: 11,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  filterIcon: {
    color: palette.accent,
    fontSize: 22,
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.one,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  categoryList: {
    gap: 8,
  },
  categoryChip: {
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 7,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  categoryChipSelected: {
    backgroundColor: palette.accent,
    borderColor: palette.accent,
  },
  categoryIcon: {
    fontSize: 16,
  },
  categoryText: {
    color: palette.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  categoryTextSelected: {
    color: palette.background,
  },
  seeAllButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    minHeight: 48,
    paddingHorizontal: 4,
  },
  seeAllText: {
    color: palette.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  seeAllArrow: {
    color: palette.accent,
    fontSize: 20,
  },
  rankingTabs: {
    backgroundColor: palette.surface,
    borderRadius: 14,
    flexDirection: 'row',
    padding: 4,
  },
  rankingTab: {
    alignItems: 'center',
    borderRadius: 11,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 4,
  },
  rankingTabSelected: {
    backgroundColor: palette.backgroundSelected,
  },
  rankingText: {
    color: palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  rankingTextSelected: {
    color: palette.accent,
    fontWeight: '800',
  },
  productCard: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: 14,
    padding: 14,
  },
  productTop: {
    flexDirection: 'row',
    gap: 12,
  },
  productArt: {
    alignItems: 'center',
    backgroundColor: palette.backgroundSelected,
    borderRadius: 14,
    height: 118,
    justifyContent: 'center',
    position: 'relative',
    width: 112,
  },
  productEmoji: {
    fontSize: 42,
  },
  productCondition: {
    backgroundColor: palette.surface,
    borderRadius: 8,
    bottom: 7,
    color: palette.text,
    fontSize: 10,
    fontWeight: '700',
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 3,
    position: 'absolute',
  },
  productDetails: {
    flex: 1,
    gap: 5,
    justifyContent: 'center',
  },
  productTitleRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 4,
  },
  productName: {
    color: palette.text,
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
  },
  favoriteButton: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    marginTop: -11,
    width: 48,
  },
  favoriteIcon: {
    color: palette.textSecondary,
    fontSize: 25,
  },
  favoriteActive: {
    color: palette.accent,
  },
  price: {
    color: palette.accent,
    fontSize: 18,
    fontWeight: '800',
  },
  currency: {
    color: palette.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  updatedAt: {
    color: palette.textSecondary,
    fontSize: 11,
  },
  storeRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
    marginTop: 2,
  },
  storeIcon: {
    color: palette.textSecondary,
    fontSize: 12,
  },
  storeName: {
    color: palette.text,
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '600',
  },
  verifiedBadge: {
    color: palette.background,
    backgroundColor: palette.accent,
    borderRadius: 8,
    fontSize: 10,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 4,
  },
  productDivider: {
    backgroundColor: palette.border,
    height: 1,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaItem: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 7,
    minWidth: '45%',
  },
  metaIcon: {
    color: palette.accent,
    fontSize: 15,
    marginTop: 1,
  },
  metaCopy: {
    flex: 1,
    gap: 2,
  },
  metaLabel: {
    color: palette.textSecondary,
    fontSize: 10,
  },
  metaValue: {
    color: palette.text,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 16,
  },
  contactActions: {
    flexDirection: 'row',
    gap: 8,
  },
  contactButton: {
    alignItems: 'center',
    backgroundColor: palette.accent,
    borderRadius: 12,
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 5,
  },
  contactButtonSecondary: {
    backgroundColor: palette.backgroundSelected,
    borderColor: palette.border,
    borderWidth: 1,
  },
  contactIcon: {
    color: palette.background,
    fontSize: 14,
  },
  contactIconSecondary: {
    color: palette.text,
  },
  contactText: {
    color: palette.background,
    fontSize: 11,
    fontWeight: '800',
  },
  contactTextSecondary: {
    color: palette.text,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderRadius: 18,
    gap: 8,
    padding: 28,
  },
  emptyIcon: {
    color: palette.accent,
    fontSize: 34,
  },
  emptyTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  emptyText: {
    color: palette.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  demoNotice: {
    color: palette.textSecondary,
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
  },
  rowRtl: {
    flexDirection: 'row-reverse',
  },
  alignRight: {
    alignItems: 'flex-end',
  },
  textRtl: {
    textAlign: 'right',
  },
});
