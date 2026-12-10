import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckInCard } from '@/components/checkin-card';
import { FavoritesSection } from '@/components/favorites-section';
import { GlassSurface } from '@/components/glass-surface';
import { ListsSection } from '@/components/lists-section';
import { PlusBadge } from '@/components/plus-badge';
import { ProfileHero, ProfileStats } from '@/components/profile-hero';
import { QueryState } from '@/components/query-state';
import { countRatings, RatingChart } from '@/components/rating-chart';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { repo, useQuery, type ProfileImageKind } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';
import { selectImage } from '@/lib/select-image';

export default function ProfileScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile } = useAuth();
  const [uploading, setUploading] = useState<ProfileImageKind | null>(null);
  const mine = useQuery('my-checkins', () => repo.listMyCheckIns());
  const friends = useQuery('friends', () => repo.listFriends());
  const requests = useQuery('friend-requests', () => repo.listFriendRequests());

  const checkIns = mine.data ?? [];
  const requestCount = requests.data?.length ?? 0;

  async function changeImage(kind: ProfileImageKind) {
    const current = kind === 'avatar' ? profile?.avatarUrl : profile?.bannerUrl;
    const picked = await selectImage(t, {
      maxSize: kind === 'avatar' ? 512 : 1500,
      square: kind === 'avatar',
      canRemove: !!current,
    });
    if (!picked) return;
    setUploading(kind);
    try {
      await repo.setProfileImage(kind, picked === 'remove' ? null : picked.uri);
      await refreshProfile();
    } catch {
      notify(t('images.error'));
    } finally {
      setUploading(null);
    }
  }

  // The list stays the first view on the screen: iOS looks for it there to shrink the tab
  // bar while scrolling down and bring it back when scrolling up.
  return (
    <View style={styles.flex}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          paddingBottom: BottomTabInset + insets.bottom,
        }}>
        {profile && (
          <ProfileHero
            profile={profile}
            onEdit={changeImage}
            uploading={uploading}
            action={
              <Pressable onPress={() => router.push('/edit-profile')} accessibilityRole="button">
                <GlassSurface interactive style={styles.editButton}>
                  <SymbolView
                    name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                    size={15}
                    weight="semibold"
                    tintColor={theme.text}
                  />
                  <ThemedText type="smallBold">{t('editProfile.button')}</ThemedText>
                </GlassSurface>
              </Pressable>
            }
          />
        )}

        <View style={styles.content}>
          <ProfileStats checkIns={checkIns} />

          {profile && <FavoritesSection userId={profile.id} premium={profile.premium} editable />}

          {profile && <ListsSection userId={profile.id} editable />}

          <RatingChart
            counts={countRatings(checkIns.map((c) => c.rating))}
            title={t('ratingChart.mine')}
          />

          <Pressable onPress={() => router.push('/stats')} accessibilityRole="button">
            <GlassSurface interactive style={styles.friendsRow}>
              <SymbolView
                name={{ ios: 'chart.bar.xaxis', android: 'insights', web: 'insights' }}
                size={20}
                tintColor={theme.tint}
              />
              <ThemedText type="smallBold" style={styles.flex}>
                {t('stats.title')}
              </ThemedText>
              {!profile?.premium && <PlusBadge />}
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                tintColor={theme.textSecondary}
              />
            </GlassSurface>
          </Pressable>

          <Pressable
            onPress={() => router.push('/friends')}
            accessibilityRole="button"
            accessibilityLabel={
              requestCount
                ? `${t('friends.title')}, ${t('friends.pending', { count: requestCount })}`
                : undefined
            }>
            <GlassSurface interactive style={styles.friendsRow}>
              <SymbolView
                name={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
                size={20}
                tintColor={theme.tint}
              />
              <ThemedText type="smallBold" style={styles.flex}>
                {friends.data
                  ? t('friends.count', { count: friends.data.length })
                  : t('friends.title')}
              </ThemedText>
              {requestCount > 0 && (
                <View style={[styles.badge, { backgroundColor: theme.badge }]}>
                  <ThemedText type="smallBold" style={{ color: theme.onBadge }}>
                    {t('friends.pending', { count: requestCount })}
                  </ThemedText>
                </View>
              )}
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={14}
                tintColor={theme.textSecondary}
              />
            </GlassSurface>
          </Pressable>

          <View style={styles.section}>
            <View style={styles.historyHeader}>
              <ThemedText type="smallBold" style={styles.flex}>
                {t('profile.history')}
              </ThemedText>
              {checkIns.length > 0 && (
                <Pressable onPress={() => router.push('/my-log')} accessibilityRole="button">
                  <ThemedText type="smallBold" style={{ color: theme.tint }}>
                    {t('myLog.open')}
                  </ThemedText>
                </Pressable>
              )}
            </View>
            {checkIns.map((c) => (
              <CheckInCard key={c.id} checkIn={c} showUser={false} />
            ))}
            <QueryState
              loading={mine.loading}
              error={mine.error}
              empty={!checkIns.length}
              emptyText={t('profile.empty')}
              onRetry={mine.refetch}
            />
          </View>

          <ThemedText type="small" themeColor="textSecondary">
            {t('warning')}
          </ThemedText>
        </View>
      </ScrollView>
      {/* Outside the list, so it stays in the corner while you scroll. */}
      <Pressable
        onPress={() => router.push('/settings')}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('settings.title')}
        // Where a header button sits: right under the status bar.
        style={[styles.settings, { top: Platform.OS === 'ios' ? insets.top : Spacing.two }]}>
        <GlassSurface interactive style={styles.settingsGlass}>
          <SymbolView
            name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }}
            size={20}
            tintColor={theme.text}
          />
        </GlassSurface>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: Spacing.three, gap: Spacing.four, marginTop: Spacing.four },
  friendsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
    borderCurve: 'continuous',
  },
  badge: { borderRadius: 999, paddingHorizontal: Spacing.two + 2, paddingVertical: 2 },
  section: { gap: Spacing.two + 4 },
  historyHeader: { flexDirection: 'row', alignItems: 'center' },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    height: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: 18,
  },
  settings: { position: 'absolute', right: Spacing.three },
  settingsGlass: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
