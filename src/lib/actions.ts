import { ActionSheetIOS, Alert, Platform } from 'react-native';

export type Action = { label: string; destructive?: boolean; onPress: () => void };

/**
 * A short menu of actions: an action sheet on iOS, an alert on Android (which fits up to
 * two actions plus cancel), and a confirm per action in the web preview.
 */
export function showActions(actions: Action[], cancel: string, title?: string) {
  if (!actions.length) return;
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...actions.map((a) => a.label), cancel],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: actions.flatMap((a, i) => (a.destructive ? [i] : [])),
      },
      (i) => actions[i]?.onPress(),
    );
    return;
  }
  if (Platform.OS === 'web') {
    const chosen = actions.find((a) => window.confirm(`${a.label}?`));
    chosen?.onPress();
    return;
  }
  Alert.alert(title ?? '', undefined, [
    ...actions.slice(0, 2).map((a) => ({
      text: a.label,
      style: a.destructive ? ('destructive' as const) : ('default' as const),
      onPress: a.onPress,
    })),
    { text: cancel, style: 'cancel' as const },
  ]);
}
