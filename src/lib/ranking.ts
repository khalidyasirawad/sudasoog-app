export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type RankingSignals = {
  storeId: string;
  views7d: number;
  saves7d: number;
  contacts7d: number;
  freshnessUpdatedAt: string;
  coordinates?: Coordinates;
  responseRate: number;
  rating: number;
  verified: boolean;
  paidBoost: boolean;
};

export type RankingCandidate = RankingSignals & {
  id: string;
  price: number;
  category: string;
  relevance: number;
};

export type RankingContext = {
  now?: number;
  userLocation?: Coordinates;
  categoryAffinity?: Readonly<Record<string, number>>;
  storeAffinity?: Readonly<Record<string, number>>;
  mode?: 'relevant' | 'needed' | 'contacted' | 'priceLow' | 'priceHigh';
  maxDistanceKm?: number;
  freshnessHalfLifeDays?: number;
};

export function normalizeMarketplaceText(value: string) {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

export type FeedScore = {
  relevance: number;
  popularity: number;
  personalization: number;
  proximity: number;
  freshness: number;
  storeQuality: number;
  total: number;
};

export type RankedItem<T extends RankingCandidate> = {
  item: T;
  score: FeedScore;
};

const WEIGHTS = {
  relevance: 0.3,
  popularity: 0.2,
  personalization: 0.2,
  proximity: 0.1,
  freshness: 0.1,
  storeQuality: 0.1,
} as const;

const COLD_START_WEIGHTS = {
  popularity: 0.5,
  proximity: 0.25,
  freshness: 0.25,
} as const;

const DEFAULT_FRESHNESS_HALF_LIFE_DAYS = 7;
const DEFAULT_MAX_DISTANCE_KM = 50;
const DEFAULT_BOOST_WINDOW_SIZE = 5;

export function rankFeed<T extends RankingCandidate>(
  candidates: readonly T[],
  context: RankingContext = {},
): RankedItem<T>[] {
  const maxViews = Math.max(1, ...candidates.map((item) => nonNegative(item.views7d)));
  const maxSaves = Math.max(1, ...candidates.map((item) => nonNegative(item.saves7d)));
  const maxContacts = Math.max(1, ...candidates.map((item) => nonNegative(item.contacts7d)));
  const hasPersonalization =
    Object.keys(context.categoryAffinity ?? {}).length > 0 ||
    Object.keys(context.storeAffinity ?? {}).length > 0;
  const now = context.now ?? Date.now();
  const halfLifeMs =
    (context.freshnessHalfLifeDays ?? DEFAULT_FRESHNESS_HALF_LIFE_DAYS) * 24 * 60 * 60 * 1000;
  const maxDistanceKm = context.maxDistanceKm ?? DEFAULT_MAX_DISTANCE_KM;

  const ranked = candidates.map((item) => {
    const popularity =
      (0.2 * nonNegative(item.views7d)) / maxViews +
      (0.35 * nonNegative(item.saves7d)) / maxSaves +
      (0.45 * nonNegative(item.contacts7d)) / maxContacts;
    const personalization = hasPersonalization
      ? average([
          context.categoryAffinity?.[item.category],
          context.storeAffinity?.[item.storeId],
        ])
      : 0;
    const proximity = getProximity(item.coordinates, context.userLocation, maxDistanceKm);
    const freshness = getFreshness(item.freshnessUpdatedAt, now, halfLifeMs);
    const storeQuality =
      0.4 * clamp(item.responseRate) +
      0.3 * clamp(item.rating / 5) +
      0.3 * Number(item.verified);
    const relevance = clamp(item.relevance);
    const total = hasPersonalization
      ? relevance * WEIGHTS.relevance +
        popularity * WEIGHTS.popularity +
        personalization * WEIGHTS.personalization +
        proximity * WEIGHTS.proximity +
        freshness * WEIGHTS.freshness +
        storeQuality * WEIGHTS.storeQuality
      : popularity * COLD_START_WEIGHTS.popularity +
        proximity * COLD_START_WEIGHTS.proximity +
        freshness * COLD_START_WEIGHTS.freshness;

    return {
      item,
      score: {
        relevance,
        popularity,
        personalization,
        proximity,
        freshness,
        storeQuality,
        total,
      },
    };
  });

  ranked.sort((first, second) => {
    const mode = context.mode ?? 'relevant';
    if (mode === 'needed' && first.score.popularity !== second.score.popularity) {
      return second.score.popularity - first.score.popularity;
    }
    if (mode === 'contacted' && first.item.contacts7d !== second.item.contacts7d) {
      return nonNegative(second.item.contacts7d) - nonNegative(first.item.contacts7d);
    }
    if (mode === 'priceLow' && first.item.price !== second.item.price) {
      return first.item.price - second.item.price;
    }
    if (mode === 'priceHigh' && first.item.price !== second.item.price) {
      return second.item.price - first.item.price;
    }
    return second.score.total - first.score.total;
  });

  return applyBoostSlots(ranked);
}

function applyBoostSlots<T extends RankingCandidate>(ranked: RankedItem<T>[]) {
  const remaining = [...ranked];
  const feed: RankedItem<T>[] = [];

  while (remaining.length > 0) {
    const isBoostSlot = feed.length % DEFAULT_BOOST_WINDOW_SIZE === DEFAULT_BOOST_WINDOW_SIZE - 1;
    const next = isBoostSlot
      ? takeBest(remaining, (result) => result.item.paidBoost) ??
        takeBest(remaining, (result) => !result.item.paidBoost)
      : takeBest(remaining, (result) => !result.item.paidBoost);

    if (!next) {
      break;
    }
    feed.push(next);
  }

  return feed;
}

function takeBest<T extends RankingCandidate>(
  items: RankedItem<T>[],
  predicate: (result: RankedItem<T>) => boolean,
) {
  const index = items.findIndex(predicate);
  return index < 0 ? undefined : items.splice(index, 1)[0];
}

function getFreshness(updatedAt: string, now: number, halfLifeMs: number) {
  const timestamp = Date.parse(updatedAt);
  if (!Number.isFinite(timestamp) || !Number.isFinite(halfLifeMs) || halfLifeMs <= 0) {
    return 0;
  }
  const ageMs = Math.max(0, now - timestamp);
  return 2 ** (-ageMs / halfLifeMs);
}

function getProximity(
  productLocation: Coordinates | undefined,
  userLocation: Coordinates | undefined,
  maxDistanceKm: number,
) {
  if (!productLocation || !userLocation) {
    return 0.5;
  }
  if (!Number.isFinite(maxDistanceKm) || maxDistanceKm <= 0) {
    return 0;
  }
  const distanceKm = haversineDistanceKm(productLocation, userLocation);
  return clamp(1 - distanceKm / maxDistanceKm);
}

function haversineDistanceKm(first: Coordinates, second: Coordinates) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(first.latitude)) *
      Math.cos(radians(second.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function average(values: (number | undefined)[]) {
  const present = values.filter((value): value is number => value !== undefined);
  return present.length === 0
    ? 0
    : present.reduce((total, value) => total + clamp(value), 0) / present.length;
}

function clamp(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function nonNegative(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}
