import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Props = {
  value: number | null;
  size?: number;
  /**
   * When set, the stars become an input. Tapping a star gives that many stars; tapping
   * the same star again takes off half a star, then a whole: 5 → 4.5 → 4.
   */
  onChange?: (value: number) => void;
};

export function RatingStars({ value, size = 16, onChange }: Props) {
  const theme = useTheme();
  const v = value ?? 0;

  return (
    <View
      style={styles.row}
      accessibilityRole={onChange ? 'adjustable' : 'image'}
      accessibilityValue={{ min: 0, max: 5, now: v }}
      accessibilityActions={onChange ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={(e) => {
        if (!onChange) return;
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(5, v + 0.5));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(0.5, v - 0.5));
      }}>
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
            <Pressable
              style={StyleSheet.absoluteFill}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={`${i}`}
              onPress={() => onChange(nextRating(v, i))}
            />
          </View>
        );
      })}
    </View>
  );
}

/** Star i pressed while the rating is v: i, then i - 0.5, then i - 1 (never below half a star). */
export function nextRating(v: number, i: number) {
  if (v === i) return i - 0.5;
  if (v === i - 0.5 && i > 1) return i - 1;
  return i;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2, alignItems: 'center' },
});
