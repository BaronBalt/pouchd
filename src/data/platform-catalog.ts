import { Platform } from 'react-native';

import { POUCH_TYPES, type CheckIn, type PouchType, type Repository } from './types';

/**
 * Which product types this platform shows. The iOS app leaves out snus (a tobacco product)
 * entirely, to stay clear of App Store guideline 1.4.3; Android and the web show everything.
 * The database is the same for all: this is the one place the difference is made.
 */
export const VISIBLE_POUCH_TYPES: readonly PouchType[] =
  Platform.OS === 'ios' ? POUCH_TYPES.filter((t) => t !== 'snus') : POUCH_TYPES;

/** Whether this platform's catalog includes snus; texts naming the products follow it. */
export const showsSnus = VISIBLE_POUCH_TYPES.includes('snus');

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
