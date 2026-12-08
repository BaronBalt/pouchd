import { Alert, Platform } from 'react-native';

import type { I18nT } from '@/i18n';

import {
  CameraPermissionError,
  chooseImageSource,
  pickImage,
  type PickedImage,
} from './pick-image';

function notify(message: string) {
  if (Platform.OS === 'web') window.alert(message);
  else Alert.alert(message);
}

/**
 * The whole "add a picture" flow: camera/library chooser, picking, resizing and
 * user-facing errors. Resolves to the picked image, 'remove', or null when cancelled.
 */
export async function selectImage(
  t: I18nT,
  opts: { maxSize: number; square?: boolean; canRemove?: boolean },
): Promise<PickedImage | 'remove' | null> {
  const source = await chooseImageSource(
    {
      takePhoto: t('images.takePhoto'),
      chooseFromLibrary: t('images.chooseFromLibrary'),
      remove: t('images.remove'),
      cancel: t('images.cancel'),
    },
    { canRemove: opts.canRemove },
  );
  if (!source || source === 'remove') return source;
  try {
    return await pickImage(source, opts);
  } catch (e) {
    notify(e instanceof CameraPermissionError ? t('images.cameraDenied') : t('images.error'));
    return null;
  }
}
