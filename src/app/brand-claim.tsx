import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/glass-surface';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { BRAND_CLAIM_MESSAGE_MAX, invalidateQueries, isDemoMode, repo, useQuery } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * A company asks to manage its brand page, like brewery claims on Untappd. Moderators
 * approve claims in the dashboard; members can then upload product photos and the logo.
 */
export default function BrandClaimScreen() {
  const { brand } = useLocalSearchParams<{ brand: string }>();
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const access = useQuery(`brand-access:${brand}`, () => repo.getBrandAccess(brand));
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);

  const valid = company.trim().length >= 2 && EMAIL.test(email.trim());
  const canSend = valid && !sending;

  async function send() {
    if (!canSend) return;
    setSending(true);
    setError(false);
    try {
      await repo.submitBrandClaim({ brand, company, contactEmail: email, jobTitle, message });
      invalidateQueries();
      router.back();
      notify(isDemoMode ? t('brandClaim.sentDemo') : t('brandClaim.sent'));
    } catch {
      setError(true);
      setSending(false);
    }
  }

  const field = (props: TextInputProps) => (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      {...props}
      style={[
        styles.input,
        { color: theme.text, backgroundColor: theme.backgroundElement },
        props.style,
      ]}
    />
  );

  const claim = access.data?.claim;
  const status = access.data?.member
    ? 'approved'
    : claim === 'pending' || claim === 'rejected'
      ? claim
      : null;

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}>
        <ThemedText type="subtitle" style={styles.title}>
          {t('brandClaim.heading', { brand })}
        </ThemedText>
        <ThemedText themeColor="textSecondary">{t('brandClaim.intro')}</ThemedText>

        {!access.data ? (
          <QueryState
            loading={access.loading}
            error={access.error}
            empty
            emptyText=""
            onRetry={access.refetch}
          />
        ) : status && status !== 'rejected' ? (
          <View style={[styles.notice, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText>{t(`brandClaim.${status}`, { brand })}</ThemedText>
          </View>
        ) : (
          <>
            {status === 'rejected' && (
              <ThemedText themeColor="textSecondary">{t('brandClaim.rejected')}</ThemedText>
            )}
            {field({
              value: company,
              onChangeText: setCompany,
              placeholder: t('brandClaim.company'),
              autoComplete: 'organization',
              textContentType: 'organizationName',
              maxLength: 120,
            })}
            <View style={styles.group}>
              {field({
                value: email,
                onChangeText: setEmail,
                placeholder: t('brandClaim.email'),
                autoComplete: 'email',
                textContentType: 'emailAddress',
                keyboardType: 'email-address',
                autoCapitalize: 'none',
                autoCorrect: false,
                maxLength: 254,
              })}
              <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                {t('brandClaim.emailHint')}
              </ThemedText>
            </View>
            {field({
              value: jobTitle,
              onChangeText: setJobTitle,
              placeholder: t('brandClaim.jobTitle'),
              textContentType: 'jobTitle',
              maxLength: 120,
            })}
            {field({
              value: message,
              onChangeText: setMessage,
              placeholder: t('brandClaim.message'),
              multiline: true,
              maxLength: BRAND_CLAIM_MESSAGE_MAX,
              style: styles.multiline,
            })}

            {error && <ThemedText style={styles.error}>{t('brandClaim.error')}</ThemedText>}

            <Pressable onPress={send} disabled={!canSend} accessibilityRole="button">
              <GlassSurface
                interactive
                tintColor={valid ? theme.tint : undefined}
                style={[styles.send, !canSend && { opacity: 0.6 }]}>
                <ThemedText
                  type="smallBold"
                  style={{ color: valid ? theme.onTint : theme.textSecondary, fontSize: 17 }}>
                  {sending ? t('brandClaim.sending') : t('brandClaim.send')}
                </ThemedText>
              </GlassSurface>
            </Pressable>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.three },
  title: { fontSize: 26, lineHeight: 32 },
  group: { gap: Spacing.one },
  hint: { paddingHorizontal: Spacing.two },
  input: {
    minHeight: 50,
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    fontSize: 16,
    borderCurve: 'continuous',
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  notice: { borderRadius: 18, padding: Spacing.three, borderCurve: 'continuous' },
  error: { color: '#E5484D' },
  send: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
