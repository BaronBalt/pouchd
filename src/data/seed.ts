import catalog from './catalog.generated.json';
import type { CheckInBase, Comment, Product, Profile } from './types';

/** The full catalog, generated from supabase/catalog.csv by `npm run build-seed`. */
export const seedProducts = catalog as Product[];

export const seedProfiles: Profile[] = [
  {
    id: 'me',
    username: 'you',
    displayName: 'You',
    onboarded: false,
    avatarUrl: null,
    bannerUrl: null,
    premium: false,
    bannerColor: null,
    bio: null,
  },
  {
    id: 'u1',
    username: 'ella',
    displayName: 'Ella P.',
    onboarded: true,
    avatarUrl: null,
    bannerUrl: null,
    premium: true,
    bannerColor: '#A855F7',
    bio: 'Mint, alltid mint.',
  },
  {
    id: 'u2',
    username: 'oskar',
    displayName: 'Oskar L.',
    onboarded: true,
    avatarUrl: null,
    bannerUrl: null,
    premium: false,
    bannerColor: null,
    bio: null,
  },
  {
    id: 'u3',
    username: 'maja',
    displayName: 'Maja S.',
    onboarded: true,
    avatarUrl: null,
    bannerUrl: null,
    premium: false,
    bannerColor: null,
    bio: null,
  },
];

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const product = (id: string) => {
  const p = seedProducts.find((x) => x.id === id);
  if (!p) throw new Error(`Demo seed: no product ${id} in the catalog`);
  return p;
};
const profile = (id: string) => seedProfiles.find((p) => p.id === id)!;

export const seedCheckIns: CheckInBase[] = [
  {
    id: 'c1',
    user: profile('u1'),
    product: product('zyn-cool-mint-6'),
    rating: 4,
    note: 'Smooth, no burn.',
    location: 'Södermalm',
    tags: ['mint', 'cooling', 'slim'],
    photoUrl: null,
    createdAt: minutesAgo(12),
  },
  {
    id: 'c2',
    user: profile('u2'),
    product: product('siberia-80-c-extremely-strong-white-dry-portion-34-4'),
    rating: 4.5,
    note: 'Kicks like a mule.',
    location: null,
    tags: [],
    photoUrl: null,
    createdAt: minutesAgo(95),
  },
  {
    id: 'c3',
    user: profile('u3'),
    product: product('lewa-power-spearmint-50'),
    rating: 3.5,
    note: 'Nice before the gym.',
    location: 'jobbet',
    tags: [],
    photoUrl: null,
    createdAt: minutesAgo(240),
  },
  {
    id: 'c4',
    user: profile('u1'),
    product: product('loop-jalapeno-lime-5-9'),
    rating: 3,
    note: '',
    location: null,
    tags: [],
    photoUrl: null,
    createdAt: minutesAgo(60 * 26),
  },
  {
    id: 'c5',
    user: profile('u2'),
    product: product('general-white-portion-7-2'),
    rating: 5,
    note: 'The classic.',
    location: 'Möllevången',
    tags: [],
    photoUrl: null,
    createdAt: minutesAgo(60 * 50),
  },
  {
    id: 'c6',
    user: profile('u3'),
    product: product('velo-freezing-peppermint-10-9'),
    rating: 4,
    note: 'Freezing indeed.',
    location: null,
    tags: [],
    photoUrl: null,
    createdAt: minutesAgo(60 * 72),
  },
];

/** Who liked which check-in: check-in id → user ids. */
export const seedLikes: Record<string, string[]> = {
  c1: ['u2', 'u3'],
  c2: ['u1'],
  c3: ['u1', 'u2'],
};

export const seedComments: Comment[] = [
  {
    id: 'm1',
    checkInId: 'c1',
    user: profile('u2'),
    body: 'Agreed, my go-to.',
    createdAt: minutesAgo(8),
    parentId: null,
  },
  {
    id: 'm2',
    checkInId: 'c2',
    user: profile('u3'),
    body: 'Way too strong for me 😅',
    createdAt: minutesAgo(70),
    parentId: null,
  },
  {
    id: 'm3',
    checkInId: 'c2',
    user: profile('u2'),
    body: '@maja Takes some getting used to.',
    createdAt: minutesAgo(60),
    parentId: 'm2',
  },
];

/** Demo friendships: you and Ella are friends, Oskar has asked to be your friend. */
export const seedFriendships: { from: string; to: string; accepted: boolean }[] = [
  { from: 'me', to: 'u1', accepted: true },
  { from: 'u2', to: 'me', accepted: false },
];
