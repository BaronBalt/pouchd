import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { favoriteSlots, invalidateQueries, repo, useQuery, type Favorite } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { showActions } from '@/lib/actions';
import { notify } from '@/lib/confirm';

import { PouchBadge } from './pouch-badge';
import { ThemedText } from './themed-text';

/**
 * Someone's favourite pouches, in their order. On your own profile empty slots invite you
 * to pick one, and tapping a favourite lets you change or remove it.
 */
export function FavoritesSection({
  userId,
  premium,
  editable,
}: {
  userId: string;
  /** The profile's owner has Plus: five favourites instead of three. */
  premium: boolean;
  editable?: boolean;
}) {
  const { t } = useI18n();
  const favorites = useQuery(`favorites:${userId}`, () => repo.getFavorites(userId));
  const count = favoriteSlots(premium);
  // Slots 4 and 5 stay saved if Plus ends, but are only shown while it lasts.
  const list = (favorites.data ?? []).filter((f) => f.position <= count);
  if (!editable && !list.length) return null;

  const slots = Array.from({ length: count }, (_, i) => list.find((f) => f.position === i + 1));
  const size = count > 3 ? 56 : 72;

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{t('favorites.title')}</ThemedText>
      <View style={styles.row}>
        {(editable ? slots : list).map((f, i) =>
          f ? (
            <FavoriteTile
              key={f.position}
              favorite={f}
              editable={editable}
              size={size}
              count={count}
            />
          ) : (
            <EmptySlot key={`empty-${i}`} position={i + 1} size={size} count={count} />
          ),
        )}
      </View>
    </View>
  );
}

function FavoriteTile({
  favorite,
  editable,
  size,
  count,
}: {
  favorite: Favorite;
  editable?: boolean;
  size: number;
  count: number;
}) {
  const { t } = useI18n();
  const p = favorite.product;
  const open = () => router.push({ pathname: '/product/[id]', params: { id: p.id } });

  function onPress() {
    if (!editable) return open();
    showActions(
      [
        { label: t('favorites.open'), onPress: open },
        {
          label: t('favorites.change'),
          onPress: () =>
            router.push({
              pathname: '/pick-favorite',
              params: { position: String(favorite.position) },
            }),
        },
        {
          label: t('favorites.remove'),
          destructive: true,
          onPress: () =>
            repo
              .setFavorite(favorite.position, null)
              .then(invalidateQueries)
              .catch(() => notify(t('favorites.error'))),
        },
      ],
      t('images.cancel'),
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${favorite.position}. ${p.brand} ${p.name}`}
      style={({ pressed }) => [
        styles.tile,
        { maxWidth: `${100 / count}%` },
        pressed && { opacity: 0.6 },
      ]}>
      <PouchBadge
        type={p.type}
        imageUrl={p.imageUrl}
        logoUrl={p.brandLogo?.url}
        brand={p.brand}
        flavor={p.flavor}
        size={size}
      />
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        {p.brand}
      </ThemedText>
      <ThemedText type="smallBold" numberOfLines={2} style={styles.name}>
        {p.name}
      </ThemedText>
    </Pressable>
  );
}

function EmptySlot({ position, size, count }: { position: number; size: number; count: number }) {
  const { t } = useI18n();
  const theme = useTheme();
  return (
    <Pressable
      onPress={() =>
        router.push({ pathname: '/pick-favorite', params: { position: String(position) } })
      }
      accessibilityRole="button"
      accessibilityLabel={t('favorites.add')}
      style={({ pressed }) => [
        styles.tile,
        { maxWidth: `${100 / count}%` },
        pressed && { opacity: 0.6 },
      ]}>
      <View
        style={[
          styles.empty,
          { width: size, height: size, borderRadius: size / 2, borderColor: theme.textSecondary },
        ]}>
        <SymbolView
          name={{ ios: 'plus', android: 'add', web: 'add' }}
          size={22}
          tintColor={theme.textSecondary}
        />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {t('favorites.add')}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two + 4 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.two },
  tile: { flex: 1, alignItems: 'center', gap: 2 },
  name: { textAlign: 'center' },
  empty: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
});
