import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Props = {
  value: number | null;
  size?: number;
  /** When set, the stars become an input with half-star steps. */
  onChange?: (value: number) => void;
};

export function RatingStars({ value, size = 16, onChange }: Props) {
  const theme = useTheme();
  const v = value ?? 0;

  return (
    <View
      style={styles.row}
      accessibilityRole={onChange ? 'adjustable' : 'image'}
      accessibilityValue={{ min: 0, max: 5, now: v }}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = v >= i ? 'full' : v >= i - 0.5 ? 'half' : 'empty';
        const icon = (
          <SymbolView
            name={
              fill === 'full'
                ? { ios: 'star.fill', android: 'star', web: 'star' }
                : fill === 'half'
                  ? { ios: 'star.leadinghalf.filled', android: 'star_half', web: 'star_half' }
                  : { ios: 'star', android: 'star_outline', web: 'star_outline' }
            }
            size={size}
            tintColor={fill === 'empty' ? theme.textSecondary : theme.star}
          />
        );
        if (!onChange) return <View key={i}>{icon}</View>;
        return (
          <View key={i} style={{ width: size, height: size }}>
            {icon}
            {/* Two hit areas per star: left half = x.5, right half = x */}
            <View style={StyleSheet.absoluteFill}>
              <View style={styles.halves}>
                <Pressable style={styles.half} hitSlop={4} onPress={() => onChange(i - 0.5)} />
                <Pressable style={styles.half} hitSlop={4} onPress={() => onChange(i)} />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2, alignItems: 'center' },
  halves: { flex: 1, flexDirection: 'row' },
  half: { flex: 1 },
});
