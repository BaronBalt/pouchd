import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery, type AppNotification } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { formatRelative, useI18n } from '@/i18n';

/** Where tapping a notification leads; the same places as the push notifications. */
function target(n: AppNotification): Href {
  if (n.kind === 'friend_request') return '/friends';
  if (n.kind === 'friend_accepted' || !n.checkInId) return `/user/${n.actor.id}`;
  return `/check-in/${n.checkInId}`;
}

export default function NotificationsScreen() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const list = useQuery('notifications', () => repo.listNotifications());

  // Unread ones stay highlighted while you look; leaving the page marks them read.
  useFocusEffect(
    useCallback(
      () => () => {
        repo
          .markNotificationsRead()
          .then(invalidateQueries)
          .catch(() => {});
      },
      [],
    ),
  );

  const data = list.data ?? [];
  return (
    <ThemedView style={styles.flex}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}
        data={data}
        keyExtractor={(n) => n.id}
        renderItem={({ item }) => <NotificationRow n={item} />}
        refreshControl={
          <RefreshControl refreshing={list.loading && !!list.data} onRefresh={list.refetch} />
        }
        ListEmptyComponent={
          <QueryState
            loading={list.loading}
            error={list.error}
            empty={!data.length}
            emptyText={t('notifications.empty')}
            onRetry={list.refetch}
          />
        }
      />
    </ThemedView>
  );
}

function NotificationRow({ n }: { n: AppNotification }) {
  const { t } = useI18n();
  const theme = useTheme();
  const text =
    n.kind === 'friend_request'
      ? t('notifications.friendRequest')
      : n.kind === 'friend_accepted'
        ? t('notifications.friendAccepted')
        : n.kind === 'comment'
          ? t('notifications.comment', { body: n.commentBody ?? '' })
          : n.kind === 'like'
            ? n.productName
              ? t('notifications.like', { product: n.productName })
              : t('notifications.likeNoProduct')
            : t('notifications.friendCheckIn', { product: n.productName ?? '' });

  return (
    <Pressable
      onPress={() => router.push(target(n))}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        !n.read && { backgroundColor: theme.tint + '14' },
        pressed && { opacity: 0.6 },
      ]}>
      <Avatar url={n.actor.avatarUrl} name={n.actor.displayName} size={44} />
      <View style={styles.text}>
        <ThemedText numberOfLines={3}>
          <ThemedText type="smallBold" style={styles.name}>
            {n.actor.displayName}
          </ThemedText>{' '}
          {text}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatRelative(n.createdAt, t)}
        </ThemedText>
      </View>
      {!n.read && <View style={[styles.dot, { backgroundColor: theme.tint }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
  },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 16 },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
