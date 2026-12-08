import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { Profile } from '@/data';
import { useOpenProfile } from '@/hooks/use-open-profile';

import { Avatar } from './avatar';
import { ThemedText } from './themed-text';

/** A person in a list; tap to open their profile. `accessory` sits on the right. */
export function UserRow({
  user,
  subtitle,
  accessory,
}: {
  user: Profile;
  subtitle?: string;
  accessory?: React.ReactNode;
}) {
  const openProfile = useOpenProfile();
  // The row and the accessory are siblings so accessory buttons aren't nested in the row's button.
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => openProfile(user.id)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}>
        <Avatar url={user.avatarUrl} name={user.displayName} size={44} />
        <View style={styles.text}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {user.displayName}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            @{user.username}
            {subtitle ? ` · ${subtitle}` : ''}
          </ThemedText>
        </View>
      </Pressable>
      {accessory}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 4 },
  text: { flex: 1 },
});
