import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { repo, useQuery, type NotificationSettings } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';
import { pushPermissionDenied } from '@/lib/push';

import { GlassSurface } from './glass-surface';
import { ThemedText } from './themed-text';

const ROWS: { key: keyof NotificationSettings; label: string; hint?: string }[] = [
  { key: 'friendRequests', label: 'notifications.friendRequests' },
  { key: 'comments', label: 'notifications.comments', hint: 'notifications.commentsHint' },
  { key: 'mentions', label: 'notifications.mentions', hint: 'notifications.mentionsHint' },
  { key: 'likes', label: 'notifications.likes' },
  {
    key: 'friendCheckIns',
    label: 'notifications.friendCheckIns',
    hint: 'notifications.friendCheckInsHint',
  },
];

/** Which kinds of notification reach you as push notifications, in Settings. */
export function NotificationSettingsSection() {
  const { t } = useI18n();
  const theme = useTheme();
  const saved = useQuery('notification-settings', () => repo.getNotificationSettings());
  const [local, setLocal] = useState<NotificationSettings | null>(null);
  const [systemOff, setSystemOff] = useState(false);
  const value = local ?? saved.data;

  useEffect(() => {
    pushPermissionDenied().then(setSystemOff, () => {});
  }, []);

  async function toggle(key: keyof NotificationSettings, on: boolean) {
    if (!value) return;
    const next = { ...value, [key]: on };
    setLocal(next);
    try {
      await repo.setNotificationSettings(next);
    } catch {
      setLocal(value);
      notify(t('notifications.error'));
    }
  }

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{t('notifications.settingsTitle')}</ThemedText>
      {systemOff && (
        <View style={styles.systemOff}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('notifications.systemOff')}
          </ThemedText>
          <Pressable onPress={() => Linking.openSettings()} accessibilityRole="button">
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              {t('notifications.openSystemSettings')}
            </ThemedText>
          </Pressable>
        </View>
      )}
      <GlassSurface style={styles.card}>
        {ROWS.map((r, i) => (
          <View
            key={r.key}
            style={[
              styles.row,
              i > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: theme.backgroundSelected,
              },
            ]}>
            <View style={styles.flex}>
              <ThemedText>{t(r.label)}</ThemedText>
              {r.hint && (
                <ThemedText type="small" themeColor="textSecondary">
                  {t(r.hint)}
                </ThemedText>
              )}
            </View>
            <Switch
              value={value?.[r.key] ?? true}
              disabled={!value}
              onValueChange={(on) => toggle(r.key, on)}
              trackColor={{ true: theme.tint }}
              accessibilityLabel={t(r.label)}
            />
          </View>
        ))}
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: Spacing.two + 4 },
  systemOff: { gap: Spacing.one },
  card: { borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
  },
});
