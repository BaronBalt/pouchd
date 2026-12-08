import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { I18n, type TranslateOptions } from 'i18n-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';

import en from './en';
import { iosOverrides } from './ios';
import sv from './sv';

export type Language = 'en' | 'sv';
export type LanguagePref = Language | 'system';

const STORAGE_KEY = 'pouchd.language';

/** Deep merge; arrays merge by index so one item can be overridden. */
function merge<T>(base: T, over: unknown): T {
  if (over === undefined) return base;
  if (Array.isArray(base) && Array.isArray(over)) {
    return base.map((item, i) => merge(item, over[i])) as T;
  }
  if (base && typeof base === 'object' && over && typeof over === 'object') {
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [k, v] of Object.entries(over)) out[k] = merge(out[k], v);
    return out as T;
  }
  return over as T;
}

// The iOS app leaves out snus, so its texts don't mention it (see ./ios.ts).
const i18n = new I18n(
  Platform.OS === 'ios'
    ? { en: merge(en, iosOverrides.en), sv: merge(sv, iosOverrides.sv) }
    : { en, sv },
);
i18n.defaultLocale = 'en';
i18n.enableFallback = true;

const systemLanguage = (): Language => (getLocales()[0]?.languageCode === 'sv' ? 'sv' : 'en');

export type I18nT = (scope: string, options?: TranslateOptions) => string;

type I18nContextValue = {
  t: I18nT;
  language: Language;
  pref: LanguagePref;
  setPref: (pref: LanguagePref) => void;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPrefState] = useState<LanguagePref>('system');
  const [system, setSystem] = useState<Language>(systemLanguage);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((v) => {
      if (v === 'en' || v === 'sv' || v === 'system') setPrefState(v);
    });
    // Android keeps the app alive when the device language changes.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setSystem(systemLanguage());
    });
    return () => sub.remove();
  }, []);

  const setPref = useCallback((next: LanguagePref) => {
    setPrefState(next);
    AsyncStorage.setItem(STORAGE_KEY, next);
  }, []);

  const language = pref === 'system' ? system : pref;

  const value = useMemo<I18nContextValue>(
    () => ({
      t: (scope, options) => i18n.t(scope, { locale: language, ...options }),
      language,
      pref,
      setPref,
    }),
    [language, pref, setPref],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

/** 5.5 → "5,5" in Swedish. Plain string work, not Intl.NumberFormat (patchy in Hermes). */
export function formatNumber(n: number, language: Language) {
  const s = String(n);
  return language === 'sv' ? s.replace('.', ',') : s;
}

/**
 * "5 min ago" / "för 5 min sedan" from our own translations.
 * Not Intl.RelativeTimeFormat: Hermes (the engine on iOS/Android) doesn't implement it.
 */
export function formatRelative(iso: string, t: I18nContextValue['t']) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return t('time.justNow');
  if (minutes < 60) return t('time.minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('time.hours', { count: hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return t('time.yesterday');
  return t('time.days', { count: days });
}
