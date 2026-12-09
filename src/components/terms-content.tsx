import { ScrollView, StyleSheet, View } from 'react-native';

import { DATA_CONTROLLER, SUPPORT_EMAIL } from '@/constants/legal';
import { Spacing } from '@/constants/theme';
import { showsSnus } from '@/data/platform-catalog';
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
}: {
  doc?: 'terms' | 'privacy';
  bottomInset?: number;
}) {
  const { t, language } = useI18n();
  const sections = (language === 'sv' ? sv : en)[doc].sections;
  const products = t(showsSnus ? 'catalog.productsWithSnus' : 'catalog.products');
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset + Spacing.four }]}>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.four, gap: Spacing.four },
  section: { gap: Spacing.one },
  heading: { fontSize: 17 },
  body: { lineHeight: 23 },
});
