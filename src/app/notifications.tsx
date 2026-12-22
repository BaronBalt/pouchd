import { router, Stack, useFocusEffect, type Href } from 'expo-router';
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
import { formatRelative, useI18n, type I18nT } from '@/i18n';
import { confirmDestructive, notify } from '@/lib/confirm';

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

  async function clear() {
    const ok = await confirmDestructive(
      t('notifications.clearTitle'),
      t('notifications.clearBody'),
      t('notifications.clear'),
      t('images.cancel'),
    );
    if (!ok) return;
    try {
      await repo.clearNotifications();
      invalidateQueries();
    } catch {
      notify(t('notifications.error'));
    }
  }

  const data = list.data ?? [];
  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen
        options={{
          headerRight: data.length
            ? () => (
                <Pressable
                  onPress={clear}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={styles.clear}>
                  <ThemedText type="smallBold" themeColor="tint">
                    {t('notifications.clear')}
                  </ThemedText>
                </Pressable>
              )
            : undefined,
        }}
      />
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

/** What happened, after the person's name. */
function describe(n: AppNotification, t: I18nT): string {
  const body = n.commentBody ?? '';
  switch (n.kind) {
    case 'friend_request':
      return t('notifications.friendRequest');
    case 'friend_accepted':
      return t('notifications.friendAccepted');
    case 'comment':
      return t('notifications.comment', { body });
    case 'comment_reply':
      return t('notifications.commentReply', { body });
    case 'mention':
      if (n.inComment) return t('notifications.mentionComment', { body });
      return n.productName
        ? t('notifications.mentionCheckIn', { product: n.productName })
        : t('notifications.mentionCheckInNoProduct');
    case 'like':
      return n.productName
        ? t('notifications.like', { product: n.productName })
        : t('notifications.likeNoProduct');
    case 'friend_checkin':
      return t('notifications.friendCheckIn', { product: n.productName ?? '' });
  }
}

function NotificationRow({ n }: { n: AppNotification }) {
  const { t } = useI18n();
  const theme = useTheme();
  const text = describe(n, t);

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
  clear: { paddingHorizontal: Spacing.two, height: 36, justifyContent: 'center' },
});
