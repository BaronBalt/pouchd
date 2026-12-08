import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** Round profile picture, or the first letter of the name when there is none. */
export function Avatar({
  url,
  name,
  size = 40,
  borderColor,
}: {
  url: string | null;
  name: string;
  size?: number;
  /** Ring around the avatar, e.g. when it overlaps a banner. */
  borderColor?: string;
}) {
  const theme = useTheme();
  const ring = borderColor ? { borderWidth: Math.max(2, size / 24), borderColor } : null;
  const shape = { width: size, height: size, borderRadius: size / 2 };

  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={[shape, ring, { backgroundColor: theme.backgroundElement }]}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[styles.fallback, shape, ring, { backgroundColor: theme.tint }]}>
      <Text style={{ color: theme.onTint, fontSize: size * 0.42, fontWeight: '700' }}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
});
