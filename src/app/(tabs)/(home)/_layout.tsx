import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { CountBadge } from '@/components/count-badge';
import { largeTitleOptions } from '@/components/header-title';
import { Spacing } from '@/constants/theme';
import { repo, useQuery } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

// iOS 26 renders a Liquid Glass header over scrolling content; Android keeps a solid bar.
const isIOS = Platform.OS === 'ios';

export default function HomeLayout() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={{ headerTransparent: isIOS }}>
      <Stack.Screen
        name="index"
        options={{
          ...largeTitleOptions(t('feed.title')),
          headerRight: () => (
            <View style={styles.buttons}>
              <NotificationsButton />
              <FriendsButton />
            </View>
          ),
        }}
      />
    </Stack>
  );
}

/** Header button to your notifications, with a dot while any are unread. */
function NotificationsButton() {
  const { t } = useI18n();
  const theme = useTheme();
  const unread = useQuery('unread-notifications', () => repo.countUnreadNotifications());
  const count = unread.data ?? 0;
  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        count
          ? `${t('notifications.title')}, ${t('notifications.unread', { count })}`
          : t('notifications.title')
      }
      style={styles.button}>
      <SymbolView
        name={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
        size={22}
        tintColor={theme.text}
      />
      {count > 0 && <View style={[styles.dot, { backgroundColor: theme.tint }]} />}
    </Pressable>
  );
}

/** Header button to the friends page, with a red count of unanswered friend requests. */
function FriendsButton() {
  const { t } = useI18n();
  const theme = useTheme();
  const requests = useQuery('friend-requests', () => repo.listFriendRequests());
  const count = requests.data?.length ?? 0;
  return (
    <Pressable
      onPress={() => router.push('/friends')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        count ? `${t('friends.title')}, ${t('friends.pending', { count })}` : t('friends.title')
      }
      style={styles.button}>
      <SymbolView
        name={{ ios: 'person.2', android: 'group', web: 'group' }}
        size={22}
        tintColor={theme.text}
      />
      <CountBadge count={count} style={styles.badge} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: Spacing.one },
  button: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 4, right: 2, width: 9, height: 9, borderRadius: 5 },
  badge: { position: 'absolute', top: 0, right: -4 },
});
