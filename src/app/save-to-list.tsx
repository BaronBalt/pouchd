import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

/** Puts a pouch in your lists, or takes it out: a tick per list. */
export default function SaveToListScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const { profile } = useAuth();
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const lists = useQuery(`lists:${profile?.id}`, () =>
    profile ? repo.listUserLists(profile.id) : Promise.resolve([]),
  );
  const holding = useQuery(`lists-with:${productId}`, () => repo.listsWithProduct(productId));
  // Ticks change at once; the database catches up behind them.
  const [ticked, setTicked] = useState<Set<string> | null>(null);
  const current = ticked ?? new Set(holding.data ?? []);

  async function toggle(listId: string) {
    const on = !current.has(listId);
    const next = new Set(current);
    if (on) next.add(listId);
    else next.delete(listId);
    setTicked(next);
    try {
      await repo.setInList(listId, productId, on);
      invalidateQueries();
    } catch {
      setTicked(current);
      notify(t('lists.error'));
    }
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {lists.data?.map((l) => (
          <Pressable
            key={l.id}
            onPress={() => toggle(l.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: current.has(l.id) }}>
            <GlassSurface interactive style={styles.row}>
              <ThemedText type="smallBold" style={styles.flex} numberOfLines={1}>
                {l.name}
              </ThemedText>
              <SymbolView
                name={
                  current.has(l.id)
                    ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                    : {
                        ios: 'circle',
                        android: 'radio_button_unchecked',
                        web: 'radio_button_unchecked',
                      }
                }
                size={24}
                tintColor={current.has(l.id) ? theme.tint : theme.textSecondary}
              />
            </GlassSurface>
          </Pressable>
        ))}
        <QueryState
          loading={lists.loading}
          error={lists.error}
          empty={false}
          emptyText=""
          onRetry={lists.refetch}
        />
        <Pressable
          onPress={() => router.push({ pathname: '/new-list', params: { productId } })}
          accessibilityRole="button">
          <GlassSurface interactive style={styles.row}>
            <SymbolView
              name={{ ios: 'plus', android: 'add', web: 'add' }}
              size={18}
              tintColor={theme.tint}
            />
            <ThemedText type="smallBold" style={[styles.flex, { color: theme.tint }]}>
              {t('lists.new')}
            </ThemedText>
          </GlassSurface>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: 16,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.three,
    minHeight: 52,
  },
});
