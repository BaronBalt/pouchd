import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProductRow } from '@/components/product-row';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TypeChips } from '@/components/type-chips';
import { Spacing } from '@/constants/theme';
import { MIN_RATINGS_FOR_TOP, repo, useQuery, type PouchType } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

/**
 * Highest average rating from users' own check-ins. Kept plain on purpose: no "best"
 * wording, no links to buy, only products with enough ratings to mean something.
 */
export default function TopRatedScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [type, setType] = useState<PouchType | undefined>();
  const { data, loading, error, refetch } = useQuery(`top-rated:${type}`, () =>
    repo.listTopRated({ type }),
  );

  return (
    <ThemedView style={styles.flex}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}
        data={data ?? []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={
          <View style={styles.header}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
              {t('topRated.note', { count: MIN_RATINGS_FOR_TOP })}
            </ThemedText>
            <TypeChips value={type} onChange={setType} />
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={styles.row}>
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.rank}>
              {index + 1}
            </ThemedText>
            <View style={styles.flex}>
              <ProductRow product={item} />
            </View>
          </View>
        )}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: theme.separator }]} />
        )}
        ListEmptyComponent={
          <QueryState
            loading={loading}
            error={error}
            empty={!data?.length}
            emptyText={t('topRated.empty', { count: MIN_RATINGS_FOR_TOP })}
            onRetry={refetch}
          />
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: Spacing.two },
  note: { paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center' },
  rank: { width: 32, textAlign: 'right', marginRight: -Spacing.two },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 32 + Spacing.three + 48 },
});
