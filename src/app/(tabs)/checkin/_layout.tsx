import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { largeTitleOptions } from '@/components/header-title';
import { useI18n } from '@/i18n';

const isIOS = Platform.OS === 'ios';

export default function CheckInTabLayout() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={{ headerTransparent: isIOS }}>
      <Stack.Screen name="index" options={largeTitleOptions(t('checkInPicker.title'))} />
    </Stack>
  );
}
