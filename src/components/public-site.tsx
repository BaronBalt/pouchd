import { Image } from 'expo-image';
import { Link, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SUPPORT_EMAIL } from '@/constants/legal';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n, type Language } from '@/i18n';

import { TermsContent } from './terms-content';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

/**
 * The published website: only the privacy policy and the terms of use, for the App Store
 * listing and anyone who wants to read them before installing. The app itself never runs
 * here (see the root layout). `?lang=sv` or `?lang=en` picks the language for a link.
 */
export function PublicSite() {
  const pathname = usePathname();
  const { t, language, setPref } = useI18n();
  const theme = useTheme();
  const doc = pathname.startsWith('/terms')
    ? 'terms'
    : pathname.startsWith('/privacy')
      ? 'privacy'
      : null;

  useEffect(() => {
    const lang = new URLSearchParams(window.location.search).get('lang');
    if (lang === 'sv' || lang === 'en') setPref(lang);
  }, [setPref]);

  useEffect(() => {
    document.title = doc ? `${t(`${doc}.title`)} · Pouchd` : 'Pouchd';
    document.documentElement.lang = language;
  }, [doc, language, t]);

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.column}>
          <View style={styles.header}>
            <Link href="/" asChild>
              <Pressable style={styles.brand}>
                <Image
                  source={require('@/assets/images/logo-can.png')}
                  style={styles.logo}
                  contentFit="contain"
                />
                <ThemedText type="subtitle">Pouchd</ThemedText>
              </Pressable>
            </Link>
            <View style={styles.langs}>
              {(['sv', 'en'] as Language[]).map((l) => (
                <Pressable key={l} onPress={() => setPref(l)} accessibilityRole="button">
                  <ThemedText
                    type="smallBold"
                    style={{ color: language === l ? theme.tint : theme.textSecondary }}>
                    {l === 'sv' ? 'Svenska' : 'English'}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          </View>

          {doc ? (
            <>
              <ThemedText type="title" style={styles.title}>
                {t(`${doc}.title`)}
              </ThemedText>
              <TermsContent doc={doc} inline />
            </>
          ) : (
            <View style={styles.home}>
              <ThemedText>{t('signIn.body')}</ThemedText>
            </View>
          )}

          <View style={[styles.footer, { borderTopColor: theme.backgroundSelected }]}>
            <Link href="/privacy">
              <ThemedText type="smallBold" style={{ color: theme.tint }}>
                {t('privacy.title')}
              </ThemedText>
            </Link>
            <Link href="/terms">
              <ThemedText type="smallBold" style={{ color: theme.tint }}>
                {t('terms.title')}
              </ThemedText>
            </Link>
            <ThemedText type="small" themeColor="textSecondary">
              {SUPPORT_EMAIL}
            </ThemedText>
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingVertical: Spacing.five, paddingHorizontal: Spacing.four },
  column: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: Spacing.four },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  logo: { width: 36, height: 36 },
  langs: { flexDirection: 'row', gap: Spacing.three },
  title: { marginBottom: -Spacing.two },
  home: { paddingVertical: Spacing.four },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.four,
    paddingTop: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
