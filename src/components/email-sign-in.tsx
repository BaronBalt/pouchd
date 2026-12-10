import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { InvalidEmailCodeError } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CODE = /^\d{6}$/;

/**
 * Passwordless email sign-in: enter your email, get a 6-digit code, type it in.
 * The same flow signs up new users (their profile is set up in onboarding).
 */
export function EmailSignIn({ height, onCancel }: { height: number; onCancel: () => void }) {
  const { t } = useI18n();
  const theme = useTheme();
  const { sendEmailCode, verifyEmailCode } = useAuth();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  async function send(again = false) {
    if (!EMAIL.test(email.trim()) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await sendEmailCode(email);
      setStep('code');
      setResent(again);
    } catch (e) {
      console.warn('Sending email code failed', e);
      setError(t('emailSignIn.sendError'));
    } finally {
      setBusy(false);
    }
  }

  async function verify(value = code) {
    if (!CODE.test(value) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await verifyEmailCode(email, value);
      // On success the root layout swaps the sign-in screen out.
    } catch (e) {
      setError(e instanceof InvalidEmailCodeError ? t('emailSignIn.wrongCode') : t('signIn.error'));
      setBusy(false);
    }
  }

  const canSubmit = step === 'email' ? EMAIL.test(email.trim()) : CODE.test(code);
  const input = [
    styles.input,
    {
      height,
      borderRadius: height / 2,
      color: theme.text,
      backgroundColor: theme.backgroundElement,
    },
  ];

  return (
    <View style={styles.container}>
      {step === 'email' ? (
        <TextInput
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setError(null);
          }}
          placeholder={t('emailSignIn.email')}
          placeholderTextColor={theme.textSecondary}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          maxLength={254}
          returnKeyType="send"
          onSubmitEditing={() => send()}
          style={input}
        />
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {t(resent ? 'emailSignIn.resent' : 'emailSignIn.sent', { email: email.trim() })}
          </ThemedText>
          <TextInput
            value={code}
            onChangeText={(v) => {
              const digits = v.replace(/\D/g, '').slice(0, 6);
              setCode(digits);
              setError(null);
              if (digits.length === 6) verify(digits);
            }}
            placeholder="123456"
            placeholderTextColor={theme.textSecondary}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            autoFocus
            maxLength={6}
            style={[input, styles.code]}
            accessibilityLabel={t('emailSignIn.code')}
          />
        </>
      )}

      <Pressable
        onPress={() => (step === 'email' ? send() : verify())}
        disabled={!canSubmit || busy}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          { height, borderRadius: height / 2, backgroundColor: theme.tint },
          (!canSubmit || busy) && styles.disabled,
          pressed && styles.pressed,
        ]}>
        {busy ? (
          <ActivityIndicator color={theme.onTint} />
        ) : (
          <ThemedText type="smallBold" style={{ color: theme.onTint, fontSize: 17 }}>
            {step === 'email' ? t('emailSignIn.sendCode') : t('emailSignIn.signIn')}
          </ThemedText>
        )}
      </Pressable>

      {error && (
        <ThemedText type="small" style={[styles.center, styles.error]}>
          {error}
        </ThemedText>
      )}

      <View style={styles.links}>
        {step === 'code' && (
          <>
            <Pressable onPress={() => send(true)} hitSlop={8} accessibilityRole="button">
              <ThemedText type="small" style={{ color: theme.tint }}>
                {t('emailSignIn.resend')}
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={() => {
                setStep('email');
                setCode('');
                setError(null);
              }}
              hitSlop={8}
              accessibilityRole="button">
              <ThemedText type="small" style={{ color: theme.tint }}>
                {t('emailSignIn.changeEmail')}
              </ThemedText>
            </Pressable>
          </>
        )}
        <Pressable onPress={onCancel} hitSlop={8} accessibilityRole="button" style={styles.back}>
          <SymbolView
            name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
            size={13}
            tintColor={theme.textSecondary}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {t('emailSignIn.otherOptions')}
          </ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two + 4 },
  input: { paddingHorizontal: Spacing.four, fontSize: 17, borderCurve: 'continuous' },
  code: { textAlign: 'center', letterSpacing: 8, fontSize: 22, fontVariant: ['tabular-nums'] },
  button: { alignItems: 'center', justifyContent: 'center', borderCurve: 'continuous' },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  center: { textAlign: 'center' },
  error: { color: '#E5484D' },
  links: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: Spacing.four,
    paddingTop: Spacing.one,
  },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
