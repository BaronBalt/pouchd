import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { repo, useQuery, type Profile } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

import { GlassSurface } from './glass-surface';
import { ThemedText } from './themed-text';
import { UserRow } from './user-row';

/**
 * In Settings: every friend whose check-ins you get notified about (the bell on their
 * profile), with a filled bell to turn each one off.
 */
export function CheckInAlertsList() {
  const { t } = useI18n();
  const theme = useTheme();
  const list = useQuery('checkin-alerts', () => repo.listCheckInAlerts());
  // Turned off here: kept in the list (bell empty) until you leave, so a mistap can be undone.
  const [off, setOff] = useState<Set<string>>(new Set());

  async function toggle(user: Profile) {
    const nowOn = off.has(user.id);
    const next = new Set(off);
    if (nowOn) next.delete(user.id);
    else next.add(user.id);
    setOff(next);
    try {
      await repo.setCheckInAlert(user.id, nowOn);
    } catch {
      setOff(off);
      notify(t('notifications.error'));
    }
  }

  const people = list.data;
  if (!people) return null;

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{t('notifications.alertsTitle')}</ThemedText>
      {people.length ? (
        <GlassSurface style={styles.card}>
          {people.map((p, i) => {
            const on = !off.has(p.id);
            return (
              <View
                key={p.id}
                style={
                  i > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.backgroundSelected,
                  }
                }>
                <UserRow
                  user={p}
                  accessory={
                    <Pressable
                      onPress={() => toggle(p)}
                      hitSlop={8}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={t(
                        on ? 'notifications.alertsRemove' : 'notifications.alertA11yOff',
                        { name: p.displayName },
                      )}
                      style={styles.bell}>
                      <SymbolView
                        name={
                          on
                            ? {
                                ios: 'bell.fill',
                                android: 'notifications_active',
                                web: 'notifications_active',
                              }
                            : {
                                ios: 'bell.slash',
                                android: 'notifications_off',
                                web: 'notifications_off',
                              }
                        }
                        size={20}
                        tintColor={on ? theme.tint : theme.textSecondary}
                      />
                    </Pressable>
                  }
                />
              </View>
            );
          })}
        </GlassSurface>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          {t('notifications.alertsEmpty')}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two + 4 },
  card: { borderRadius: 16, borderCurve: 'continuous', overflow: 'hidden' },
  bell: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
