import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { usePremium } from '@/hooks/use-premium';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { appIconsSupported, currentAppIcon, setAppIcon, type AppIcon } from '@/lib/app-icon';
import { notify } from '@/lib/confirm';

import { PlusLock } from './plus-lock';
import { ThemedText } from './themed-text';

const OPTIONS: { icon: AppIcon | null; preview: number }[] = [
  { icon: null, preview: require('@/assets/images/app-icons/default-preview.png') },
  { icon: 'Dark', preview: require('@/assets/images/app-icons/dark-preview.png') },
  { icon: 'Purple', preview: require('@/assets/images/app-icons/purple-preview.png') },
  { icon: 'Blue', preview: require('@/assets/images/app-icons/blue-preview.png') },
  { icon: 'Orange', preview: require('@/assets/images/app-icons/orange-preview.png') },
];

/** In Settings: pick the home-screen icon. A Plus perk; hidden where icons can't change. */
export function AppIconPicker() {
  const { t } = useI18n();
  const theme = useTheme();
  const premium = usePremium();
  const [current, setCurrent] = useState(currentAppIcon);
  if (!appIconsSupported) return null;

  async function pick(icon: AppIcon | null) {
    try {
      await setAppIcon(icon);
      setCurrent(icon);
    } catch {
      notify(t('appIcon.error'));
    }
  }

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">{t('appIcon.title')}</ThemedText>
      {premium ? (
        <View style={styles.row}>
          {OPTIONS.map((o) => (
            <Pressable
              key={o.icon ?? 'default'}
              onPress={() => pick(o.icon)}
              accessibilityRole="radio"
              accessibilityState={{ selected: current === o.icon }}
              accessibilityLabel={t(`appIcon.names.${o.icon ?? 'Default'}`)}
              style={[
                styles.option,
                { borderColor: current === o.icon ? theme.tint : 'transparent' },
              ]}>
              <Image source={o.preview} style={styles.icon} />
            </Pressable>
          ))}
        </View>
      ) : (
        <PlusLock title={t('plus.features.icons.title')} text={t('plus.features.icons.text')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  option: { borderWidth: 2, borderRadius: 18, padding: 2 },
  icon: { width: 56, height: 56, borderRadius: 14 },
});
