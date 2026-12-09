import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProductRow } from '@/components/product-row';
import { QueryState } from '@/components/query-state';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

/** Pick a pouch for one of your favourite slots. */
export default function PickFavoriteScreen() {
  const { position } = useLocalSearchParams<{ position: string }>();
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const { data, loading, error, refetch } = useQuery(`products::${query}`, () =>
    repo.listProducts({ query }),
  );

  async function pick(productId: string) {
    if (saving) return;
    setSaving(true);
    try {
      await repo.setFavorite(Number(position), productId);
      invalidateQueries();
      router.back();
    } catch {
      setSaving(false);
      notify(t('favorites.error'));
    }
  }

  return (
    <ThemedView style={styles.flex}>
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
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}
        data={data ?? []}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <ProductRow product={item} onPress={() => pick(item.id)} />}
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
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.three + 48 + Spacing.three },
});
