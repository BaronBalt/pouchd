import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ProductRow } from '@/components/product-row';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { TypeChips } from '@/components/type-chips';
import { Spacing } from '@/constants/theme';
import { repo, useQuery, type PouchType, type Product } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { confirmAction, notify } from '@/lib/confirm';
import { scanTarget, type ScanThen } from '@/lib/scan-target';

/** A barcode nobody has linked yet: pick the product, and the next scan finds it. */
export default function LinkBarcodeScreen() {
  const { code, then } = useLocalSearchParams<{ code: string; then?: ScanThen }>();
  const { t } = useI18n();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<PouchType | undefined>();
  const [linking, setLinking] = useState(false);
  const { data, loading, error, refetch } = useQuery(`scan-link:${type}:${query}`, () =>
    repo.listProducts({ query, type }),
  );

  async function link(product: Product) {
    if (linking) return;
    const ok = await confirmAction(
      t('scan.linkConfirmTitle', { product: `${product.brand} ${product.name}` }),
      t('scan.linkConfirmBody'),
      t('scan.linkConfirm'),
      t('scan.cancel'),
    );
    if (!ok) return;
    setLinking(true);
    try {
      // If someone linked it in the meantime, theirs wins and we go there.
      const saved = await repo.linkBarcode(code, product.id);
      router.replace(scanTarget(then, saved.productId, code));
    } catch {
      setLinking(false);
      notify(t('scan.linkError'));
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: t('search.placeholder'),
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            hideWhenScrolling: false,
          },
        }}
      />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        data={data ?? []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={
          <>
            <View style={styles.intro}>
              <ThemedText type="smallBold">{t('scan.unknownTitle')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('scan.unknownBody', { code })}
              </ThemedText>
            </View>
            <TypeChips value={type} onChange={setType} />
          </>
        }
        renderItem={({ item }) => <ProductRow product={item} onPress={() => link(item)} />}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: theme.separator }]} />
        )}
        ListEmptyComponent={
          <QueryState
            loading={loading}
            error={error}
            empty={!data?.length}
            emptyText={t('search.noResults')}
            onRetry={refetch}
          />
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  intro: { gap: Spacing.one, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.three + 48 + Spacing.three },
});
