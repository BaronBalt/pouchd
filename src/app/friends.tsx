import { Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/glass-surface';
import { QueryState } from '@/components/query-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UserRow } from '@/components/user-row';
import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery, type Profile } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

/** Friend requests, your friends, and a search for people to add. */
export default function FriendsScreen() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;

  const friends = useQuery('friends', () => repo.listFriends());
  const requests = useQuery('friend-requests', () => repo.listFriendRequests());
  const results = useQuery(`user-search:${query}`, () => repo.searchUsers(query));

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: t('friends.searchPlaceholder'),
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            autoCapitalize: 'none',
            hideWhenScrolling: false,
          },
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.four }}>
        {searching ? (
          <Section>
            {(results.data ?? []).map((u) => (
              <UserRow key={u.id} user={u} />
            ))}
            {results.loading && !results.data ? (
              <ActivityIndicator style={styles.spinner} />
            ) : (
              !results.data?.length && <Empty text={t('friends.noResults')} />
            )}
          </Section>
        ) : (
          <>
            {!!requests.data?.length && (
              <Section title={t('friends.requests')}>
                {requests.data.map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    subtitle={t('friends.wantsToBeFriends')}
                    accessory={<RequestActions user={u} />}
                  />
                ))}
              </Section>
            )}
            <Section title={t('friends.yourFriends')}>
              {(friends.data ?? []).map((u) => (
                <UserRow key={u.id} user={u} />
              ))}
              <QueryState
                loading={friends.loading}
                error={friends.error}
                empty={!friends.data?.length}
                emptyText={t('friends.none')}
                onRetry={friends.refetch}
              />
            </Section>
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

function RequestActions({ user }: { user: Profile }) {
  const { t } = useI18n();
  const theme = useTheme();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
      invalidateQueries();
    } catch {
      notify(t('friends.error'));
      setBusy(false);
    }
  }

  return (
    <View style={[styles.actions, busy && { opacity: 0.5 }]}>
      <Pressable
        disabled={busy}
        onPress={() => run(() => repo.acceptFriendRequest(user.id))}
        accessibilityRole="button">
        <GlassSurface interactive tintColor={theme.tint} style={styles.action}>
          <ThemedText type="smallBold" style={{ color: theme.onTint }}>
            {t('friends.accept')}
          </ThemedText>
        </GlassSurface>
      </Pressable>
      <Pressable
        disabled={busy}
        onPress={() => run(() => repo.removeFriend(user.id))}
        accessibilityRole="button">
        <GlassSurface interactive style={styles.action}>
          <ThemedText type="smallBold">{t('friends.decline')}</ThemedText>
        </GlassSurface>
      </Pressable>
    </View>
  );
}

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      {title && (
        <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
          {title}
        </ThemedText>
      )}
      {children}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
      {text}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { paddingTop: Spacing.three },
  sectionTitle: { paddingHorizontal: Spacing.three, paddingBottom: Spacing.one },
  spinner: { padding: Spacing.four },
  empty: { padding: Spacing.three },
  actions: { flexDirection: 'row', gap: Spacing.two },
  action: {
    height: 34,
    paddingHorizontal: Spacing.three - 2,
    borderRadius: 17,
    justifyContent: 'center',
  },
});
