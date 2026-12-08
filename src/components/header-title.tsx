import { Platform, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

function LargeTitle({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      numberOfLines={1}
      style={[styles.title, { color: theme.text }]}>
      {children}
    </Text>
  );
}

/**
 * Screen options for a top-level page: a fixed header whose title looks like an iOS large
 * title (big, bold, on the left) but never collapses or moves when you scroll. Replaces
 * `headerLargeTitle`, which left an empty band at the top and swapped titles on scroll.
 */
export function largeTitleOptions(title: string) {
  const element = <LargeTitle>{title}</LargeTitle>;
  return {
    title: '',
    headerLargeTitle: false,
    headerTitleAlign: 'left' as const,
    headerLeft: () => element,
    // iOS 26 puts header items in a glass bubble; the title shouldn't have one.
    ...(Platform.OS === 'ios'
      ? {
          unstable_headerLeftItems: () => [
            { type: 'custom' as const, element, hidesSharedBackground: true },
          ],
        }
      : {}),
  };
}

const styles = StyleSheet.create({
  // iOS's large title size and weight.
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: 0.2,
    // iOS insets header items itself; elsewhere line it up with the content below.
    paddingLeft: Platform.OS === 'ios' ? 4 : 12,
  },
});
