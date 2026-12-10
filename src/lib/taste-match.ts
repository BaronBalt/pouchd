import type { CheckIn, Product } from '@/data';

/** Two people need this many pouches rated in common for a match score. */
export const MIN_COMMON_FOR_MATCH = 3;

export interface TasteMatch {
  /** 0–100, or null with fewer than MIN_COMMON_FOR_MATCH pouches rated by both. */
  score: number | null;
  common: number;
  /** Pouches you both rated 4 or higher. */
  bothLike: Product[];
  /** Pouches they rated 4 or higher that you haven't checked in. */
  picks: { product: Product; rating: number }[];
}

function averages(checkIns: CheckIn[]) {
  const map = new Map<string, { product: Product; sum: number; n: number }>();
  for (const c of checkIns) {
    if (c.rating == null) continue;
    const e = map.get(c.product.id) ?? { product: c.product, sum: 0, n: 0 };
    e.sum += c.rating;
    e.n++;
    map.set(c.product.id, e);
  }
  return new Map([...map].map(([id, e]) => [id, { product: e.product, rating: e.sum / e.n }]));
}

/**
 * How alike two people's ratings are: 100 means the same rating on every pouch you both
 * rated, 0 means as far apart as the scale allows (half a star against five stars).
 */
export function tasteMatch(mine: CheckIn[], theirs: CheckIn[]): TasteMatch {
  const a = averages(mine);
  const b = averages(theirs);
  const common = [...a.keys()].filter((id) => b.has(id));
  const diff = common.reduce((s, id) => s + Math.abs(a.get(id)!.rating - b.get(id)!.rating), 0);
  const tried = new Set(mine.map((c) => c.product.id));
  return {
    score:
      common.length >= MIN_COMMON_FOR_MATCH
        ? Math.round(100 * (1 - diff / common.length / 4.5))
        : null,
    common: common.length,
    bothLike: common
      .filter((id) => a.get(id)!.rating >= 4 && b.get(id)!.rating >= 4)
      .map((id) => a.get(id)!.product)
      .slice(0, 5),
    picks: [...b.values()]
      .filter((e) => e.rating >= 4 && !tried.has(e.product.id))
      .sort((x, y) => y.rating - x.rating)
      .slice(0, 5),
  };
}
