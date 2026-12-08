import { ScrollView, StyleSheet, View } from 'react-native';

import { SUPPORT_EMAIL } from '@/constants/legal';
import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';
import en from '@/i18n/en';
import sv from '@/i18n/sv';

import { ThemedText } from './themed-text';

/** The terms of use text, shared by the terms page and the onboarding overlay. */
export function TermsContent({ bottomInset = 0 }: { bottomInset?: number }) {
  const { t, language } = useI18n();
  const sections = (language === 'sv' ? sv : en).terms.sections;
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset + Spacing.four }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {t('terms.updated')}
      </ThemedText>
      {sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <ThemedText type="smallBold" style={styles.heading}>
            {s.heading}
          </ThemedText>
          <ThemedText style={styles.body}>{s.body.replace('%{email}', SUPPORT_EMAIL)}</ThemedText>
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
