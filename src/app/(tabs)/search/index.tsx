import { Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ProductRow } from '@/components/product-row';
import { QueryState } from '@/components/query-state';
import { canScan, ScanButton } from '@/components/scan-button';
import { TypeChips } from '@/components/type-chips';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { repo, useQuery, type PouchType } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

export default function SearchScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<PouchType | undefined>();

  const { data, loading, error, refetch } = useQuery(`products:${type}:${query}`, () =>
    repo.listProducts({ query, type }),
  );

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: canScan ? () => <ScanButton then="product" /> : undefined,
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
        contentContainerStyle={{ paddingBottom: BottomTabInset + Spacing.four }}
        data={data ?? []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={<TypeChips value={type} onChange={setType} />}
        renderItem={({ item }) => <ProductRow product={item} />}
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
  separator: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.three + 48 + Spacing.three },
});
