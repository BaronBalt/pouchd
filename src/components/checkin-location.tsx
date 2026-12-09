import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** "📍 Södermalm, Stockholm" under a check-in. */
export function CheckInLocation({ location, size = 13 }: { location: string; size?: number }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <SymbolView
        name={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }}
        size={size}
        tintColor={theme.textSecondary}
      />
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.text}>
        {location}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one + 2 },
  text: { flexShrink: 1 },
});
