import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { invalidateQueries, repo } from '@/data';
import type { Language } from '@/i18n';

// Notifications that arrive while the app is open still show as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let currentToken: string | null = null;

/**
 * Asks for permission (once; iOS remembers the answer) and stores this device's push
 * token for the signed-in user. Simulators and the web get no token.
 */
async function registerForPush(language: Language) {
  if (!Device.isDevice) return;
  const settings = await Notifications.getPermissionsAsync();
  let granted = settings.granted || settings.ios?.status === IosAuthorizationStatus.PROVISIONAL;
  if (!granted && settings.canAskAgain) {
    granted = (await Notifications.requestPermissionsAsync()).granted;
  }
  if (!granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Pouchd',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  currentToken = data;
  await repo.registerPushToken(data, language);
}

/** Before signing out: this device stops getting the account's notifications. */
export async function forgetPushToken() {
  if (!currentToken) return;
  const token = currentToken;
  currentToken = null;
  await repo.unregisterPushToken(token).catch(() => {});
}

/** Whether the system lets Pouchd show notifications (for the hint in Settings). */
export async function pushPermissionDenied() {
  const s = await Notifications.getPermissionsAsync();
  return !s.granted && !s.canAskAgain;
}

/**
 * While signed in: registers for push (again when the language changes, so the texts
 * follow it), opens the right page when a notification is tapped, and refreshes the
 * unread count when one arrives.
 */
export function usePushNotifications(enabled: boolean, language: Language) {
  useEffect(() => {
    if (!enabled) return;
    registerForPush(language).catch((e) => {
      if (__DEV__) console.warn('[push]', e);
    });
  }, [enabled, language]);

  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!enabled || !response) return;
    const url = response.notification.request.content.data?.url;
    Notifications.clearLastNotificationResponse();
    invalidateQueries();
    if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
  }, [enabled, response]);

  useEffect(() => {
    if (!enabled) return;
    const sub = Notifications.addNotificationReceivedListener(() => invalidateQueries());
    return () => sub.remove();
  }, [enabled]);
}
