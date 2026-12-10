import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { PlusLock } from '@/components/plus-lock';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { repo, useQuery } from '@/data';
import { usePremium } from '@/hooks/use-premium';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { computeStats, yearsOf, type Counted } from '@/lib/stats';

/** Your check-ins in numbers: all time or one year at a time. A Plus feature. */
export default function StatsScreen() {
  const { t, language } = useI18n();
  const insets = useSafeAreaInsets();
  const premium = usePremium();
  const mine = useQuery('my-checkins', () => repo.listMyCheckIns());
  const [year, setYear] = useState<number | null>(null);

  if (!premium)
    return (
      <ThemedView style={styles.flex}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}>
          <PlusLock title={t('plus.features.stats.title')} text={t('plus.features.stats.text')} />
        </ScrollView>
      </ThemedView>
    );

  const all = mine.data ?? [];
  const s = computeStats(all, year);
  const fmt = (n: number | null, digits = 1) => (n == null ? '–' : n.toFixed(digits));

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}>
        <View style={styles.chips}>
          <Chip label={t('stats.allTime')} selected={year == null} onPress={() => setYear(null)} />
          {yearsOf(all).map((y) => (
            <Chip key={y} label={String(y)} selected={year === y} onPress={() => setYear(y)} />
          ))}
        </View>

        <QueryState
          loading={mine.loading}
          error={mine.error}
          empty={!s.checkIns}
          emptyText={t('stats.empty')}
          onRetry={mine.refetch}
        />

        {s.checkIns > 0 && (
          <>
            <View style={styles.tiles}>
              <Tile value={String(s.checkIns)} label={t('stats.checkIns')} />
              <Tile value={String(s.uniqueProducts)} label={t('stats.unique')} />
              <Tile value={String(s.brands)} label={t('stats.brands')} />
              <Tile value={fmt(s.avgRating, 2)} label={t('stats.avgRating')} />
            </View>

            <Section title={year ? t('stats.perMonthYear', { year }) : t('stats.perMonth')}>
              <MonthBars
                months={s.months.map((m) => ({
                  label: m.month.toLocaleDateString(language, { month: 'narrow' }),
                  count: m.count,
                }))}
              />
            </Section>

            <Section title={t('stats.topBrands')}>
              <BarList items={s.topBrands} label={(k) => k} />
            </Section>

            <Section title={t('stats.flavors')}>
              <BarList items={s.flavors} label={(k) => t(`flavors.${k}`)} />
            </Section>

            {s.tags.length > 0 && (
              <Section title={t('stats.tags')}>
                <BarList items={s.tags} label={(k) => t(`tags.${k}`)} />
              </Section>
            )}

            {s.avgNicotineMg != null && (
              <Section title={t('stats.strength')}>
                <ThemedText>{t('stats.avgStrength', { mg: fmt(s.avgNicotineMg) })}</ThemedText>
                {s.strongest && (
                  <ThemedText themeColor="textSecondary">
                    {t('stats.strongest', {
                      name: `${s.strongest.brand} ${s.strongest.name}`,
                      mg: fmt(s.strongest.strengthMg),
                    })}
                  </ThemedText>
                )}
              </Section>
            )}

            {s.topRated.length > 0 && (
              <Section title={t('stats.yourTop')}>
                {s.topRated.map(({ product, rating }, i) => (
                  <Pressable
                    key={product.id}
                    onPress={() =>
                      router.push({ pathname: '/product/[id]', params: { id: product.id } })
                    }
                    accessibilityRole="button"
                    style={styles.topRow}>
                    <ThemedText type="smallBold" themeColor="textSecondary" style={styles.rank}>
                      {i + 1}
                    </ThemedText>
                    <ThemedText style={styles.flex} numberOfLines={1}>
                      {product.brand} {product.name}
                    </ThemedText>
                    <ThemedText type="smallBold">{rating.toFixed(1)}</ThemedText>
                  </Pressable>
                ))}
              </Section>
            )}
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );
}

function Tile({ value, label }: { value: string; label: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="subtitle">{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

function MonthBars({ months }: { months: { label: string; count: number }[] }) {
  const theme = useTheme();
  const max = Math.max(1, ...months.map((m) => m.count));
  return (
    <View style={styles.months}>
      {months.map((m, i) => (
        <View
          key={i}
          style={styles.monthCol}
          accessible
          accessibilityLabel={`${m.label}: ${m.count}`}>
          <ThemedText type="small" themeColor="textSecondary">
            {m.count || ''}
          </ThemedText>
          <View
            style={[
              styles.monthBar,
              {
                height: Math.max(2, (m.count / max) * 96),
                backgroundColor: m.count ? theme.tint : theme.backgroundElement,
              },
            ]}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {m.label}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

function BarList<T>({ items, label }: { items: Counted<T>[]; label: (key: T) => string }) {
  const theme = useTheme();
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <View style={styles.bars}>
      {items.map((item) => (
        <View key={String(item.key)} style={styles.barRow}>
          <View style={styles.barLabel}>
            <ThemedText type="small" numberOfLines={1} style={styles.flex}>
              {label(item.key)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {item.avgRating != null ? `★ ${item.avgRating.toFixed(1)} · ` : ''}
              {item.count}
            </ThemedText>
          </View>
          <View style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
            <View
              style={[
                styles.fill,
                { width: `${(item.count / max) * 100}%`, backgroundColor: theme.tint },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: 16,
    borderCurve: 'continuous',
    padding: Spacing.three,
    gap: 2,
  },
  section: { gap: Spacing.two },
  months: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  monthCol: { flex: 1, alignItems: 'center', gap: 4 },
  monthBar: { width: '100%', borderRadius: 4 },
  bars: { gap: Spacing.two },
  barRow: { gap: 4 },
  barLabel: { flexDirection: 'row', gap: Spacing.two },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingVertical: 4 },
  rank: { width: 20 },
});
