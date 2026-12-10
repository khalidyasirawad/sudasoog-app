import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { useLocale } from '@/i18n/locale-context';
import { type Locale, translations } from '@/i18n/translations';
import { demoRankingSignals, demoUserLocation } from '@/lib/demo-ranking';
import { normalizeMarketplaceText, rankFeed } from '@/lib/ranking';

type Category = 'all' | 'electronics' | 'home' | 'vehicles';
type Condition = 'all' | 'new' | 'used';
type SortOrder = 'relevant' | 'priceLow' | 'priceHigh';
type SearchProduct = (typeof translations)[Locale]['products'][number];

const palette = Colors.dark;

export default function ExploreScreen() {
  const { locale } = useLocale();
  const copy = translations[locale];
  const isRtl = locale === 'ar';
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [category, setCategory] = useState<Category>('all');
  const [condition, setCondition] = useState<Condition>('all');
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [under500k, setUnder500k] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('relevant');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const products = useMemo(() => {
    const searchText = submittedQuery || query;
    const normalizedQuery = normalizeMarketplaceText(searchText);
    const filtered = copy.products.filter((product) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        normalizeMarketplaceText(`${product.name} ${product.store} ${product.location}`).includes(
          normalizedQuery,
        );
      const matchesCategory = category === 'all' || product.category === category;
      const matchesCondition =
        condition === 'all' ||
        product.condition === (condition === 'new' ? copy.newCondition : copy.usedCondition);
      const matchesDelivery = !deliveryOnly || product.delivery;
      const matchesVerified = !verifiedOnly || product.verified;
      const matchesPrice = !under500k || product.price < 500000;

      return (
        matchesQuery &&
        matchesCategory &&
        matchesCondition &&
        matchesDelivery &&
        matchesVerified &&
        matchesPrice
      );
    });
    const candidates = filtered.map((product) => {
      const signals = demoRankingSignals[product.id];
      if (!signals) {
        throw new Error(`Missing demo ranking signals for product "${product.id}"`);
      }
      return {
        ...product,
        ...signals,
        relevance: getSearchRelevance(product, searchText, category),
      };
    });

    const productsById = new Map(filtered.map((product) => [product.id, product] as const));
    return rankFeed(candidates, { mode: sortOrder, userLocation: demoUserLocation })
      .map((result) => productsById.get(result.item.id))
      .filter((product): product is SearchProduct => product !== undefined);
  }, [
    category,
    condition,
    copy.products,
    copy.newCondition,
    copy.usedCondition,
    deliveryOnly,
    query,
    sortOrder,
    submittedQuery,
    under500k,
    verifiedOnly,
  ]);

  const submitSearch = (value: string) => {
    const trimmed = value.trim();
    setSubmittedQuery(trimmed);
    if (trimmed) {
      setRecentSearches((current) => [
        trimmed,
        ...current.filter(
          (item) =>
            normalizeMarketplaceText(item) !== normalizeMarketplaceText(trimmed),
        ),
      ].slice(0, 5));
    }
  };

  const clearFilters = () => {
    setCategory('all');
    setCondition('all');
    setDeliveryOnly(false);
    setVerifiedOnly(false);
    setUnder500k(false);
    setSortOrder('relevant');
  };

  const selectSearch = (term: string) => {
    setQuery(term);
    submitSearch(term);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={[styles.header, isRtl && styles.rowRtl]}>
          <View style={isRtl && styles.alignRight}>
            <Text style={[styles.title, isRtl && styles.textRtl]}>{copy.exploreTitle}</Text>
            <Text style={[styles.subtitle, isRtl && styles.textRtl]}>{copy.exploreSubtitle}</Text>
          </View>
          <Text style={styles.headerIcon}>⌕</Text>
        </View>

        <View style={[styles.searchBox, isRtl && styles.rowRtl]}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            accessibilityLabel={copy.searchPlaceholder}
            autoCapitalize="none"
            onChangeText={(value) => {
              setQuery(value);
              setSubmittedQuery('');
            }}
            onSubmitEditing={({ nativeEvent }) => submitSearch(nativeEvent.text)}
            placeholder={copy.searchPlaceholder}
            placeholderTextColor={palette.textSecondary}
            returnKeyType="search"
            style={[styles.searchInput, isRtl && styles.textRtl]}
            textAlign={isRtl ? 'right' : 'left'}
            value={query}
          />
          {query.length > 0 && (
            <Pressable
              accessibilityLabel={copy.clearSearch}
              accessibilityRole="button"
              onPress={() => {
                setQuery('');
                setSubmittedQuery('');
              }}
              style={styles.clearButton}>
              <Text style={styles.clearIcon}>×</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityLabel={copy.searchAction}
            accessibilityRole="button"
            onPress={() => submitSearch(query)}
            style={styles.searchButton}>
            <Text style={styles.searchButtonText}>{copy.searchAction}</Text>
          </Pressable>
        </View>

        {query.trim().length === 0 && (
          <View style={styles.recentSection}>
            <View style={[styles.sectionHeadingRow, isRtl && styles.rowRtl]}>
              <Text style={[styles.sectionTitle, isRtl && styles.textRtl]}>
                {recentSearches.length > 0 ? copy.recentSearches : copy.suggestedSearches}
              </Text>
              {recentSearches.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setRecentSearches([])}
                  style={styles.clearHistoryButton}>
                  <Text style={styles.clearHistoryText}>{copy.clearHistory}</Text>
                </Pressable>
              )}
            </View>
            <View style={[styles.chipList, isRtl && styles.rowRtl]}>
              {(recentSearches.length > 0 ? recentSearches : copy.searchSuggestions).map((term) => (
                <Pressable
                  accessibilityRole="button"
                  key={term}
                  onPress={() => selectSearch(term)}
                  style={[styles.chip, isRtl && styles.rowRtl]}>
                  <Text style={styles.chipIcon}>{recentSearches.length > 0 ? '◷' : '⌕'}</Text>
                  <Text style={styles.chipText}>{term}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <View style={[styles.sectionHeadingRow, isRtl && styles.rowRtl]}>
          <Text style={[styles.sectionTitle, isRtl && styles.textRtl]}>{copy.filterTitle}</Text>
          <Pressable accessibilityRole="button" onPress={clearFilters} style={styles.clearHistoryButton}>
            <Text style={styles.clearHistoryText}>{copy.clearFilters}</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.chipList, isRtl && styles.rowRtl]}
          horizontal
          showsHorizontalScrollIndicator={false}>
          {copy.categories.map((item) => (
            <FilterChip
              key={item.id}
              label={item.label}
              onPress={() => setCategory(item.id)}
              selected={category === item.id}
            />
          ))}
          <FilterChip
            label={copy.deliveryFilter}
            onPress={() => setDeliveryOnly((current) => !current)}
            selected={deliveryOnly}
          />
          <FilterChip
            label={copy.verifiedFilter}
            onPress={() => setVerifiedOnly((current) => !current)}
            selected={verifiedOnly}
          />
          <FilterChip
            label={copy.priceFilter}
            onPress={() => setUnder500k((current) => !current)}
            selected={under500k}
          />
          <FilterChip
            label={copy.newCondition}
            onPress={() => setCondition(condition === 'new' ? 'all' : 'new')}
            selected={condition === 'new'}
          />
          <FilterChip
            label={copy.usedCondition}
            onPress={() => setCondition(condition === 'used' ? 'all' : 'used')}
            selected={condition === 'used'}
          />
        </ScrollView>

        <View style={[styles.resultsHeader, isRtl && styles.rowRtl]}>
          <Text style={[styles.resultCount, isRtl && styles.textRtl]}>
            {copy.resultCount.replace('{count}', formatNumber(products.length, locale))}
          </Text>
          <View style={[styles.headerControls, isRtl && styles.rowRtl]}>
            <Pressable
              accessibilityLabel={copy.sortLabel}
              accessibilityRole="button"
              onPress={() =>
                setSortOrder((current) =>
                  current === 'relevant' ? 'priceLow' : current === 'priceLow' ? 'priceHigh' : 'relevant',
                )
              }
              style={[styles.controlButton, isRtl && styles.rowRtl]}>
              <Text style={styles.controlIcon}>⇅</Text>
              <Text style={styles.controlText}>{copy.sortOptions[sortOrder]}</Text>
            </Pressable>
            <View style={[styles.viewToggle, isRtl && styles.rowRtl]}>
              <ViewToggleButton
                label={copy.listView}
                onPress={() => setViewMode('list')}
                selected={viewMode === 'list'}
                icon="☷"
              />
              <ViewToggleButton
                label={copy.mapView}
                onPress={() => setViewMode('map')}
                selected={viewMode === 'map'}
                icon="⌖"
              />
            </View>
          </View>
        </View>

        {products.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>⌕</Text>
            <Text style={[styles.emptyTitle, isRtl && styles.textRtl]}>{copy.emptyTitle}</Text>
            <Text style={[styles.emptyBody, isRtl && styles.textRtl]}>{copy.emptyBody}</Text>
            <Pressable accessibilityRole="button" onPress={clearFilters} style={styles.resetButton}>
              <Text style={styles.resetButtonText}>{copy.clearFilters}</Text>
            </Pressable>
          </View>
        ) : viewMode === 'map' ? (
          <MapPreview
            locale={locale}
            products={products}
            isRtl={isRtl}
            mapTitle={copy.mapPreviewTitle}
            mapNotice={copy.mapPreviewNotice}
            currency={copy.currency}
          />
        ) : (
          <View style={styles.resultsList}>
            {products.map((product) => (
              <ProductResult
                key={product.id}
                product={product}
                locale={locale}
                isRtl={isRtl}
                currency={copy.currency}
                priceUpdated={copy.priceUpdated}
                deliveryAvailable={copy.available}
                deliveryUnavailable={copy.unavailable}
                verifiedLabel={copy.verifiedLabel}
              />
            ))}
          </View>
        )}
        <Text style={[styles.demoNotice, isRtl && styles.textRtl]}>{copy.demoNotice}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function FilterChip({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function ViewToggleButton({
  label,
  icon,
  onPress,
  selected,
}: {
  label: string;
  icon: string;
  onPress: () => void;
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.viewToggleButton, selected && styles.viewToggleButtonSelected]}>
      <Text style={[styles.viewIcon, selected && styles.viewIconSelected]}>{icon}</Text>
    </Pressable>
  );
}

function ProductResult({
  product,
  locale,
  isRtl,
  currency,
  priceUpdated,
  deliveryAvailable,
  deliveryUnavailable,
  verifiedLabel,
}: {
  product: SearchProduct;
  locale: Locale;
  isRtl: boolean;
  currency: string;
  priceUpdated: string;
  deliveryAvailable: string;
  deliveryUnavailable: string;
  verifiedLabel: string;
}) {
  return (
    <View style={[styles.productCard, isRtl && styles.rowRtl]}>
      <View style={styles.productArt}>
        <Text style={styles.productEmoji}>{product.emoji}</Text>
      </View>
      <View style={[styles.productDetails, isRtl && styles.alignRight]}>
        <Text numberOfLines={2} style={[styles.productName, isRtl && styles.textRtl]}>
          {product.name}
        </Text>
        <Text style={[styles.price, isRtl && styles.textRtl]}>
          {formatNumber(product.price, locale)} {currency}
        </Text>
        <Text style={[styles.priceDate, isRtl && styles.textRtl]}>
          {priceUpdated} {product.updatedAt}
        </Text>
        <Text numberOfLines={1} style={[styles.storeName, isRtl && styles.textRtl]}>
          {product.store}{product.verified ? ` · ${verifiedLabel} ✓` : ''}
        </Text>
        <Text numberOfLines={1} style={[styles.productMeta, isRtl && styles.textRtl]}>
          {product.location} · {product.condition}
        </Text>
        <Text numberOfLines={2} style={[styles.productMeta, isRtl && styles.textRtl]}>
          {product.delivery ? deliveryAvailable : deliveryUnavailable}
          {product.delivery ? ` · ${product.deliveryAreas} · ${product.deliveryFee}` : ''}
          {` · ${product.pickup}`}
        </Text>
      </View>
    </View>
  );
}

function MapPreview({
  products,
  isRtl,
  mapTitle,
  mapNotice,
  currency,
  locale,
}: {
  products: readonly SearchProduct[];
  isRtl: boolean;
  mapTitle: string;
  mapNotice: string;
  currency: string;
  locale: Locale;
}) {
  return (
    <View style={styles.mapPreview}>
      <View style={styles.mapGrid} />
      <View style={styles.mapMessage}>
        <Text style={styles.mapTitle}>{mapTitle}</Text>
        <Text style={styles.mapNotice}>{mapNotice}</Text>
      </View>
      <View style={styles.mapResults}>
        {products.map((product) => (
          <View key={product.id} style={[styles.mapResult, isRtl && styles.rowRtl]}>
            <Text style={styles.mapPin}>⌖</Text>
            <View style={[styles.mapResultCopy, isRtl && styles.alignRight]}>
              <Text style={[styles.mapStore, isRtl && styles.textRtl]}>{product.store}</Text>
              <Text style={[styles.mapLocation, isRtl && styles.textRtl]}>{product.location}</Text>
            </View>
            <Text style={styles.mapPrice}>
              {formatNumber(product.price, locale)} {currency}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function getSearchRelevance(
  product: SearchProduct,
  query: string,
  category: Category,
) {
  const factors = [
    query.trim().length > 0
      ? normalizeMarketplaceText(`${product.name} ${product.store} ${product.location}`).includes(
          normalizeMarketplaceText(query),
        )
      : undefined,
    category !== 'all' ? product.category === category : undefined,
  ].filter((value): value is boolean => value !== undefined);
  return factors.length === 0
    ? 0.5
    : factors.reduce((total, matched) => total + Number(matched), 0) / factors.length;
}

function formatNumber(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar' : 'en', {
    maximumFractionDigits: 0,
  }).format(value);
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: palette.background,
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    gap: 16,
    maxWidth: 720,
    paddingBottom: 32,
    paddingHorizontal: 16,
    width: '100%',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
  },
  title: {
    color: palette.text,
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.textSecondary,
    fontSize: 13,
    marginTop: 4,
  },
  headerIcon: {
    color: palette.accent,
    fontSize: 34,
  },
  searchBox: {
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 56,
    paddingHorizontal: 12,
  },
  searchIcon: {
    color: palette.accent,
    fontSize: 24,
  },
  searchInput: {
    color: palette.text,
    flex: 1,
    fontSize: 14,
    minHeight: 52,
    paddingVertical: 0,
  },
  clearButton: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    width: 40,
  },
  clearIcon: {
    color: palette.textSecondary,
    fontSize: 24,
  },
  searchButton: {
    alignItems: 'center',
    backgroundColor: palette.accent,
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  searchButtonText: {
    color: palette.background,
    fontSize: 12,
    fontWeight: '800',
  },
  recentSection: {
    gap: 10,
  },
  sectionHeadingRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  clearHistoryButton: {
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 5,
  },
  clearHistoryText: {
    color: palette.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  chipList: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
  },
  chipSelected: {
    backgroundColor: palette.accent,
    borderColor: palette.accent,
  },
  chipIcon: {
    color: palette.textSecondary,
    fontSize: 14,
  },
  chipText: {
    color: palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: palette.background,
  },
  resultsHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  resultCount: {
    color: palette.textSecondary,
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  headerControls: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
  },
  controlButton: {
    alignItems: 'center',
    borderColor: palette.border,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  controlIcon: {
    color: palette.accent,
    fontSize: 16,
  },
  controlText: {
    color: palette.text,
    fontSize: 10,
    fontWeight: '700',
  },
  viewToggle: {
    backgroundColor: palette.surface,
    borderRadius: 11,
    flexDirection: 'row',
    padding: 3,
  },
  viewToggleButton: {
    alignItems: 'center',
    borderRadius: 8,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  viewToggleButtonSelected: {
    backgroundColor: palette.backgroundSelected,
  },
  viewIcon: {
    color: palette.textSecondary,
    fontSize: 19,
  },
  viewIconSelected: {
    color: palette.accent,
  },
  resultsList: {
    gap: 10,
  },
  productCard: {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 12,
  },
  productArt: {
    alignItems: 'center',
    backgroundColor: palette.backgroundSelected,
    borderRadius: 12,
    height: 112,
    justifyContent: 'center',
    width: 94,
  },
  productEmoji: {
    fontSize: 36,
  },
  productDetails: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
  },
  productName: {
    color: palette.text,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  price: {
    color: palette.accent,
    fontSize: 16,
    fontWeight: '800',
  },
  priceDate: {
    color: palette.textSecondary,
    fontSize: 10,
  },
  storeName: {
    color: palette.text,
    fontSize: 11,
    fontWeight: '700',
  },
  productMeta: {
    color: palette.textSecondary,
    fontSize: 10,
    lineHeight: 14,
  },
  mapPreview: {
    backgroundColor: palette.backgroundSelected,
    borderColor: palette.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
    overflow: 'hidden',
    padding: 14,
  },
  mapGrid: {
    backgroundColor: palette.backgroundSelected,
    opacity: 0.5,
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  mapMessage: {
    backgroundColor: palette.surface,
    borderRadius: 14,
    gap: 4,
    padding: 14,
  },
  mapTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  mapNotice: {
    color: palette.textSecondary,
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
  },
  mapResults: {
    gap: 8,
  },
  mapResult: {
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 9,
    minHeight: 60,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  mapPin: {
    color: palette.accent,
    fontSize: 22,
  },
  mapResultCopy: {
    flex: 1,
    gap: 3,
  },
  mapStore: {
    color: palette.text,
    fontSize: 11,
    fontWeight: '700',
  },
  mapLocation: {
    color: palette.textSecondary,
    fontSize: 10,
  },
  mapPrice: {
    color: palette.accent,
    fontSize: 11,
    fontWeight: '800',
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: palette.surface,
    borderRadius: 18,
    gap: 8,
    padding: 24,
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
  emptyBody: {
    color: palette.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  resetButton: {
    alignItems: 'center',
    backgroundColor: palette.backgroundSelected,
    borderRadius: 11,
    justifyContent: 'center',
    marginTop: 4,
    minHeight: 48,
    paddingHorizontal: 18,
  },
  resetButtonText: {
    color: palette.accent,
    fontSize: 12,
    fontWeight: '800',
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
