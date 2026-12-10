import type { CheckIn, CheckInTag, Flavor, Product } from '@/data';

export interface Counted<T> {
  key: T;
  count: number;
  /** Average of the rated check-ins among them, or null when none were rated. */
  avgRating: number | null;
}

export interface Stats {
  checkIns: number;
  uniqueProducts: number;
  brands: number;
  avgRating: number | null;
  /** Check-ins per month, oldest first: twelve months, or the twelve of the chosen year. */
  months: { month: Date; count: number }[];
  topBrands: Counted<string>[];
  flavors: Counted<Flavor>[];
  tags: Counted<CheckInTag>[];
  /** Average nicotine per pouch over nicotine check-ins, in mg, or null. */
  avgNicotineMg: number | null;
  strongest: Product | null;
  /** Your own highest rated pouches, by your average for each. */
  topRated: { product: Product; rating: number }[];
}

/** Years that have check-ins, newest first. */
export const yearsOf = (checkIns: CheckIn[]) =>
  [...new Set(checkIns.map((c) => new Date(c.createdAt).getFullYear()))].sort((a, b) => b - a);

function countBy<T>(checkIns: CheckIn[], keys: (c: CheckIn) => T[]): Counted<T>[] {
  const map = new Map<T, { count: number; sum: number; rated: number }>();
  for (const c of checkIns) {
    for (const key of keys(c)) {
      const e = map.get(key) ?? { count: 0, sum: 0, rated: 0 };
      e.count++;
      if (c.rating != null) {
        e.sum += c.rating;
        e.rated++;
      }
      map.set(key, e);
    }
  }
  return [...map]
    .map(([key, e]) => ({ key, count: e.count, avgRating: e.rated ? e.sum / e.rated : null }))
    .sort((a, b) => b.count - a.count || (b.avgRating ?? 0) - (a.avgRating ?? 0));
}

/** Everything on the statistics screen, for all time or one year. */
export function computeStats(all: CheckIn[], year: number | null, now = new Date()): Stats {
  const checkIns = year ? all.filter((c) => new Date(c.createdAt).getFullYear() === year) : all;
  const rated = checkIns.filter((c) => c.rating != null);
  const nicotine = checkIns.filter((c) => c.product.type === 'nicotine');

  const end = year ? new Date(year, 11, 1) : new Date(now.getFullYear(), now.getMonth(), 1);
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = new Date(end.getFullYear(), end.getMonth() - 11 + i, 1);
    const count = checkIns.filter((c) => {
      const d = new Date(c.createdAt);
      return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
    }).length;
    return { month, count };
  });

  const byProduct = new Map<string, { product: Product; sum: number; n: number }>();
  for (const c of rated) {
    const e = byProduct.get(c.product.id) ?? { product: c.product, sum: 0, n: 0 };
    e.sum += c.rating!;
    e.n++;
    byProduct.set(c.product.id, e);
  }

  return {
    checkIns: checkIns.length,
    uniqueProducts: new Set(checkIns.map((c) => c.product.id)).size,
    brands: new Set(checkIns.map((c) => c.product.brand)).size,
    avgRating: rated.length ? rated.reduce((s, c) => s + c.rating!, 0) / rated.length : null,
    months,
    topBrands: countBy(checkIns, (c) => [c.product.brand]).slice(0, 5),
    flavors: countBy(checkIns, (c) => [c.product.flavor]),
    tags: countBy(checkIns, (c) => c.tags).slice(0, 8),
    avgNicotineMg: nicotine.length
      ? nicotine.reduce((s, c) => s + c.product.strengthMg, 0) / nicotine.length
      : null,
    strongest: nicotine.reduce<Product | null>(
      (best, c) => (!best || c.product.strengthMg > best.strengthMg ? c.product : best),
      null,
    ),
    topRated: [...byProduct.values()]
      .map((e) => ({ product: e.product, rating: e.sum / e.n }))
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 5),
  };
}
