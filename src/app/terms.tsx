import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TermsContent } from '@/components/terms-content';
import { ThemedView } from '@/components/themed-view';

/** The terms of use, from the profile. Onboarding shows the same text in an overlay. */
export default function TermsScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ThemedView style={styles.flex}>
      <TermsContent bottomInset={insets.bottom} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
