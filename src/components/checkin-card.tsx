import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { CheckIn } from '@/data';
import { useOpenProfile } from '@/hooks/use-open-profile';
import { useTheme } from '@/hooks/use-theme';
import { formatRelative, useI18n } from '@/i18n';

import { Avatar } from './avatar';
import { CheckInActions } from './checkin-actions';
import { CheckInLocation } from './checkin-location';
import { MentionText } from './mention-text';
import { PouchBadge } from './pouch-badge';
import { RatingStars } from './rating-stars';
import { ThemedText } from './themed-text';
import { ViewableImage } from './viewable-image';

export function CheckInCard({
  checkIn,
  showUser = true,
}: {
  checkIn: CheckIn;
  showUser?: boolean;
}) {
  const { t } = useI18n();
  const theme = useTheme();
  const openProfile = useOpenProfile();
  const { product, user } = checkIn;
  const time = (
    <ThemedText type="small" themeColor="textSecondary">
      {formatRelative(checkIn.createdAt, t)}
    </ThemedText>
  );
  const open = (focusComment?: boolean) =>
    router.push({
      pathname: '/check-in/[id]',
      params: focusComment ? { id: checkIn.id, focus: 'comment' } : { id: checkIn.id },
    });

  // Who (opens their profile), what (opens the check-in) and the action buttons are
  // sibling buttons, never nested ones.
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      {showUser && (
        <View style={styles.header}>
          <Pressable
            onPress={() => openProfile(user.id)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.userLink, pressed && { opacity: 0.6 }]}>
            <Avatar url={user.avatarUrl} name={user.displayName} size={40} />
            <View style={styles.headerText}>
              <ThemedText type="small" themeColor="textSecondary">
                <ThemedText type="smallBold">{user.displayName}</ThemedText> {t('feed.checkedIn')}
              </ThemedText>
              {checkIn.location && (
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {t('feed.at')} <ThemedText type="smallBold">{checkIn.location}</ThemedText>
                </ThemedText>
              )}
            </View>
          </Pressable>
          {time}
        </View>
      )}
      <Pressable onPress={() => open()} accessibilityRole="button">
        {({ pressed }) => (
          <View style={[styles.body, pressed && { opacity: 0.7 }]}>
            {showUser ? (
              <ThemedText type="smallBold" numberOfLines={1} style={styles.productName}>
                {product.brand} {product.name}
              </ThemedText>
            ) : (
              <View style={styles.header}>
                <PouchBadge
                  type={product.type}
                  size={40}
                  imageUrl={product.imageUrl}
                  logoUrl={product.brandLogo?.url}
                  brand={product.brand}
                  flavor={product.flavor}
                />
                <ThemedText type="smallBold" numberOfLines={1} style={styles.headerText}>
                  {product.brand} {product.name}
                </ThemedText>
                {time}
              </View>
            )}
            {checkIn.rating != null && <RatingStars value={checkIn.rating} size={14} />}
            {!!checkIn.note && <MentionText type="small">{checkIn.note}</MentionText>}
            {checkIn.tags.length > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {checkIn.tags.map((tag) => t(`tags.${tag}`)).join(' · ')}
              </ThemedText>
            )}
            {/* With the author shown, the place is already in the header line. */}
            {!showUser && checkIn.location && <CheckInLocation location={checkIn.location} />}
            {checkIn.photoUrl && (
              <ViewableImage
                url={checkIn.photoUrl}
                style={[styles.photo, { backgroundColor: theme.backgroundSelected }]}
                contentFit="cover"
                transition={200}
                accessibilityIgnoresInvertColors
              />
            )}
          </View>
        )}
      </Pressable>
      <View style={[styles.actions, { borderTopColor: theme.separator }]}>
        <CheckInActions checkIn={checkIn} onComment={() => open(true)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: Spacing.three,
    paddingBottom: Spacing.two,
    gap: Spacing.two,
    borderCurve: 'continuous',
  },
  body: { gap: Spacing.two },
  actions: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 4 },
  headerText: { flex: 1 },
  userLink: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 4 },
  productName: { fontSize: 16 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14 },
});
