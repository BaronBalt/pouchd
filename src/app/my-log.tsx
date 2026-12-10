import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckInCard } from '@/components/checkin-card';
import { Chip } from '@/components/chip';
import { PlusLock } from '@/components/plus-lock';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import {
  FLAVOR_TAGS,
  POUCH_TAGS,
  repo,
  useQuery,
  VISIBLE_POUCH_TYPES,
  type CheckIn,
  type CheckInTag,
  type PouchType,
} from '@/data';
import { usePremium } from '@/hooks/use-premium';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { normalizeSearch } from '@/lib/search-text';

const SORTS = ['newest', 'oldest', 'highest', 'lowest', 'strongest'] as const;
type Sort = (typeof SORTS)[number];
const MIN_RATINGS = [null, 3, 4, 4.5] as const;

const sorters: Record<Sort, (a: CheckIn, b: CheckIn) => number> = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
  highest: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  lowest: (a, b) => (a.rating ?? 6) - (b.rating ?? 6),
  strongest: (a, b) => b.product.strengthMg - a.product.strengthMg,
};

/** All your check-ins, searchable, filtered and sorted. A Plus feature. */
export default function MyLogScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const premium = usePremium();
  const mine = useQuery('my-checkins', () => repo.listMyCheckIns());
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [minRating, setMinRating] = useState<number | null>(null);
  const [type, setType] = useState<PouchType | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  const [tags, setTags] = useState<CheckInTag[]>([]);

  const all = useMemo(() => mine.data ?? [], [mine.data]);
  const brands = useMemo(() => [...new Set(all.map((c) => c.product.brand))].sort(), [all]);
  const results = useMemo(() => {
    const q = normalizeSearch(query.trim());
    return all
      .filter(
        (c) =>
          (!q || normalizeSearch(`${c.product.brand} ${c.product.name} ${c.note}`).includes(q)) &&
          (minRating == null || (c.rating ?? 0) >= minRating) &&
          (!type || c.product.type === type) &&
          (!brand || c.product.brand === brand) &&
          tags.every((tag) => c.tags.includes(tag)),
      )
      .sort(sorters[sort]);
  }, [all, query, minRating, type, brand, tags, sort]);

  if (!premium)
    return (
      <ThemedView style={styles.flex}>
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.pad}>
          <PlusLock
            title={t('plus.features.filters.title')}
            text={t('plus.features.filters.text')}
          />
        </ScrollView>
      </ThemedView>
    );

  const toggleTag = (tag: CheckInTag) =>
    setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]));

  return (
    <ThemedView style={styles.flex}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.pad, { paddingBottom: insets.bottom + Spacing.four }]}
        data={results}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <CheckInCard checkIn={item} showUser={false} />}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.two + 4 }} />}
        ListHeaderComponent={
          <View style={styles.filters}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('myLog.search')}
              placeholderTextColor={theme.textSecondary}
              clearButtonMode="while-editing"
              accessibilityLabel={t('myLog.search')}
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.backgroundElement },
              ]}
            />
            <FilterRow title={t('myLog.sort')}>
              {SORTS.map((s) => (
                <Chip
                  key={s}
                  label={t(`myLog.sorts.${s}`)}
                  selected={sort === s}
                  onPress={() => setSort(s)}
                />
              ))}
            </FilterRow>
            <FilterRow title={t('myLog.rating')}>
              {MIN_RATINGS.map((r) => (
                <Chip
                  key={String(r)}
                  label={r == null ? t('myLog.any') : `${r}+`}
                  selected={minRating === r}
                  onPress={() => setMinRating(r)}
                />
              ))}
            </FilterRow>
            <FilterRow title={t('myLog.type')}>
              <Chip label={t('myLog.any')} selected={!type} onPress={() => setType(null)} />
              {VISIBLE_POUCH_TYPES.map((p) => (
                <Chip
                  key={p}
                  label={t(`typesShort.${p}`)}
                  selected={type === p}
                  onPress={() => setType(p)}
                />
              ))}
            </FilterRow>
            {brands.length > 1 && (
              <FilterRow title={t('myLog.brand')}>
                <Chip label={t('myLog.any')} selected={!brand} onPress={() => setBrand(null)} />
                {brands.map((b) => (
                  <Chip key={b} label={b} selected={brand === b} onPress={() => setBrand(b)} />
                ))}
              </FilterRow>
            )}
            <FilterRow title={t('myLog.tags')}>
              {[...FLAVOR_TAGS, ...POUCH_TAGS].map((tag) => (
                <Chip
                  key={tag}
                  label={t(`tags.${tag}`)}
                  selected={tags.includes(tag)}
                  onPress={() => toggleTag(tag)}
                />
              ))}
            </FilterRow>
            <ThemedText type="small" themeColor="textSecondary">
              {t('myLog.count', { count: results.length })}
            </ThemedText>
          </View>
        }
        ListEmptyComponent={
          <QueryState
            loading={mine.loading}
            error={mine.error}
            empty={!results.length}
            emptyText={t('myLog.empty')}
            onRetry={mine.refetch}
          />
        }
      />
    </ThemedView>
  );
}

/** A labelled row of chips that scrolls sideways. */
function FilterRow({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.filterRow}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: Spacing.three },
  filters: { gap: Spacing.three, marginBottom: Spacing.three },
  input: { borderRadius: 14, paddingHorizontal: Spacing.three, height: 44, fontSize: 16 },
  filterRow: { gap: Spacing.two },
  chips: { gap: Spacing.two },
});
