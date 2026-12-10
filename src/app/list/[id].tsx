import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderMenuButton } from '@/components/header-menu-button';
import { ProductRow } from '@/components/product-row';
import { QueryState } from '@/components/query-state';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { showActions } from '@/lib/actions';
import { confirmDestructive, notify } from '@/lib/confirm';

/** A list's pouches, newest first. Its owner can rename it, delete it and remove pouches. */
export default function ListScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error, refetch } = useQuery(`list:${id}`, () => repo.getList(id));
  const own = !!data && data.list.userId === profile?.id;

  function menu() {
    if (!data) return;
    showActions(
      [
        {
          label: t('lists.rename'),
          onPress: () =>
            router.push({
              pathname: '/new-list',
              params: { listId: id, name: data.list.name },
            }),
        },
        {
          label: t('lists.delete'),
          destructive: true,
          onPress: async () => {
            const ok = await confirmDestructive(
              t('lists.deleteTitle', { name: data.list.name }),
              t('lists.deleteBody'),
              t('lists.delete'),
              t('images.cancel'),
            );
            if (!ok) return;
            try {
              await repo.deleteList(id);
              invalidateQueries();
              router.back();
            } catch {
              notify(t('lists.error'));
            }
          },
        },
      ],
      t('images.cancel'),
    );
  }

  async function remove(productId: string) {
    try {
      await repo.setInList(id, productId, false);
      invalidateQueries();
    } catch {
      notify(t('lists.error'));
    }
  }

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen
        options={{
          title: data?.list.name ?? '',
          headerRight: own ? () => <HeaderMenuButton onPress={menu} /> : undefined,
        }}
      />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}
        data={data?.products ?? []}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.flex}>
              <ProductRow product={item} />
            </View>
            {own && (
              <Pressable
                onPress={() => remove(item.id)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('lists.remove', { name: `${item.brand} ${item.name}` })}
                style={styles.remove}>
                <SymbolView
                  name={{
                    ios: 'minus.circle',
                    android: 'remove_circle_outline',
                    web: 'remove_circle_outline',
                  }}
                  size={22}
                  tintColor={theme.textSecondary}
                />
              </Pressable>
            )}
          </View>
        )}
        ListEmptyComponent={
          <QueryState
            loading={loading}
            error={error}
            empty={!data?.products.length}
            emptyText={own ? t('lists.emptyOwn') : t('lists.empty')}
            onRetry={refetch}
          />
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  remove: { paddingHorizontal: Spacing.three },
});
