import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

import { ThemedText } from './themed-text';

/** The small "PLUS" mark next to a Plus member's name. */
export function PlusBadge() {
  const { t } = useI18n();
  const theme = useTheme();
  return (
    <View
      style={[styles.badge, { backgroundColor: theme.tint }]}
      accessible
      accessibilityLabel={t('plus.badgeLabel')}>
      <ThemedText type="smallBold" style={[styles.text, { color: theme.onTint }]}>
        PLUS
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, alignSelf: 'center' },
  text: { fontSize: 11, lineHeight: 16, letterSpacing: 0.5 },
});
