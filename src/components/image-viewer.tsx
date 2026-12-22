import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';

import { GlassSurface } from './glass-surface';

/** A picture on its own, full screen on black. Tap anywhere to close. */
export function ImageViewer({ url, onClose }: { url: string | null; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={!!url}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('images.close')}
        style={styles.backdrop}>
        {url && (
          <Image source={{ uri: url }} style={styles.image} contentFit="contain" transition={150} />
        )}
      </Pressable>
      <View style={[styles.close, { top: insets.top + Spacing.two }]} pointerEvents="box-none">
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('images.close')}>
          <GlassSurface interactive style={styles.closeGlass}>
            <SymbolView
              name={{ ios: 'xmark', android: 'close', web: 'close' }}
              size={18}
              weight="semibold"
              tintColor="#fff"
            />
          </GlassSurface>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  close: { position: 'absolute', right: Spacing.three },
  closeGlass: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
