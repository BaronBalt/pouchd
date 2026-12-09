import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckInCard } from '@/components/checkin-card';
import { Chip } from '@/components/chip';
import { GlassSurface } from '@/components/glass-surface';
import { ProfileHero, ProfileStats } from '@/components/profile-hero';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import {
  AppleReauthRequiredError,
  AuthCanceledError,
  isDemoMode,
  repo,
  useQuery,
  type ProfileImageKind,
} from '@/data';
import { useAuth } from '@/hooks/use-auth';
import {
  setAppearancePref,
  useAppearancePref,
  type AppearancePref,
} from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n, type LanguagePref } from '@/i18n';
import { confirmDestructive, notify } from '@/lib/confirm';
import { selectImage } from '@/lib/select-image';

const APPEARANCES: AppearancePref[] = ['system', 'light', 'dark'];

const LANGS: { pref: LanguagePref; label?: string }[] = [
  { pref: 'system' },
  { pref: 'en', label: 'English' },
  { pref: 'sv', label: 'Svenska' },
];

export default function ProfileScreen() {
  const { t, pref, setPref } = useI18n();
  const appearance = useAppearancePref();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, signOut, deleteAccount, refreshProfile } = useAuth();
  const [deleting, setDeleting] = useState(false);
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

  async function onDelete() {
    const ok = await confirmDestructive(
      t('account.deleteConfirmTitle'),
      t('account.deleteConfirmBody'),
      t('account.delete'),
      t('account.cancel'),
    );
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteAccount();
    } catch (e) {
      setDeleting(false);
      if (e instanceof AuthCanceledError) return;
      const message =
        e instanceof AppleReauthRequiredError ? t('account.appleReauth') : t('account.deleteError');
      notify(message);
    }
  }

  // The list is the screen's root view: iOS finds it there to shrink the tab bar while
  // scrolling down and bring it back when scrolling up.
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{
        paddingBottom: BottomTabInset + insets.bottom,
      }}>
      {profile && <ProfileHero profile={profile} onEdit={changeImage} uploading={uploading} />}

      <View style={styles.content}>
        <ProfileStats checkIns={checkIns} />

        <Pressable onPress={() => router.push('/friends')} accessibilityRole="button">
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
              <View style={[styles.badge, { backgroundColor: theme.tint }]}>
                <ThemedText type="smallBold" style={{ color: theme.onTint }}>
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
          <ThemedText type="smallBold">{t('profile.language')}</ThemedText>
          <View style={styles.row}>
            {LANGS.map((l) => (
              <Chip
                key={l.pref}
                label={l.label ?? t('profile.system')}
                selected={pref === l.pref}
                onPress={() => setPref(l.pref)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold">{t('profile.appearance')}</ThemedText>
          <View style={styles.row}>
            {APPEARANCES.map((a) => (
              <Chip
                key={a}
                label={t(`profile.${a}`)}
                selected={appearance === a}
                onPress={() => setAppearancePref(a)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="smallBold">{t('profile.history')}</ThemedText>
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

        <View style={styles.section}>
          <ThemedText type="smallBold">{t('account.title')}</ThemedText>
          <Pressable onPress={() => router.push('/blocked')} accessibilityRole="button">
            <GlassSurface interactive style={styles.accountButton}>
              <ThemedText>{t('block.listTitle')}</ThemedText>
            </GlassSurface>
          </Pressable>
          <Pressable onPress={() => router.push('/terms')} accessibilityRole="button">
            <GlassSurface interactive style={styles.accountButton}>
              <ThemedText>{t('terms.title')}</ThemedText>
            </GlassSurface>
          </Pressable>
          <Pressable onPress={() => router.push('/privacy')} accessibilityRole="button">
            <GlassSurface interactive style={styles.accountButton}>
              <ThemedText>{t('privacy.title')}</ThemedText>
            </GlassSurface>
          </Pressable>
          <Pressable onPress={() => signOut()} accessibilityRole="button">
            <GlassSurface interactive style={styles.accountButton}>
              <ThemedText>{t('account.signOut')}</ThemedText>
            </GlassSurface>
          </Pressable>
          <Pressable onPress={onDelete} disabled={deleting} accessibilityRole="button">
            <GlassSurface interactive style={styles.accountButton}>
              <ThemedText style={{ color: '#E5484D' }}>{t('account.delete')}</ThemedText>
            </GlassSurface>
          </Pressable>
        </View>

        {isDemoMode && (
          <ThemedText type="small" themeColor="textSecondary">
            {t('profile.demo')}
          </ThemedText>
        )}
        <ThemedText type="small" themeColor="textSecondary">
          {t('warning')}
        </ThemedText>
      </View>
    </ScrollView>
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
  row: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
  accountButton: {
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
    borderCurve: 'continuous',
  },
});
