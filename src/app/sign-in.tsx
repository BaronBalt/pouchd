import * as AppleAuthentication from 'expo-apple-authentication';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmailSignIn } from '@/components/email-sign-in';
import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { AuthCanceledError, isDemoMode, signInMethods, type AuthProvider } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

const BUTTON_HEIGHT = 54;
const showGoogle = signInMethods.includes('google');
const showEmail = signInMethods.includes('email');

export default function SignInScreen() {
  const { t } = useI18n();
  const scheme = useColorScheme();
  const { signIn } = useAuth();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState<AuthProvider | null>(null);
  const [error, setError] = useState(false);
  const [withEmail, setWithEmail] = useState(false);
  const theme = useTheme();

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  async function run(provider: AuthProvider) {
    setBusy(provider);
    setError(false);
    try {
      await signIn(provider);
      // On success the root layout swaps this screen out.
    } catch (e) {
      if (!(e instanceof AuthCanceledError)) {
        console.warn('Sign-in failed', e);
        setError(true);
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.hero}>
            <Image
              source={require('@/assets/images/logo-can.png')}
              style={styles.can}
              contentFit="contain"
              accessible={false}
            />
            {/* The POUCH:D wordmark is black; tint it so it reads in dark mode too. */}
            <Image
              source={require('@/assets/images/wordmark.png')}
              style={styles.wordmark}
              contentFit="contain"
              tintColor={theme.text}
              accessible
              accessibilityRole="header"
              accessibilityLabel={t('signIn.title')}
            />
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {t('signIn.body')}
            </ThemedText>
          </View>

          {withEmail ? (
            <EmailSignIn height={BUTTON_HEIGHT} onCancel={() => setWithEmail(false)} />
          ) : (
            <View style={styles.actions}>
              {/* Apple requires its own button design: use the native one. */}
              {appleAvailable && signInMethods.includes('apple') && (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                  buttonStyle={
                    scheme === 'dark'
                      ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                      : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                  }
                  cornerRadius={BUTTON_HEIGHT / 2}
                  style={styles.appleButton}
                  onPress={() => !busy && run('apple')}
                />
              )}

              {showGoogle && (
                <GoogleSignInButton
                  label={t('signIn.google')}
                  onPress={() => run('google')}
                  busy={busy === 'google'}
                  disabled={!!busy}
                  height={BUTTON_HEIGHT}
                />
              )}

              {showEmail && (
                <Pressable
                  onPress={() => setWithEmail(true)}
                  disabled={!!busy}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.emailButton,
                    { borderColor: theme.separator, backgroundColor: theme.backgroundElement },
                    pressed && { opacity: 0.8 },
                  ]}>
                  <ThemedText style={styles.emailLabel}>{t('signIn.email')}</ThemedText>
                </Pressable>
              )}

              {/* E.g. Apple-only sign-in on Android or the web. */}
              {!showGoogle &&
                !showEmail &&
                !(appleAvailable && signInMethods.includes('apple')) && (
                  <ThemedText themeColor="textSecondary" style={styles.center}>
                    {t('signIn.unavailable')}
                  </ThemedText>
                )}

              {error && (
                <ThemedText type="small" style={[styles.center, { color: '#E5484D' }]}>
                  {t('signIn.error')}
                </ThemedText>
              )}
              {isDemoMode && (
                <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                  {t('signIn.demo')}
                </ThemedText>
              )}
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, padding: Spacing.four, gap: Spacing.four },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  center: { textAlign: 'center' },
  can: { width: 150, height: 150 },
  // wordmark.png is 733 × 122.
  wordmark: { width: 210, height: 35, marginBottom: Spacing.one },
  actions: { gap: Spacing.two + 4 },
  appleButton: { height: BUTTON_HEIGHT, width: '100%' },
  emailButton: {
    height: BUTTON_HEIGHT,
    borderRadius: BUTTON_HEIGHT / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
  emailLabel: { fontSize: 17, fontWeight: '600' },
});
