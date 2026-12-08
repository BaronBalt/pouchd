import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import type { Flavor, PouchType } from '@/data';
import { useTheme } from '@/hooks/use-theme';

const ICONS = {
  snus: { ios: 'leaf.fill', android: 'eco', web: 'eco' },
  nicotine: { ios: 'circle.hexagongrid.fill', android: 'hexagon', web: 'hexagon' },
  nicotine_free: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' },
  caffeine: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
} as const;

/** Our own tin colours per flavour (not any brand's design). */
const FLAVOR_COLORS: Record<Flavor, { bg: string; fg: string }> = {
  mint: { bg: '#1E9E8F', fg: '#FFFFFF' },
  fruit: { bg: '#EE8A2A', fg: '#FFFFFF' },
  berry: { bg: '#B8235A', fg: '#FFFFFF' },
  citrus: { bg: '#F2C230', fg: '#3A2C00' },
  tobacco: { bg: '#7A5434', fg: '#FFF6EA' },
  coffee: { bg: '#4A3128', fg: '#F6E7D8' },
  licorice: { bg: '#232326', fg: '#FFFFFF' },
  spicy: { bg: '#D2451E', fg: '#FFFFFF' },
  other: { bg: '#5865C2', fg: '#FFFFFF' },
};

/**
 * The product's round "tin". In order: its photo; the brand's logo on white; our own tile
 * with the brand name in the flavour's colour; or, without a brand, an icon for the type.
 */
export function PouchBadge({
  type,
  size = 48,
  imageUrl,
  logoUrl,
  brand,
  flavor,
}: {
  type: PouchType;
  size?: number;
  imageUrl?: string | null;
  logoUrl?: string | null;
  brand?: string;
  flavor?: Flavor;
}) {
  const theme = useTheme();
  const circle = { width: size, height: size, borderRadius: size / 2 };

  if (imageUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        // Packshots are usually on white; cover fills the circle like the can itself.
        style={[circle, { backgroundColor: '#fff' }]}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    );
  }

  const colors = FLAVOR_COLORS[flavor ?? 'other'];

  if (logoUrl) {
    return (
      <View
        style={[
          styles.center,
          circle,
          { backgroundColor: '#fff', borderColor: colors.bg },
          styles.ring(size),
        ]}>
        <Image
          source={{ uri: logoUrl }}
          // A box whose corners stay inside the ring, so no logo is ever cut off.
          style={{ width: size * 0.74, height: size * 0.5 }}
          contentFit="contain"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  }

  if (brand) {
    // Long names go on two lines. The estimate below (heavy capitals are up to ~0.8 em wide
    // in SF Pro, wider than on web) sets the size; on iOS and Android the text then also
    // shrinks itself to its measured width, so no letter is ever cut off.
    const words = brand.trim().split(/\s+/);
    const lines =
      brand.length > 7 && words.length > 1 ? [words[0], words.slice(1).join(' ')] : [brand];
    const longest = Math.max(...lines.map((l) => l.length), 3);
    const textWidth = size * (lines.length > 1 ? 0.68 : 0.76);
    const fontSize = Math.max(5, Math.min(size * 0.24, textWidth / (longest * 0.8)));
    return (
      <View
        style={[styles.center, circle, { backgroundColor: colors.bg }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <View style={[styles.center, { width: textWidth }]}>
          {lines.map((line) => (
            <Text
              key={line}
              allowFontScaling={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}
              style={[
                styles.brand,
                { width: textWidth, color: colors.fg, fontSize, lineHeight: fontSize * 1.15 },
              ]}>
              {line.toUpperCase()}
            </Text>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.center, circle, { backgroundColor: theme.backgroundElement }]}>
      <SymbolView name={ICONS[type]} size={size * 0.45} tintColor={theme.tint} />
    </View>
  );
}

const styles = {
  ...StyleSheet.create({
    center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    brand: { fontWeight: '800', textAlign: 'center' },
  }),
  ring: (size: number) => ({ borderWidth: Math.max(2, size / 24) }),
};
