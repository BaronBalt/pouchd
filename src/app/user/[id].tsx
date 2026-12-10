import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckInAlertButton } from '@/components/checkin-alert-button';
import { CheckInCard } from '@/components/checkin-card';
import { FavoritesSection } from '@/components/favorites-section';
import { FriendButton } from '@/components/friend-button';
import { GlassSurface } from '@/components/glass-surface';
import { ListsSection } from '@/components/lists-section';
import { HeaderMenuButton } from '@/components/header-menu-button';
import { ProfileHero, ProfileStats } from '@/components/profile-hero';
import { QueryState } from '@/components/query-state';
import { countRatings, RatingChart } from '@/components/rating-chart';
import { TasteMatchSection } from '@/components/taste-match-section';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { repo, useQuery } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { showActions } from '@/lib/actions';
import { blockWithConfirm, openReport, unblock } from '@/lib/moderation';

/** Someone else's profile: their check-ins and a button to become friends. */
export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const user = useQuery(`profile:${id}`, () => repo.getProfile(id));
  const checkIns = useQuery(`user-checkins:${id}`, () => repo.listUserCheckIns(id));
  const blocked = useQuery(`blocked:${id}`, () => repo.isBlocked(id));
  const friendStatus = useQuery(`friend-status:${id}`, () => repo.getFriendStatus(id));

  const u = user.data;
  if (!u) {
    return (
      <ThemedView style={styles.flex}>
        <QueryState
          loading={user.loading}
          error={user.error}
          empty
          emptyText={t('user.notFound')}
          onRetry={user.refetch}
        />
      </ThemedView>
    );
  }

  const isBlocked = !!blocked.data;
  // Nothing of theirs is shown once you've blocked them.
  const list = isBlocked ? [] : (checkIns.data ?? []);

  function menu() {
    showActions(
      [
        { label: t('report.user'), onPress: () => openReport('user', u!.id) },
        isBlocked
          ? { label: t('block.unblock'), onPress: () => unblock(t, u!.id) }
          : {
              label: t('block.action'),
              destructive: true,
              onPress: () => blockWithConfirm(t, u!),
            },
      ],
      t('friends.cancel'),
    );
  }

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen options={{ headerRight: () => <HeaderMenuButton onPress={menu} /> }} />
      <ScrollView
        // The banner runs up under the see-through header, like on your own profile.
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}>
        <ProfileHero
          profile={u}
          action={
            friendStatus.data === 'friends' && !isBlocked ? (
              <CheckInAlertButton user={u} />
            ) : undefined
          }
        />
        <View style={styles.content}>
          {isBlocked ? (
            <View style={styles.blocked}>
              <ThemedText themeColor="textSecondary">{t('block.blocked')}</ThemedText>
              <Pressable onPress={() => unblock(t, u.id)} accessibilityRole="button">
                <GlassSurface interactive style={styles.unblock}>
                  <ThemedText type="smallBold">{t('block.unblock')}</ThemedText>
                </GlassSurface>
              </Pressable>
            </View>
          ) : (
            <FriendButton user={u} />
          )}
          {!isBlocked && <ProfileStats checkIns={list} />}
          {!isBlocked && <FavoritesSection userId={u.id} premium={u.premium} />}
          {!isBlocked && <ListsSection userId={u.id} />}
          {!isBlocked && <RatingChart counts={countRatings(list.map((c) => c.rating))} />}
          {!isBlocked && friendStatus.data === 'friends' && (
            <TasteMatchSection user={u} checkIns={list} />
          )}
          {!isBlocked && friendStatus.data === 'friends' && <TheirFriendsRow userId={u.id} />}
          {!isBlocked && (
            <View style={styles.section}>
              <ThemedText type="smallBold">{t('user.checkIns')}</ThemedText>
              {list.map((c) => (
                <CheckInCard key={c.id} checkIn={c} showUser={false} />
              ))}
              <QueryState
                loading={checkIns.loading}
                error={checkIns.error}
                empty={!list.length}
                emptyText={t('user.empty')}
                onRetry={checkIns.refetch}
              />
            </View>
          )}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

/** "12 friends ›" on a friend's profile, to the list of their friends. */
function TheirFriendsRow({ userId }: { userId: string }) {
  const { t } = useI18n();
  const theme = useTheme();
  const friends = useQuery(`user-friends:${userId}`, () => repo.listUserFriends(userId));
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/friends-of/[id]', params: { id: userId } })}
      accessibilityRole="button">
      <GlassSurface interactive style={styles.friendsRow}>
        <SymbolView
          name={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
          size={20}
          tintColor={theme.tint}
        />
        <ThemedText type="smallBold" style={styles.flex}>
          {friends.data ? t('friends.count', { count: friends.data.length }) : t('friends.title')}
        </ThemedText>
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
  friendsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
    borderCurve: 'continuous',
  },
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.four, marginTop: Spacing.three },
  section: { gap: Spacing.two + 4 },
  blocked: { gap: Spacing.two, alignItems: 'flex-start' },
  unblock: {
    height: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: 20,
    justifyContent: 'center',
  },
});
