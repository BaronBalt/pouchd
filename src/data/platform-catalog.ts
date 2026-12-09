import { POUCH_TYPES, type CheckIn, type PouchType, type Repository } from './types';

/**
 * Which product types the app shows. Pouchd leaves out snus (a tobacco product) entirely,
 * on every platform, to stay clear of App Store guideline 1.4.3 and Play's tobacco rules.
 * The database still knows the type: this is the one place it is hidden.
 */
export const VISIBLE_POUCH_TYPES: readonly PouchType[] = POUCH_TYPES.filter((t) => t !== 'snus');

const visible = (type: PouchType) => VISIBLE_POUCH_TYPES.includes(type);
const visibleCheckIns = (list: CheckIn[]) => list.filter((c) => visible(c.product.type));

/** Wraps a repository so hidden product types never reach the screens. */
export function withPlatformCatalog(repo: Repository): Repository {
  if (VISIBLE_POUCH_TYPES.length === POUCH_TYPES.length) return repo;
  return {
    ...repo,
    async listProducts(opts = {}) {
      if (opts.type && !visible(opts.type)) return [];
      return (await repo.listProducts(opts)).filter((p) => visible(p.type));
    },
    async getFavorites(userId) {
      return (await repo.getFavorites(userId)).filter((f) => visible(f.product.type));
    },
    async listTopRated(opts = {}) {
      if (opts.type && !visible(opts.type)) return [];
      return (await repo.listTopRated(opts)).filter((p) => visible(p.type));
    },
    async getProduct(id) {
      const p = await repo.getProduct(id);
      return p && visible(p.type) ? p : null;
    },
    async listFeed() {
      return visibleCheckIns(await repo.listFeed());
    },
    async listProductCheckIns(productId, scope) {
      return visibleCheckIns(await repo.listProductCheckIns(productId, scope));
    },
    async listMyCheckIns() {
      return visibleCheckIns(await repo.listMyCheckIns());
    },
    async listUserCheckIns(userId) {
      return visibleCheckIns(await repo.listUserCheckIns(userId));
    },
    async getCheckIn(id) {
      const c = await repo.getCheckIn(id);
      return c && visible(c.product.type) ? c : null;
    },
  };
}
