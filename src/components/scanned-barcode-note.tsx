import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { confirmAction, confirmDestructive, notify } from '@/lib/confirm';
import type { ScanThen } from '@/lib/scan-target';

/**
 * "Scanned 7310…  Wrong product?" on the screen a scan led to. Whoever linked the code
 * (or the product's brand) removes the link and picks again; anyone else reports it.
 */
export function ScannedBarcodeNote({ code, then }: { code: string; then: ScanThen }) {
  const { t } = useI18n();
  const theme = useTheme();
  const link = useQuery(`barcode:${code}`, () => repo.findBarcode(code));
  const l = link.data;
  if (!l) return null;

  async function wrongProduct() {
    if (!l) return;
    if (l.canRemove) {
      const ok = await confirmDestructive(
        t('scan.removeTitle'),
        t('scan.removeBody'),
        t('scan.remove'),
        t('scan.cancel'),
      );
      if (!ok) return;
      try {
        await repo.removeBarcode(l.id);
        invalidateQueries();
        router.replace({ pathname: '/scan/link', params: { code, then } });
      } catch {
        notify(t('scan.removeError'));
      }
      return;
    }
    const ok = await confirmAction(
      t('scan.reportTitle'),
      t('scan.reportBody'),
      t('scan.report'),
      t('scan.cancel'),
    );
    if (!ok) return;
    try {
      await repo.report({ targetType: 'barcode', targetId: l.id, reason: 'wrong_product' });
      notify(t('report.thanks'));
    } catch {
      notify(t('scan.reportError'));
    }
  }

  return (
    <View style={styles.row}>
      <SymbolView
        name={{ ios: 'barcode', android: 'barcode', web: 'barcode' }}
        size={14}
        tintColor={theme.textSecondary}
      />
      <ThemedText type="small" themeColor="textSecondary" style={styles.flex} numberOfLines={1}>
        {t('scan.scanned', { code })}
      </ThemedText>
      <Pressable onPress={wrongProduct} hitSlop={8} accessibilityRole="button">
        <ThemedText type="small" style={{ color: theme.tint }}>
          {t('scan.wrongProduct')}
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
