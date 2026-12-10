import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { repo, useQuery, type CheckIn, type Profile } from '@/data';
import { usePremium } from '@/hooks/use-premium';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { MIN_COMMON_FOR_MATCH, tasteMatch } from '@/lib/taste-match';

import { PlusLock } from './plus-lock';
import { PouchBadge } from './pouch-badge';
import { ThemedText } from './themed-text';

/** On a friend's profile: how alike your tastes are, and what they like that you haven't tried. */
export function TasteMatchSection({ user, checkIns }: { user: Profile; checkIns: CheckIn[] }) {
  const { t } = useI18n();
  const theme = useTheme();
  const premium = usePremium();
  const mine = useQuery('my-checkins', () => repo.listMyCheckIns());

  if (!premium)
    return (
      <PlusLock title={t('match.title')} text={t('match.locked', { name: user.displayName })} />
    );
  if (!mine.data) return null;

  const m = tasteMatch(mine.data, checkIns);
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.header}>
        <ThemedText type="smallBold" style={styles.flex}>
          {t('match.title')}
        </ThemedText>
        {m.score != null && (
          <ThemedText type="subtitle" style={{ color: theme.tint }}>
            {m.score} %
          </ThemedText>
        )}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {m.score != null
          ? t('match.basedOn', { count: m.common })
          : t('match.tooFew', { count: MIN_COMMON_FOR_MATCH, common: m.common })}
      </ThemedText>

      {m.bothLike.length > 0 && (
        <ProductRowList title={t('match.bothLike')} products={m.bothLike} />
      )}
      {m.picks.length > 0 && (
        <ProductRowList
          title={t('match.picks', { name: user.displayName })}
          products={m.picks.map((p) => p.product)}
        />
      )}
    </View>
  );
}

function ProductRowList({ title, products }: { title: string; products: CheckIn['product'][] }) {
  return (
    <View style={styles.list}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <View style={styles.row}>
        {products.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${p.brand} ${p.name}`}
            style={styles.tile}>
            <PouchBadge
              type={p.type}
              imageUrl={p.imageUrl}
              logoUrl={p.brandLogo?.url}
              brand={p.brand}
              flavor={p.flavor}
              size={48}
            />
            <ThemedText type="small" numberOfLines={2} style={styles.name}>
              {p.name}
            </ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: 18, borderCurve: 'continuous', padding: Spacing.three, gap: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'center' },
  list: { gap: Spacing.two, marginTop: Spacing.two },
  row: { flexDirection: 'row', gap: Spacing.two },
  tile: { flex: 1, maxWidth: '20%', alignItems: 'center', gap: 2 },
  name: { textAlign: 'center' },
});
