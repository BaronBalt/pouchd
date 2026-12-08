import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { largeTitleOptions } from '@/components/header-title';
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
        options={{ ...largeTitleOptions(t('feed.title')), headerRight: () => <FriendsButton /> }}
      />
    </Stack>
  );
}

/** Header button to the friends page, with a dot when someone has asked to be your friend. */
function FriendsButton() {
  const { t } = useI18n();
  const theme = useTheme();
  const requests = useQuery('friend-requests', () => repo.listFriendRequests());
  const pending = !!requests.data?.length;
  return (
    <Pressable
      onPress={() => router.push('/friends')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        pending
          ? `${t('friends.title')}, ${t('friends.pending', { count: requests.data!.length })}`
          : t('friends.title')
      }
      style={styles.button}>
      <SymbolView
        name={{ ios: 'person.2', android: 'group', web: 'group' }}
        size={22}
        tintColor={theme.text}
      />
      {pending && <View style={[styles.dot, { backgroundColor: theme.tint }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 4, right: 2, width: 9, height: 9, borderRadius: 5 },
});
