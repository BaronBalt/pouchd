import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { BANNER_COLORS, repo } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

import { PlusLock } from './plus-lock';
import { ThemedText } from './themed-text';

/** Plus members pick their banner's colour; it shows when there is no banner picture. */
export function BannerColorPicker() {
  const { t } = useI18n();
  const theme = useTheme();
  const { profile, refreshProfile } = useAuth();
  if (!profile) return null;

  if (!profile.premium)
    return <PlusLock title={t('bannerColor.title')} text={t('plus.features.badge.text')} />;

  async function pick(color: string | null) {
    try {
      await repo.setBannerColor(color);
      await refreshProfile();
    } catch {
      notify(t('bannerColor.error'));
    }
  }

  const current = profile.bannerColor;
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{t('bannerColor.title')}</ThemedText>
      <View style={styles.row}>
        <Swatch
          color={theme.tint + '33'}
          selected={!current}
          label={t('bannerColor.default')}
          onPress={() => pick(null)}
        />
        {BANNER_COLORS.map((c) => (
          <Swatch key={c} color={c} selected={current === c} label={c} onPress={() => pick(c)} />
        ))}
      </View>
      {profile.bannerUrl && (
        <ThemedText type="small" themeColor="textSecondary">
          {t('bannerColor.hasPicture')}
        </ThemedText>
      )}
    </View>
  );
}

function Swatch({
  color,
  selected,
  label,
  onPress,
}: {
  color: string;
  selected: boolean;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        styles.swatch,
        { backgroundColor: color, borderColor: selected ? theme.text : 'transparent' },
      ]}>
      {selected && (
        <SymbolView
          name={{ ios: 'checkmark', android: 'check', web: 'check' }}
          size={16}
          weight="bold"
          tintColor="#fff"
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
