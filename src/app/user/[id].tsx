import { Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckInAlertButton } from '@/components/checkin-alert-button';
import { CheckInCard } from '@/components/checkin-card';
import { FriendButton } from '@/components/friend-button';
import { GlassSurface } from '@/components/glass-surface';
import { HeaderMenuButton } from '@/components/header-menu-button';
import { ProfileHero, ProfileStats } from '@/components/profile-hero';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { repo, useQuery } from '@/data';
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

const styles = StyleSheet.create({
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
