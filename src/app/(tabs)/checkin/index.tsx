import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ProductRow } from '@/components/product-row';
import { QueryState } from '@/components/query-state';
import { canScan, ScanRow } from '@/components/scan-button';
import { ThemedText } from '@/components/themed-text';
import { TypeChips } from '@/components/type-chips';
import { Spacing } from '@/constants/theme';
import { repo, useQuery, type PouchType } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

/**
 * The "+" tab: search for the pouch, tap it, and the check-in page opens.
 * On iOS 26 this tab is the round glass button beside the tab bar, and its search
 * field is activated automatically when the tab is selected.
 */
export default function CheckInPickerScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const [type, setType] = useState<PouchType | undefined>();
  const { data, loading, error, refetch } = useQuery(`checkin-picker:${type}:${query}`, () =>
    repo.listProducts({ query, type }),
  );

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
            {canScan && <ScanRow then="checkin" />}
            <TypeChips value={type} onChange={setType} />
            <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
              {t('checkInPicker.hint')}
            </ThemedText>
          </>
        }
        renderItem={({ item }) => (
          <ProductRow
            product={item}
            onPress={() =>
              router.push({
                pathname: '/check-in/new/[productId]',
                params: { productId: item.id, via: 'tab' },
              })
            }
          />
        )}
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
  hint: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.one },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.three + 48 + Spacing.three },
});
