import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TermsContent } from '@/components/terms-content';
import { ThemedView } from '@/components/themed-view';

/** The privacy policy, from the profile. Onboarding links to the same text in an overlay. */
export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ThemedView style={styles.flex}>
      <TermsContent doc="privacy" bottomInset={insets.bottom} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
