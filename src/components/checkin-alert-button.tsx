import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery, type Profile } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

import { GlassSurface } from './glass-surface';
import { ThemedText } from './themed-text';

/** On a friend's profile: a bell to get a notification whenever they check in. */
export function CheckInAlertButton({ user }: { user: Profile }) {
  const { t } = useI18n();
  const theme = useTheme();
  const saved = useQuery(`checkin-alert:${user.id}`, () => repo.getCheckInAlert(user.id));
  const [local, setLocal] = useState<boolean | null>(null);
  const on = local ?? saved.data ?? false;

  async function toggle() {
    const next = !on;
    setLocal(next);
    try {
      await repo.setCheckInAlert(user.id, next);
      // So the list in Settings is current.
      invalidateQueries();
    } catch {
      setLocal(!next);
      notify(t('notifications.error'));
    }
  }

  return (
    <Pressable
      onPress={toggle}
      disabled={saved.data === undefined}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={t(on ? 'notifications.alertA11yOn' : 'notifications.alertA11yOff', {
        name: user.displayName,
      })}>
      <GlassSurface interactive tintColor={on ? theme.tint : undefined} style={styles.button}>
        <SymbolView
          name={
            on
              ? { ios: 'bell.fill', android: 'notifications_active', web: 'notifications_active' }
              : { ios: 'bell', android: 'notifications', web: 'notifications' }
          }
          size={15}
          weight="semibold"
          tintColor={on ? theme.onTint : theme.text}
        />
        <ThemedText type="smallBold" style={on ? { color: theme.onTint } : undefined}>
          {t(on ? 'notifications.alertOn' : 'notifications.alertOff')}
        </ThemedText>
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    height: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: 18,
  },
});
