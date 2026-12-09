// The website never runs the app, so it has no push notifications.
import type { Language } from '@/i18n';

export async function forgetPushToken() {}
export async function pushPermissionDenied() {
  return false;
}
export function usePushNotifications(_enabled: boolean, _language: Language) {}
