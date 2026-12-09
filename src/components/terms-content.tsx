import { ScrollView, StyleSheet, View } from 'react-native';

import { DATA_CONTROLLER, SUPPORT_EMAIL } from '@/constants/legal';
import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';
import en from '@/i18n/en';
import sv from '@/i18n/sv';

import { ThemedText } from './themed-text';

/**
 * The terms of use or the privacy policy, shared by their pages and the onboarding overlay.
 */
export function TermsContent({
  doc = 'terms',
  bottomInset = 0,
  inline,
}: {
  doc?: 'terms' | 'privacy';
  bottomInset?: number;
  /** Plain content without its own scroll view, for the website. */
  inline?: boolean;
}) {
  const { t, language } = useI18n();
  const sections = (language === 'sv' ? sv : en)[doc].sections;
  const products = t('catalog.products');
  const content = (
    <>
      <ThemedText type="small" themeColor="textSecondary">
        {t(`${doc}.updated`)}
      </ThemedText>
      {sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <ThemedText type="smallBold" style={styles.heading}>
            {s.heading}
          </ThemedText>
          <ThemedText style={styles.body}>
            {s.body
              .replaceAll('%{email}', SUPPORT_EMAIL)
              .replaceAll('%{controller}', DATA_CONTROLLER)
              .replaceAll('%{products}', products)}
          </ThemedText>
        </View>
      ))}
    </>
  );
  if (inline) return <View style={styles.inline}>{content}</View>;
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset + Spacing.four }]}>
      {content}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.four, gap: Spacing.four },
  inline: { gap: Spacing.four },
  section: { gap: Spacing.one },
  heading: { fontSize: 17 },
  body: { lineHeight: 23 },
});
