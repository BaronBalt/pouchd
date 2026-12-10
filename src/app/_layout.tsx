import { Roboto_500Medium } from '@expo-google-fonts/roboto/500Medium';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { PublicSite } from '@/components/public-site';
import { Colors } from '@/constants/theme';
import { AgeGateProvider, useAgeGate } from '@/hooks/use-age-gate';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { I18nProvider, useI18n } from '@/i18n';
import { usePushNotifications } from '@/lib/push';

SplashScreen.preventAutoHideAsync();

const isIOS = Platform.OS === 'ios';
// The published website only shows the privacy policy and terms; the app runs on iOS and
// Android. The web dev server still runs the whole app, for demo-mode testing.
const isPublicWeb = Platform.OS === 'web' && !__DEV__;

function RootStack() {
  const { ready: ageReady, confirmed } = useAgeGate();
  const { status } = useAuth();
  const { t, language } = useI18n();
  usePushNotifications(confirmed && status === 'signedIn', language);
  // Roboto Medium is required by Google's sign-in button guidelines.
  const [fontsLoaded, fontError] = useFonts({ Roboto_500Medium });
  const ready = ageReady && status !== 'loading' && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Order of gates: age → sign-in → pick username → app.
  const showApp = confirmed && status === 'signedIn';

  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Protected guard={showApp}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="product/[id]"
          options={{ title: '', headerTransparent: Platform.OS === 'ios', headerLargeTitle: false }}
        />
        {/* Full pages pushed on top of the tabs (not sheets). Pages opened straight from a
            tab get the see-through header: the tabs have no header, and an opaque one that
            appears during the push sometimes left the page laid out behind it. With a
            see-through header the list insets itself whenever the header settles. */}
        <Stack.Screen
          name="check-in/new/[productId]"
          options={{ title: t('checkIn.title'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="check-in/edit/[id]"
          options={{ title: t('checkIn.editTitle'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="scan/index"
          options={{ presentation: 'fullScreenModal', headerShown: false }}
        />
        <Stack.Screen
          name="scan/link"
          options={{ title: t('scan.linkTitle'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="check-in/[id]"
          options={{ title: t('checkInDetail.title'), headerTransparent: Platform.OS === 'ios' }}
        />
        <Stack.Screen
          name="user/[id]"
          options={{ title: '', headerTransparent: Platform.OS === 'ios' }}
        />
        <Stack.Screen
          name="friends"
          options={{
            title: t('friends.title'),
            headerTransparent: Platform.OS === 'ios',
          }}
        />
        <Stack.Screen name="report" options={{ title: t('report.title') }} />
        <Stack.Screen name="brand-claim" options={{ title: t('brandClaim.title') }} />
        <Stack.Screen name="terms" options={{ title: t('terms.title') }} />
        <Stack.Screen name="privacy" options={{ title: t('privacy.title') }} />
        <Stack.Screen
          name="edit-profile"
          options={{ title: t('editProfile.title'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="settings"
          options={{ title: t('settings.title'), headerTransparent: isIOS }}
        />
        <Stack.Screen name="blocked" options={{ title: t('block.listTitle') }} />
        <Stack.Screen name="plus" options={{ title: t('plus.title'), headerTransparent: isIOS }} />
        <Stack.Screen name="list/[id]" options={{ title: '', headerTransparent: isIOS }} />
        <Stack.Screen name="new-list" options={{ title: t('lists.new'), presentation: 'modal' }} />
        <Stack.Screen
          name="save-to-list"
          options={{ title: t('lists.saveTo'), presentation: 'modal' }}
        />
        <Stack.Screen
          name="my-log"
          options={{ title: t('myLog.title'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="stats"
          options={{ title: t('stats.title'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="top-rated"
          options={{ title: t('topRated.title'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="pick-favorite"
          options={{ title: t('favorites.pickTitle'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="friends-of/[id]"
          options={{ title: t('friends.title'), headerTransparent: isIOS }}
        />
        <Stack.Screen
          name="notifications"
          options={{ title: t('notifications.title'), headerTransparent: isIOS }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!confirmed}>
        <Stack.Screen name="age-gate" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={confirmed && status === 'signedOut'}>
        <Stack.Screen name="sign-in" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={confirmed && status === 'needsUsername'}>
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: colors.tint } }}>
      <I18nProvider>
        {isPublicWeb ? (
          <PublicSite />
        ) : (
          <AgeGateProvider>
            <AuthProvider>
              <RootStack />
            </AuthProvider>
          </AgeGateProvider>
        )}
      </I18nProvider>
    </ThemeProvider>
  );
}
