import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { largeTitleOptions } from '@/components/header-title';
import { useI18n } from '@/i18n';

// iOS 26 renders a Liquid Glass header over scrolling content; Android keeps a solid bar.
const isIOS = Platform.OS === 'ios';

export default function SearchLayout() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={{ headerTransparent: isIOS }}>
      <Stack.Screen name="index" options={largeTitleOptions(t('search.title'))} />
    </Stack>
  );
}
