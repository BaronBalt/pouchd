import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';

import { ThemedText } from './themed-text';

/** Loading spinner, error with retry, or empty message for a list. */
export function QueryState({
  loading,
  error,
  empty,
  emptyText,
  onRetry,
}: {
  loading: boolean;
  error?: Error;
  empty: boolean;
  emptyText: string;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  if (loading && empty) {
    return (
      <View style={styles.box}>
        <ActivityIndicator />
      </View>
    );
  }
  if (error && empty) {
    return (
      <View style={styles.box}>
        <ThemedText themeColor="textSecondary">{t('error')}</ThemedText>
        <Pressable onPress={onRetry}>
          <ThemedText type="linkPrimary">{t('retry')}</ThemedText>
        </Pressable>
      </View>
    );
  }
  if (empty) {
    return (
      <View style={styles.box}>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {emptyText}
        </ThemedText>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  box: { padding: Spacing.five, alignItems: 'center', gap: Spacing.two },
  center: { textAlign: 'center' },
});
