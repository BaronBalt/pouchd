import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { ActionSheetIOS, Alert, Platform } from 'react-native';

export type ImageSource = 'camera' | 'library';

export class CameraPermissionError extends Error {
  constructor() {
    super('Camera permission denied');
  }
}

type ChooserLabels = {
  takePhoto: string;
  chooseFromLibrary: string;
  remove: string;
  cancel: string;
};

/** Native chooser: action sheet on iOS, dialog on Android, straight to files on web. */
export function chooseImageSource(
  labels: ChooserLabels,
  { canRemove = false } = {},
): Promise<ImageSource | 'remove' | null> {
  if (Platform.OS === 'web') return Promise.resolve('library');

  const options: { label: string; value: ImageSource | 'remove' }[] = [
    { label: labels.takePhoto, value: 'camera' },
    { label: labels.chooseFromLibrary, value: 'library' },
    ...(canRemove ? [{ label: labels.remove, value: 'remove' as const }] : []),
  ];

  return new Promise((resolve) => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [...options.map((o) => o.label), labels.cancel],
          cancelButtonIndex: options.length,
          destructiveButtonIndex: canRemove ? options.length - 1 : undefined,
        },
        (i) => resolve(i < options.length ? options[i].value : null),
      );
      return;
    }
    Alert.alert(
      '',
      undefined,
      [
        ...options.map((o) => ({
          text: o.label,
          style: o.value === 'remove' ? ('destructive' as const) : ('default' as const),
          onPress: () => resolve(o.value),
        })),
        { text: labels.cancel, style: 'cancel' as const, onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}

export type PickedImage = { uri: string; width: number; height: number };

/**
 * Opens the camera or photo library and returns a JPEG whose longest side is at most
 * `maxSize` px, so uploads stay small. Returns null if the user cancels.
 */
export async function pickImage(
  source: ImageSource,
  { maxSize, square = false }: { maxSize: number; square?: boolean },
): Promise<PickedImage | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    // Square crop for avatars (iOS always crops square; aspect is Android-only).
    allowsEditing: square,
    aspect: square ? [1, 1] : undefined,
    quality: 1,
  };

  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new CameraPermissionError();
    // EXIF tells us which lens took the photo (see isFrontCamera).
    result = await ImagePicker.launchCameraAsync({ ...options, exif: Platform.OS === 'ios' });
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  // iOS saves front-camera photos the way others see you, while the viewfinder shows a
  // mirror image. Mirror them back so the photo looks like what was on screen.
  if (source === 'camera' && isFrontCamera(asset.exif)) context.flip('horizontal');
  const longest = Math.max(asset.width, asset.height);
  // width/height can be 0 when the system doesn't report them: resize anyway then.
  if (!longest || longest > maxSize) {
    context.resize(asset.width >= asset.height ? { width: maxSize } : { height: maxSize });
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

/** iOS names the lens in EXIF, e.g. "iPhone 15 Pro front TrueDepth camera 2.69mm f/1.9". */
function isFrontCamera(exif: Record<string, unknown> | null | undefined): boolean {
  const lens = exif?.LensModel;
  return typeof lens === 'string' && /\bfront\b/i.test(lens);
}
