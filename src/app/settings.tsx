import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconPicker } from '@/components/app-icon-picker';
import { CheckInAlertsList } from '@/components/checkin-alerts-list';
import { Chip } from '@/components/chip';
import { GlassSurface } from '@/components/glass-surface';
import { NotificationSettingsSection } from '@/components/notification-settings';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { AppleReauthRequiredError, AuthCanceledError, isDemoMode } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import {
  setAppearancePref,
  useAppearancePref,
  type AppearancePref,
} from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { useI18n, type LanguagePref } from '@/i18n';
import { confirmDestructive, notify } from '@/lib/confirm';

const APPEARANCES: AppearancePref[] = ['system', 'light', 'dark'];

const LANGS: { pref: LanguagePref; label?: string }[] = [
  { pref: 'system' },
  { pref: 'en', label: 'English' },
  { pref: 'sv', label: 'Svenska' },
];

/** Settings, from the gear on your profile: language, appearance and your account. */
export default function SettingsScreen() {
  const { t, pref, setPref } = useI18n();
  const appearance = useAppearancePref();
  const insets = useSafeAreaInsets();
  const { signOut, deleteAccount } = useAuth();
  const [deleting, setDeleting] = useState(false);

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

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}>
        <SettingsRow label={t('plus.settingsRow')} onPress={() => router.push('/plus')} />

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

        <AppIconPicker />

        <NotificationSettingsSection />
        <CheckInAlertsList />

        <View style={styles.section}>
          <ThemedText type="smallBold">{t('account.title')}</ThemedText>
          <SettingsRow label={t('block.listTitle')} onPress={() => router.push('/blocked')} />
          <SettingsRow label={t('terms.title')} onPress={() => router.push('/terms')} />
          <SettingsRow label={t('privacy.title')} onPress={() => router.push('/privacy')} />
          <SettingsRow label={t('account.signOut')} onPress={() => signOut()} chevron={false} />
          <SettingsRow
            label={t('account.delete')}
            onPress={onDelete}
            disabled={deleting}
            destructive
            chevron={false}
          />
        </View>

        {isDemoMode && (
          <ThemedText type="small" themeColor="textSecondary">
            {t('profile.demo')}
          </ThemedText>
        )}
      </ScrollView>
    </ThemedView>
  );
}

function SettingsRow({
  label,
  onPress,
  disabled,
  destructive,
  chevron = true,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
  chevron?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button">
      <GlassSurface interactive style={styles.rowButton}>
        <ThemedText style={[styles.flex, destructive && { color: '#E5484D' }]}>{label}</ThemedText>
        {chevron && (
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={14}
            tintColor={theme.textSecondary}
          />
        )}
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four },
  section: { gap: Spacing.two + 4 },
  row: { flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' },
  rowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
    borderCurve: 'continuous',
  },
});
