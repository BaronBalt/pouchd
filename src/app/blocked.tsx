import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/glass-surface';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UserRow } from '@/components/user-row';
import { Spacing } from '@/constants/theme';
import { repo, useQuery } from '@/data';
import { useI18n } from '@/i18n';
import { unblock } from '@/lib/moderation';

/** People you have blocked, with a way to unblock them. */
export default function BlockedScreen() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const blocked = useQuery('blocked', () => repo.listBlocked());

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingTop: Spacing.two,
          paddingBottom: insets.bottom + Spacing.four,
        }}>
        {(blocked.data ?? []).map((u) => (
          <UserRow
            key={u.id}
            user={u}
            accessory={
              <Pressable onPress={() => unblock(t, u.id)} accessibilityRole="button">
                <GlassSurface interactive style={styles.button}>
                  <ThemedText type="smallBold">{t('block.unblock')}</ThemedText>
                </GlassSurface>
              </Pressable>
            }
          />
        ))}
        <QueryState
          loading={blocked.loading}
          error={blocked.error}
          empty={!blocked.data?.length}
          emptyText={t('block.none')}
          onRetry={blocked.refetch}
        />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  button: {
    height: 34,
    paddingHorizontal: Spacing.three - 2,
    borderRadius: 17,
    justifyContent: 'center',
  },
});
