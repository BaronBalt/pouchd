import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { useI18n } from '@/i18n';

import { ImageViewer } from './image-viewer';

/**
 * A picture you can tap to see full screen. The viewer lives with the picture (not at the
 * root) so it also opens from inside sheets and modals.
 */
export function ViewableImage({
  url,
  style,
  pressableStyle,
  accessibilityLabel,
  ...props
}: Omit<ImageProps, 'source'> & {
  url: string;
  /** Style of the tappable wrapper, e.g. for margins; the picture keeps `style`. */
  pressableStyle?: StyleProp<ViewStyle>;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={accessibilityLabel ?? t('images.view')}
        style={pressableStyle}>
        <Image source={{ uri: url }} style={style} {...props} />
      </Pressable>
      <ImageViewer url={open ? url : null} onClose={() => setOpen(false)} />
    </>
  );
}
