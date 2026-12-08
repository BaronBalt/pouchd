import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { useI18n } from '@/i18n';

const isIOS = Platform.OS === 'ios';

export default function ProfileLayout() {
  const { t } = useI18n();
  return (
    <Stack>
      {/* iOS: no header at all. The banner runs up under the status bar instead; an empty
          glass header only added a blurred band on top of it. */}
      <Stack.Screen
        name="index"
        options={isIOS ? { headerShown: false } : { title: t('profile.title') }}
      />
    </Stack>
  );
}
