import { Stack, useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { QueryState } from '@/components/query-state';
import { ThemedView } from '@/components/themed-view';
import { UserRow } from '@/components/user-row';
import { Spacing } from '@/constants/theme';
import { repo, useQuery } from '@/data';
import { useI18n } from '@/i18n';

/** A friend's friends (only friends can see them). */
export default function FriendsOfScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const user = useQuery(`profile:${id}`, () => repo.getProfile(id));
  const friends = useQuery(`user-friends:${id}`, () => repo.listUserFriends(id));
  const data = friends.data ?? [];

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen
        options={{
          title: user.data
            ? t('friends.ofUser', { name: user.data.displayName })
            : t('friends.title'),
        }}
      />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}
        data={data}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <UserRow user={item} />}
        ListEmptyComponent={
          <QueryState
            loading={friends.loading}
            error={friends.error}
            empty={!data.length}
            emptyText={t('friends.noneForUser')}
            onRetry={friends.refetch}
          />
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
