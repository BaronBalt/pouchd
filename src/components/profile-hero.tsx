import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import type { CheckIn, Profile, ProfileImageKind } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { showActions } from '@/lib/actions';

import { Avatar } from './avatar';
import { GlassSurface } from './glass-surface';
import { ImageViewer } from './image-viewer';
import { PlusBadge } from './plus-badge';
import { ThemedText } from './themed-text';

/**
 * Banner, profile picture and name. Pass `onEdit` on your own profile to make the
 * pictures tappable; other people's profiles are read-only.
 */
export function ProfileHero({
  profile,
  onEdit,
  uploading,
  action,
}: {
  profile: Profile;
  onEdit?: (kind: ProfileImageKind) => void;
  uploading?: ProfileImageKind | null;
  /** Shown to the right of the profile picture, just under the banner. */
  action?: ReactNode;
}) {
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // On iOS the banner runs up under the transparent glass header and status bar.
  const bannerTop = Platform.OS === 'ios' ? insets.top : 0;
  const [viewing, setViewing] = useState<string | null>(null);

  // Your own picture: look at it or change it. Someone else's: look at it.
  function onAvatarPress() {
    const url = profile.avatarUrl;
    if (!onEdit) {
      if (url) setViewing(url);
      return;
    }
    if (!url) return onEdit('avatar');
    showActions(
      [
        { label: t('images.viewAvatar'), onPress: () => setViewing(url) },
        { label: t('images.changeAvatar'), onPress: () => onEdit('avatar') },
      ],
      t('images.cancel'),
    );
  }

  // Same for the banner.
  function onBannerPress() {
    const url = profile.bannerUrl;
    if (!onEdit) {
      if (url) setViewing(url);
      return;
    }
    if (!url) return onEdit('banner');
    showActions(
      [
        { label: t('images.viewBanner'), onPress: () => setViewing(url) },
        { label: t('images.changeBanner'), onPress: () => onEdit('banner') },
      ],
      t('images.cancel'),
    );
  }

  const banner = (
    <View
      style={[
        styles.banner,
        {
          height: 150 + bannerTop,
          backgroundColor: profile.bannerColor ?? theme.tint + '33',
        },
      ]}>
      {profile.bannerUrl && (
        <Image
          source={{ uri: profile.bannerUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
        />
      )}
      {uploading === 'banner' && <ActivityIndicator style={styles.center} color="#fff" />}
    </View>
  );

  const avatar = (
    <Avatar
      url={profile.avatarUrl}
      name={profile.displayName}
      size={96}
      borderColor={theme.background}
    />
  );

  return (
    <View>
      {onEdit || profile.bannerUrl ? (
        <Pressable
          onPress={onBannerPress}
          accessibilityRole={onEdit ? 'button' : 'imagebutton'}
          accessibilityLabel={t(onEdit ? 'images.changeBanner' : 'images.viewBanner')}>
          {banner}
        </Pressable>
      ) : (
        banner
      )}
      <View style={styles.identity}>
        <View style={styles.avatarRow}>
          {onEdit ? (
            <Pressable
              onPress={onAvatarPress}
              accessibilityRole="button"
              accessibilityLabel={t('images.changeAvatar')}
              style={styles.avatarWrap}>
              {avatar}
              <View
                style={[
                  styles.cameraBadge,
                  { backgroundColor: theme.backgroundSelected, borderColor: theme.background },
                ]}>
                {uploading === 'avatar' ? (
                  <ActivityIndicator size="small" />
                ) : (
                  <SymbolView
                    name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
                    size={14}
                    tintColor={theme.text}
                  />
                )}
              </View>
            </Pressable>
          ) : profile.avatarUrl ? (
            <Pressable
              onPress={onAvatarPress}
              accessibilityRole="imagebutton"
              accessibilityLabel={t('images.viewAvatar')}
              style={styles.avatarWrap}>
              {avatar}
            </Pressable>
          ) : (
            <View style={styles.avatarWrap}>{avatar}</View>
          )}
          {action && <View style={styles.action}>{action}</View>}
        </View>
        <View style={styles.nameRow}>
          <ThemedText type="subtitle">{profile.displayName}</ThemedText>
          {profile.premium && <PlusBadge />}
        </View>
        <ThemedText type="smallBold" themeColor="textSecondary">
          @{profile.username}
        </ThemedText>
        {profile.bio && <ThemedText style={styles.bio}>{profile.bio}</ThemedText>}
      </View>
      <ImageViewer url={viewing} onClose={() => setViewing(null)} />
    </View>
  );
}

/** Check-ins, unique pouches and average rating. */
export function ProfileStats({ checkIns }: { checkIns: CheckIn[] }) {
  const { t } = useI18n();
  const rated = checkIns.filter((c) => c.rating != null);
  const unique = new Set(checkIns.map((c) => c.product.id)).size;
  const avg = rated.length
    ? (rated.reduce((s, c) => s + (c.rating ?? 0), 0) / rated.length).toFixed(2)
    : '–';
  return (
    <GlassSurface style={styles.stats}>
      <Stat value={String(checkIns.length)} label={t('profile.checkIns')} />
      <Stat value={String(unique)} label={t('profile.unique')} />
      <Stat value={avg} label={t('profile.avg')} />
    </GlassSurface>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText type="subtitle">{value}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  banner: { width: '100%', overflow: 'hidden', justifyContent: 'center' },
  center: { alignSelf: 'center' },
  identity: { marginTop: -48, gap: 2, paddingHorizontal: Spacing.three },
  avatarRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.two },
  avatarWrap: { alignSelf: 'flex-start' },
  bio: { marginTop: Spacing.two, lineHeight: 22 },
  // The avatar's top half overlaps the banner; this sits level with its lower half.
  action: { marginTop: 48 + Spacing.two },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stats: {
    flexDirection: 'row',
    borderRadius: 24,
    paddingVertical: Spacing.three,
    borderCurve: 'continuous',
  },
  stat: { flex: 1, alignItems: 'center' },
});
