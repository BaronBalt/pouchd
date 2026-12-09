import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme as useSystemColorScheme } from 'react-native';

/** The user's choice in Profile: follow the phone, or always light or dark. */
export type AppearancePref = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'pouchd.appearance';
let pref: AppearancePref = 'system';
const listeners = new Set<() => void>();

function apply() {
  // Native: overriding the app's scheme also restyles headers, tab bar, sheets and alerts.
  // The web has no override, so useColorScheme below handles it.
  if (Platform.OS !== 'web') Appearance.setColorScheme(pref === 'system' ? 'unspecified' : pref);
  listeners.forEach((l) => l());
}

AsyncStorage.getItem(STORAGE_KEY).then((v) => {
  if (v === 'light' || v === 'dark') {
    pref = v;
    apply();
  }
});

export function setAppearancePref(next: AppearancePref) {
  pref = next;
  AsyncStorage.setItem(STORAGE_KEY, next);
  apply();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useAppearancePref() {
  return useSyncExternalStore(subscribe, () => pref);
}

/** 'light' or 'dark', after the user's choice in Profile. */
export function useColorScheme(): 'light' | 'dark' {
  const system = useSystemColorScheme();
  const chosen = useAppearancePref();
  if (chosen !== 'system') return chosen;
  return system === 'dark' ? 'dark' : 'light';
}
