import { repo } from '@/data';
import { useOpenProfile } from '@/hooks/use-open-profile';
import { useTheme } from '@/hooks/use-theme';
import { splitMentions } from '@/lib/mentions';

import { ThemedText, type ThemedTextProps } from './themed-text';

/** Text where each @username is highlighted and opens that person's profile. */
export function MentionText({ children, ...props }: ThemedTextProps & { children: string }) {
  const theme = useTheme();
  const openProfile = useOpenProfile();

  async function open(username: string) {
    const user = await repo.getProfileByUsername(username).catch(() => null);
    if (user) openProfile(user.id);
  }

  const parts = splitMentions(children);
  if (!parts.some((p) => p.mention)) return <ThemedText {...props}>{children}</ThemedText>;
  return (
    <ThemedText {...props}>
      {parts.map((p, i) =>
        p.mention ? (
          <ThemedText
            key={i}
            type={props.type}
            onPress={() => open(p.mention!)}
            accessibilityRole="link"
            style={{ color: theme.tint, fontWeight: 700 }}>
            {p.text}
          </ThemedText>
        ) : (
          p.text
        ),
      )}
    </ThemedText>
  );
}
