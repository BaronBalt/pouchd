import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ProductRow } from '@/components/product-row';
import { QueryState } from '@/components/query-state';
import { canScan, ScanButton } from '@/components/scan-button';
import { ThemedText } from '@/components/themed-text';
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
        ListHeaderComponent={
          <>
            {!query && <TopRatedLink />}
            <TypeChips value={type} onChange={setType} />
          </>
        }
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

/** Into the list of highest rated pouches; shown while nothing is searched for. */
function TopRatedLink() {
  const { t } = useI18n();
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => router.push('/top-rated')}
      accessibilityRole="button"
      style={styles.topLinkWrap}>
      <GlassSurface interactive style={styles.topLink}>
        <SymbolView
          name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }}
          size={18}
          tintColor={theme.tint}
        />
        <ThemedText type="smallBold" style={styles.flex}>
          {t('topRated.link')}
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
  topLinkWrap: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  topLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
    borderCurve: 'continuous',
  },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.three + 48 + Spacing.three },
});
