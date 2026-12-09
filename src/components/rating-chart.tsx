import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber, useI18n } from '@/i18n';

import { ThemedText } from './themed-text';

const BAR_AREA = 56;

/**
 * How ratings are spread, like on Letterboxd: one bar per half star from ½ to 5, with
 * the average to the right. `counts[0]` is ½ star, `counts[9]` is 5 stars.
 */
export function RatingChart({ counts, title }: { counts: number[]; title?: string }) {
  const { t, language } = useI18n();
  const theme = useTheme();
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const max = Math.max(...counts);
  const avg = counts.reduce((sum, n, i) => sum + n * (i + 1) * 0.5, 0) / total;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <ThemedText type="smallBold">{title ?? t('ratingChart.title')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('ratingChart.count', { count: total })}
        </ThemedText>
      </View>
      <View
        style={styles.chart}
        accessible
        accessibilityLabel={counts
          .map((n, i) => `${formatNumber((i + 1) / 2, language)}: ${n}`)
          .join(', ')}>
        <Star color={theme.tint} size={10} />
        <View style={styles.bars}>
          {counts.map((n, i) => (
            <View key={i} style={styles.barSlot}>
              <View
                style={[
                  styles.bar,
                  {
                    height: n ? Math.max(3, (n / max) * BAR_AREA) : 2,
                    backgroundColor: n ? theme.tint : theme.backgroundSelected,
                    opacity: n ? 0.55 + 0.45 * (n / max) : 1,
                  },
                ]}
              />
            </View>
          ))}
        </View>
        <View style={styles.end}>
          <ThemedText type="subtitle" style={styles.avg}>
            {formatNumber(Math.round(avg * 10) / 10, language)}
          </ThemedText>
          <View style={styles.stars}>
            {[0, 1, 2, 3, 4].map((i) => (
              <Star key={i} color={theme.tint} size={8} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function Star({ color, size }: { color: string; size: number }) {
  return (
    <SymbolView
      name={{ ios: 'star.fill', android: 'star', web: 'star' }}
      size={size}
      tintColor={color}
    />
  );
}

/** Ratings of a list of check-ins, in the shape RatingChart wants. */
export function countRatings(ratings: (number | null)[]) {
  const counts = Array<number>(10).fill(0);
  for (const r of ratings) {
    if (r != null) counts[Math.round(r * 2) - 1]++;
  }
  return counts;
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', height: BAR_AREA, gap: 3 },
  barSlot: { flex: 1, justifyContent: 'flex-end' },
  bar: { borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  end: { alignItems: 'center', minWidth: 44 },
  avg: { lineHeight: 30 },
  stars: { flexDirection: 'row', gap: 1 },
});
