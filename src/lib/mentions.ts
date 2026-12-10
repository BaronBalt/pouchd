/**
 * @username mentions in comments and check-in notes. The rule matches the database's
 * (mentioned_user_ids): a username of 3–24 letters, digits or _, after the start of the text
 * or a character that isn't one of those (so an email address is no mention).
 */
const MENTION = /(^|[^A-Za-z0-9_])@([A-Za-z0-9_]{3,24})(?![A-Za-z0-9_])/g;

export type TextPart = { text: string; mention?: string };

/** Splits text into plain parts and mentions (with the lowercase username). */
export function splitMentions(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(MENTION)) {
    const start = m.index + m[1].length;
    if (start > last) parts.push({ text: text.slice(last, start) });
    const end = start + 1 + m[2].length;
    parts.push({ text: text.slice(start, end), mention: m[2].toLowerCase() });
    last = end;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/**
 * The mention being typed at the cursor: "@el|" gives { start: index of @, query: 'el' }.
 * Null when the cursor isn't in a mention.
 */
export function mentionAtCursor(text: string, cursor: number) {
  const before = text.slice(0, cursor);
  const m = /(^|[^A-Za-z0-9_])@([A-Za-z0-9_]{0,24})$/.exec(before);
  if (!m) return null;
  return { start: m.index + m[1].length, query: m[2].toLowerCase() };
}

/** Replaces the mention being typed (from `start` to the cursor) with "@username ". */
export function insertMention(text: string, start: number, cursor: number, username: string) {
  const insert = `@${username} `;
  const rest = text.slice(cursor).replace(/^[A-Za-z0-9_]*\s?/, '');
  return { text: text.slice(0, start) + insert + rest, cursor: start + insert.length };
}
