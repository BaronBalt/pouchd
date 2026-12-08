import { Alert, Platform } from 'react-native';

/** Native destructive confirm; window.confirm in the web preview, where Alert is a no-op. */
export function confirmDestructive(title: string, body: string, confirm: string, cancel: string) {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(body ? `${title}\n\n${body}` : title));
  }
  return new Promise<boolean>((resolve) =>
    Alert.alert(title, body || undefined, [
      { text: cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: confirm, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export function notify(message: string) {
  if (Platform.OS === 'web') window.alert(message);
  else Alert.alert(message);
}
