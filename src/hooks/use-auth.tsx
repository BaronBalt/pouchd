import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  auth,
  invalidateQueries,
  repo,
  type AuthProvider as SignInProvider,
  type Profile,
} from '@/data';
import { forgetPurchaser, identifyPurchaser } from '@/lib/purchases';
import { forgetPushToken } from '@/lib/push';

export type AuthStatus = 'loading' | 'signedOut' | 'needsUsername' | 'signedIn';

type Value = {
  status: AuthStatus;
  profile: Profile | null;
  signIn: (provider: SignInProvider) => Promise<void>;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  /** Re-read the profile, e.g. after the username has been saved. */
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<Value | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // undefined = not known yet, null = signed out
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileFor, setProfileFor] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    auth.getUserId().then(setUserId, () => setUserId(null));
    return auth.subscribe((id) => {
      setUserId(id);
      invalidateQueries();
    });
  }, []);

  useEffect(() => {
    if (userId === undefined) return;
    let cancelled = false;
    (userId ? repo.getMe() : Promise.resolve(null))
      .catch(() => null)
      .then((p) => {
        if (cancelled) return;
        setProfile(p);
        setProfileFor(userId);
        if (p) identifyPurchaser(p.id).catch(() => {});
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const refreshProfile = useCallback(async () => {
    const p = await repo.getMe();
    setProfile(p);
    invalidateQueries();
  }, []);

  // Until the new user's profile arrives we keep showing the previous state,
  // so signing in or out never flashes an empty screen.
  const status: AuthStatus =
    profileFor === undefined
      ? 'loading'
      : !profileFor || !profile
        ? 'signedOut'
        : profile.onboarded
          ? 'signedIn'
          : 'needsUsername';

  const value = useMemo<Value>(
    () => ({
      status,
      profile,
      signIn: (provider) => auth.signIn(provider),
      sendEmailCode: (email) => auth.sendEmailCode(email),
      verifyEmailCode: (email, code) => auth.verifyEmailCode(email, code),
      signOut: async () => {
        await forgetPushToken();
        await forgetPurchaser();
        await auth.signOut();
      },
      deleteAccount: () => auth.deleteAccount(),
      refreshProfile,
    }),
    [status, profile, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
