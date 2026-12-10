import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

import { GlassSurface } from './glass-surface';
import { ThemedText } from './themed-text';

/** Stands in for a Plus feature: what it does, and a way to get Plus. */
export function PlusLock({ title, text }: { title: string; text: string }) {
  const { t } = useI18n();
  const theme = useTheme();
  return (
    <Pressable onPress={() => router.push('/plus')} accessibilityRole="button">
      <GlassSurface interactive style={styles.card}>
        <SymbolView
          name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
          size={22}
          tintColor={theme.tint}
        />
        <View style={styles.text}>
          <ThemedText type="smallBold">{title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {text}
          </ThemedText>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            {t('plus.unlock')}
          </ThemedText>
        </View>
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: 18,
    borderCurve: 'continuous',
  },
  text: { flex: 1, gap: 2 },
});
