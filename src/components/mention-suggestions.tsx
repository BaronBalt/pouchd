import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { repo, useQuery, type Profile } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { normalizeSearch } from '@/lib/search-text';

import { Avatar } from './avatar';
import { ThemedText } from './themed-text';

const MAX = 5;

const matches = (p: Profile, q: string) =>
  !q ||
  p.username.startsWith(q) ||
  normalizeSearch(p.displayName)
    .split(' ')
    .some((word) => word.startsWith(normalizeSearch(q)));

/**
 * People to @mention while typing "@que…": your friends first, then anyone else whose name
 * matches. Renders nothing when there's nobody to suggest.
 */
export function MentionSuggestions({
  query,
  onPick,
}: {
  query: string;
  onPick: (user: Profile) => void;
}) {
  const theme = useTheme();
  const friends = useQuery('friends', () => repo.listFriends());
  // Others only once there's something to search for; searching on "" returns nobody.
  const others = useQuery(`mention-search:${query}`, () =>
    query.length >= 2 ? repo.searchUsers(query) : Promise.resolve([]),
  );

  const seen = new Set<string>();
  const people = [...(friends.data ?? []).filter((p) => matches(p, query)), ...(others.data ?? [])]
    .filter((p) => !seen.has(p.id) && !!seen.add(p.id))
    .slice(0, MAX);
  if (!people.length) return null;

  return (
    <View
      style={[styles.list, { backgroundColor: theme.backgroundElement }]}
      accessibilityRole="list">
      {people.map((p, i) => (
        <Pressable
          key={p.id}
          onPress={() => onPick(p)}
          accessibilityRole="button"
          accessibilityLabel={`${p.displayName}, @${p.username}`}
          style={({ pressed }) => [
            styles.row,
            i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator },
            pressed && { backgroundColor: theme.backgroundSelected },
          ]}>
          <Avatar url={p.avatarUrl} name={p.displayName} size={28} />
          <ThemedText type="smallBold" numberOfLines={1} style={styles.name}>
            {p.displayName}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            @{p.username}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: 14, borderCurve: 'continuous', overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: Spacing.two,
  },
  name: { flexShrink: 1 },
});
