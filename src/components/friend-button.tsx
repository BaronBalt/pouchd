import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery, type Profile } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { confirmDestructive, notify } from '@/lib/confirm';

import { GlassSurface } from './glass-surface';
import { ThemedText } from './themed-text';

/** Add friend / request sent / accept or decline / friends, depending on how you're related. */
export function FriendButton({ user }: { user: Profile }) {
  const { t } = useI18n();
  const theme = useTheme();
  const status = useQuery(`friend-status:${user.id}`, () => repo.getFriendStatus(user.id));
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      invalidateQueries();
    } catch {
      notify(t('friends.error'));
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    const ok = await confirmDestructive(
      t('friends.removeConfirm', { name: user.displayName }),
      '',
      t('friends.remove'),
      t('friends.cancel'),
    );
    if (ok) run(() => repo.removeFriend(user.id));
  }

  const s = status.data;
  if (!s || s === 'self') {
    return status.loading ? <ActivityIndicator style={styles.loading} /> : null;
  }

  if (s === 'incoming') {
    return (
      <View style={styles.row}>
        <ThemedText type="small" themeColor="textSecondary">
          {user.displayName} {t('friends.wantsToBeFriends')}
        </ThemedText>
        <View style={styles.buttons}>
          <Button
            label={t('friends.accept')}
            primary
            busy={busy}
            onPress={() => run(() => repo.acceptFriendRequest(user.id))}
          />
          <Button
            label={t('friends.decline')}
            busy={busy}
            onPress={() => run(() => repo.removeFriend(user.id))}
          />
        </View>
      </View>
    );
  }

  if (s === 'none') {
    return (
      <Button
        label={t('friends.add')}
        icon={{ ios: 'person.badge.plus', android: 'person_add', web: 'person_add' }}
        primary
        busy={busy}
        onPress={() => run(() => repo.sendFriendRequest(user.id))}
      />
    );
  }

  if (s === 'outgoing') {
    return (
      <Button
        label={t('friends.requested')}
        icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
        busy={busy}
        accessibilityHint={t('friends.cancelRequest')}
        onPress={() => run(() => repo.removeFriend(user.id))}
      />
    );
  }

  return (
    <Button
      label={t('friends.isFriend')}
      icon={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
      tint={theme.tint}
      busy={busy}
      accessibilityHint={t('friends.remove')}
      onPress={confirmRemove}
    />
  );
}

type Icon = React.ComponentProps<typeof SymbolView>['name'];

function Button({
  label,
  icon,
  primary,
  tint,
  busy,
  onPress,
  accessibilityHint,
}: {
  label: string;
  icon?: Icon;
  primary?: boolean;
  /** Text/icon color for a non-primary button. */
  tint?: string;
  busy?: boolean;
  onPress: () => void;
  accessibilityHint?: string;
}) {
  const theme = useTheme();
  const color = primary ? theme.onTint : (tint ?? theme.text);
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      style={styles.buttonWrap}>
      <GlassSurface
        interactive
        tintColor={primary ? theme.tint : undefined}
        style={[styles.button, busy && { opacity: 0.6 }]}>
        {icon && <SymbolView name={icon} size={16} tintColor={color} />}
        <ThemedText type="smallBold" style={{ color }}>
          {label}
        </ThemedText>
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loading: { alignSelf: 'flex-start' },
  row: { gap: Spacing.two },
  buttons: { flexDirection: 'row', gap: Spacing.two },
  buttonWrap: { alignSelf: 'flex-start' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    height: 40,
    borderRadius: 20,
  },
});
