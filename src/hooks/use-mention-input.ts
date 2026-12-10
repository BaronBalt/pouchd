import { useCallback, useState } from 'react';
import type { TextInputSelectionChangeEvent } from 'react-native';

import { insertMention, mentionAtCursor } from '@/lib/mentions';

type Selection = { start: number; end: number };

/**
 * State for a text field where you can @mention people: the text, the cursor, the mention
 * being typed (to show suggestions for) and `pick` to complete it. Spread `inputProps` on the
 * TextInput.
 */
export function useMentionInput(initial = '') {
  const [text, setTextState] = useState(initial);
  const [cursor, setCursor] = useState<Selection>({ start: initial.length, end: initial.length });
  // Only set right after we move the cursor ourselves; the field owns it otherwise.
  const [forced, setForced] = useState<Selection | undefined>();

  const active = cursor.start === cursor.end ? mentionAtCursor(text, cursor.start) : null;

  /** Replaces the text and puts the cursor at its end. */
  const setText = useCallback((next: string) => {
    setTextState(next);
    const end = { start: next.length, end: next.length };
    setCursor(end);
    setForced(end);
  }, []);

  function pick(username: string) {
    if (!active) return;
    const next = insertMention(text, active.start, cursor.start, username);
    const at = { start: next.cursor, end: next.cursor };
    setTextState(next.text);
    setCursor(at);
    setForced(at);
  }

  const inputProps = {
    value: text,
    onChangeText: (next: string) => {
      setTextState(next);
      setForced(undefined);
    },
    onSelectionChange: (e: TextInputSelectionChangeEvent) => {
      setCursor(e.nativeEvent.selection);
      setForced(undefined);
    },
    selection: forced,
  };

  return { text, setText, inputProps, mentionQuery: active?.query ?? null, pick };
}
