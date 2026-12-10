import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { repo, useQuery, type PouchList } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

import { GlassSurface } from './glass-surface';
import { PouchBadge } from './pouch-badge';
import { ThemedText } from './themed-text';

/** Someone's lists on their profile. On your own there is also a way to make a new one. */
export function ListsSection({ userId, editable }: { userId: string; editable?: boolean }) {
  const { t } = useI18n();
  const theme = useTheme();
  const lists = useQuery(`lists:${userId}`, () => repo.listUserLists(userId));
  const data = lists.data ?? [];
  if (!editable && !data.length) return null;

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{t('lists.title')}</ThemedText>
      {data.map((l) => (
        <ListCard key={l.id} list={l} />
      ))}
      {editable && (
        <Pressable onPress={() => router.push('/new-list')} accessibilityRole="button">
          <GlassSurface interactive style={styles.newRow}>
            <SymbolView
              name={{ ios: 'plus', android: 'add', web: 'add' }}
              size={18}
              tintColor={theme.tint}
            />
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              {t('lists.new')}
            </ThemedText>
          </GlassSurface>
        </Pressable>
      )}
    </View>
  );
}

function ListCard({ list }: { list: PouchList }) {
  const { t } = useI18n();
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/list/[id]', params: { id: list.id } })}
      accessibilityRole="button">
      <GlassSurface interactive style={styles.card}>
        <View style={styles.flex}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {list.name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('lists.count', { count: list.itemCount })}
          </ThemedText>
        </View>
        <View style={styles.preview}>
          {list.preview.map((p, i) => (
            <View key={p.id} style={i > 0 && styles.overlap}>
              <PouchBadge
                type={p.type}
                imageUrl={p.imageUrl}
                logoUrl={p.brandLogo?.url}
                brand={p.brand}
                flavor={p.flavor}
                size={32}
              />
            </View>
          ))}
        </View>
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
  section: { gap: Spacing.two + 4 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
    borderRadius: 18,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
  },
  preview: { flexDirection: 'row' },
  overlap: { marginLeft: -10 },
  newRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: 18,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
  },
});
