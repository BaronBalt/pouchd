import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/glass-surface';
import { PouchBadge } from '@/components/pouch-badge';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { showsSnus } from '@/data/platform-catalog';
import { useAgeGate } from '@/hooks/use-age-gate';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

export default function AgeGateScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const { confirm } = useAgeGate();
  const [declined, setDeclined] = useState(false);

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.container}>
        <View style={styles.hero}>
          <PouchBadge type="nicotine" size={96} />
          <ThemedText type="subtitle" style={styles.center}>
            {t('ageGate.title')}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {declined
              ? t('ageGate.declined')
              : t('ageGate.body', {
                  products: t(showsSnus ? 'catalog.productsWithSnus' : 'catalog.products'),
                })}
          </ThemedText>
        </View>

        {!declined && (
          <View style={styles.actions}>
            <Pressable onPress={confirm} accessibilityRole="button">
              <GlassSurface interactive tintColor={theme.tint} style={styles.button}>
                <ThemedText type="smallBold" style={{ color: theme.onTint }}>
                  {t('ageGate.confirm')}
                </ThemedText>
              </GlassSurface>
            </Pressable>
            <Pressable onPress={() => setDeclined(true)} accessibilityRole="button">
              <GlassSurface interactive style={styles.button}>
                <ThemedText type="smallBold">{t('ageGate.decline')}</ThemedText>
              </GlassSurface>
            </Pressable>
          </View>
        )}

        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t('warning')}
        </ThemedText>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, padding: Spacing.four, gap: Spacing.four },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  center: { textAlign: 'center' },
  actions: { gap: Spacing.two + 4 },
  button: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
