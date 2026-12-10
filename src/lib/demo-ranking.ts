import type { Coordinates, RankingSignals } from '@/lib/ranking';

export const demoUserLocation: Coordinates = {
  latitude: 15.5007,
  longitude: 32.5599,
};

export const demoRankingSignals: Readonly<Record<string, RankingSignals>> = {
  'phone-001': {
    storeId: 'store-nile-electronics',
    views7d: 460,
    saves7d: 58,
    contacts7d: 31,
    freshnessUpdatedAt: '2026-10-25T09:00:00.000Z',
    coordinates: { latitude: 15.5007, longitude: 32.5599 },
    responseRate: 0.92,
    rating: 4.7,
    verified: true,
    paidBoost: false,
  },
  'sofa-002': {
    storeId: 'store-sudanese-furniture',
    views7d: 280,
    saves7d: 36,
    contacts7d: 42,
    freshnessUpdatedAt: '2026-10-24T11:30:00.000Z',
    coordinates: { latitude: 15.6445, longitude: 32.4777 },
    responseRate: 0.84,
    rating: 4.5,
    verified: false,
    paidBoost: false,
  },
  'bike-003': {
    storeId: 'store-transport-showroom',
    views7d: 195,
    saves7d: 21,
    contacts7d: 16,
    freshnessUpdatedAt: '2026-10-23T14:15:00.000Z',
    coordinates: { latitude: 15.6101, longitude: 32.5342 },
    responseRate: 0.78,
    rating: 4.2,
    verified: true,
    paidBoost: false,
  },
};
