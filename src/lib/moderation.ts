import { router } from 'expo-router';

import { invalidateQueries, repo, type Profile, type ReportTarget } from '@/data';
import type { I18nT } from '@/i18n';

import { confirmDestructive, notify } from './confirm';

export function openReport(type: ReportTarget, id: string) {
  router.push({ pathname: '/report', params: { type, id } });
}

/** Asks first, then blocks. Resolves to true if the user was blocked. */
export async function blockWithConfirm(t: I18nT, user: Profile): Promise<boolean> {
  const ok = await confirmDestructive(
    t('block.confirmTitle', { name: user.displayName }),
    t('block.confirmBody'),
    t('block.action'),
    t('friends.cancel'),
  );
  if (!ok) return false;
  try {
    await repo.blockUser(user.id);
    invalidateQueries();
    return true;
  } catch {
    notify(t('block.error'));
    return false;
  }
}

export async function unblock(t: I18nT, userId: string) {
  try {
    await repo.unblockUser(userId);
    invalidateQueries();
  } catch {
    notify(t('block.error'));
  }
}
