import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { CheckInCard } from '@/components/checkin-card';
import { GlassSurface } from '@/components/glass-surface';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { repo, useQuery } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

export default function FeedScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const { data, loading, error, refetch } = useQuery('feed', () => repo.listFeed());

  // The list is the screen's root view: iOS finds it there to shrink the tab bar while
  // scrolling down and bring it back when scrolling up.
  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      data={data ?? []}
      keyExtractor={(c) => c.id}
      renderItem={({ item }) => <CheckInCard checkIn={item} />}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={refetch} />}
      ListEmptyComponent={
        // Only friends' check-ins are shown, so an empty feed points to finding friends.
        loading || error ? (
          <QueryState
            loading={loading}
            error={error}
            empty={!data?.length}
            emptyText={t('feed.empty')}
            onRetry={refetch}
          />
        ) : (
          <View style={styles.empty}>
            <ThemedText themeColor="textSecondary" style={styles.emptyText}>
              {t('feed.emptyFriends')}
            </ThemedText>
            <Pressable onPress={() => router.push('/friends')} accessibilityRole="button">
              <GlassSurface interactive tintColor={theme.tint} style={styles.findButton}>
                <ThemedText type="smallBold" style={{ color: theme.onTint }}>
                  {t('friends.find')}
                </ThemedText>
              </GlassSurface>
            </Pressable>
          </View>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  empty: { alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
  emptyText: { textAlign: 'center' },
  findButton: {
    height: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: 22,
    justifyContent: 'center',
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.two + 4,
    paddingBottom: BottomTabInset + Spacing.four,
  },
});
