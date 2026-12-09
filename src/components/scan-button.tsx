import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import type { ScanThen } from '@/lib/scan-target';

/** Barcode scanning needs a phone camera; the web preview has none worth using. */
export const canScan = Platform.OS !== 'web';

/** Header button that opens the barcode scanner. */
export function ScanButton({ then }: { then: ScanThen }) {
  const { t } = useI18n();
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/scan', params: { then } })}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t('scan.button')}
      style={styles.button}>
      <SymbolView
        name={{ ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }}
        size={22}
        tintColor={theme.text}
      />
    </Pressable>
  );
}

/**
 * A full-width "Scan barcode" row, for the "+" tab: iOS hides that tab's header while its
 * search is active, so a header button there isn't visible.
 */
export function ScanRow({ then }: { then: ScanThen }) {
  const { t } = useI18n();
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/scan', params: { then } })}
      accessibilityRole="button"
      style={styles.rowOuter}>
      <GlassSurface interactive style={styles.row}>
        <SymbolView
          name={{ ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }}
          size={22}
          tintColor={theme.tint}
        />
        <ThemedText type="smallBold" style={styles.flex}>
          {t('scan.button')}
        </ThemedText>
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          size={14}
          tintColor={theme.textSecondary}
        />
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  button: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  rowOuter: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
    borderCurve: 'continuous',
  },
});
