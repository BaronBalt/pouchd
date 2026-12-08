import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { createMockBackend } from './mock-repository';
import { withPlatformCatalog } from './platform-catalog';
import { createSupabaseAuth } from './supabase-auth';
import { createSupabaseClient } from './supabase-client';
import { createSupabaseRepository } from './supabase-repository';
import type { AuthBackend, Repository } from './types';

export * from './types';
export { VISIBLE_POUCH_TYPES } from './platform-catalog';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** Uses Supabase when configured in .env, otherwise an in-memory demo catalog. */
export const isDemoMode = !url || !anonKey;

export type SignInMethod = 'apple' | 'google' | 'email';
const ALL_METHODS: SignInMethod[] = ['apple', 'google', 'email'];

/**
 * Which sign-in buttons to show, from EXPO_PUBLIC_SIGN_IN_METHODS (e.g. "apple" or
 * "apple,email"). Unset means all of them; demo mode always shows all.
 */
export const signInMethods: readonly SignInMethod[] = (() => {
  const raw = process.env.EXPO_PUBLIC_SIGN_IN_METHODS;
  if (isDemoMode || !raw) return ALL_METHODS;
  return ALL_METHODS.filter((m) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .includes(m),
  );
})();

function createBackend(): { repo: Repository; auth: AuthBackend } {
  if (!url || !anonKey) return createMockBackend();
  const supabase = createSupabaseClient(url, anonKey);
  return { repo: createSupabaseRepository(supabase), auth: createSupabaseAuth(supabase) };
}

const backend = createBackend();
// On iOS, snus is filtered out here for every screen (see platform-catalog.ts).
export const repo = withPlatformCatalog(backend.repo);
export const auth = backend.auth;

// A global version counter: any write bumps it so every open query refetches.
let version = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export function invalidateQueries() {
  version++;
  listeners.forEach((l) => l());
}

export function useQuery<T>(key: string, fetcher: () => Promise<T>) {
  const v = useSyncExternalStore(subscribe, () => version);
  const [nonce, setNonce] = useState(0);
  const reqKey = `${key}#${v}#${nonce}`;
  // Previous data stays visible while a new request is in flight.
  const [state, setState] = useState<{ reqKey?: string; data?: T; error?: Error }>({});

  useEffect(() => {
    let cancelled = false;
    fetcher().then(
      (data) => !cancelled && setState({ reqKey, data }),
      (error: Error) => !cancelled && setState((s) => ({ ...s, reqKey, error })),
    );
    return () => {
      cancelled = true;
    };
    // fetcher is recreated every render; reqKey identifies the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reqKey]);

  const refetch = useCallback(() => setNonce((n) => n + 1), []);
  return { data: state.data, error: state.error, loading: state.reqKey !== reqKey, refetch };
}
