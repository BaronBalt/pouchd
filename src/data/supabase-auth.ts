import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import {
  AppleReauthRequiredError,
  AuthCanceledError,
  InvalidEmailCodeError,
  type AuthBackend,
} from './types';

WebBrowser.maybeCompleteAuthSession();

/** Reads key=value pairs from both the query and the #fragment of a redirect URL. */
function paramsFromUrl(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = url.split(/[?#]/).slice(1);
  for (const part of parts) {
    for (const pair of part.split('&')) {
      const [k, v = ''] = pair.split('=');
      if (k) out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    }
  }
  return out;
}

export function createSupabaseAuth(supabase: SupabaseClient): AuthBackend {
  /** Native sheet on iOS. The identity token is exchanged for a Supabase session. */
  async function signInWithApple() {
    // Apple gets the SHA-256 of the nonce, Supabase gets the raw value to verify it.
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      rawNonce,
    );

    let credential: AppleAuthentication.AppleAuthenticationCredential;
    try {
      credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') throw new AuthCanceledError();
      throw e;
    }
    if (!credential.identityToken) throw new Error('Apple returned no identity token');

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce: rawNonce,
    });
    if (error) throw error;

    // Apple only shares the name on the very first sign-in: keep it (privately) so
    // onboarding can fill it in. Others only ever see "First L.".
    const first = credential.fullName?.givenName?.trim();
    const last = credential.fullName?.familyName?.trim();
    if (first) {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        await supabase
          .from('profile_names')
          .upsert({ id: data.user.id, first_name: first, last_name: last ?? '' });
      }
    }
  }

  /** Supabase-hosted Google OAuth in a system browser sheet (works on iOS and Android). */
  async function signInWithGoogle() {
    const redirectTo = Linking.createURL('auth/callback');
    // Must match a Redirect URL in Supabase, or the browser ends up on the Site URL instead.
    if (__DEV__) console.log('[auth] Google redirect:', redirectTo);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) throw error;

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') throw new AuthCanceledError();

    const params = paramsFromUrl(result.url);
    if (params.error) throw new Error(params.error_description || params.error);
    if (params.code) {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
      if (exchangeError) throw exchangeError;
    } else if (params.access_token && params.refresh_token) {
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token,
      });
      if (sessionError) throw sessionError;
    } else {
      throw new Error('Google sign-in returned no session');
    }
  }

  return {
    async getUserId() {
      const { data } = await supabase.auth.getSession();
      return data.session?.user.id ?? null;
    },
    subscribe(cb) {
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        cb(session?.user.id ?? null);
      });
      return () => data.subscription.unsubscribe();
    },
    async signIn(provider) {
      if (provider === 'apple') await signInWithApple();
      else await signInWithGoogle();
    },
    async sendEmailCode(email) {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true },
      });
      if (error) throw error;
    },
    async verifyEmailCode(email, code) {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'email',
      });
      if (error) {
        // otp_expired also covers wrong codes.
        if (error.code === 'otp_expired' || error.status === 403) throw new InvalidEmailCodeError();
        throw error;
      }
    },
    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    async deleteAccount() {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      const providers = [
        ...((user?.app_metadata?.providers as string[] | undefined) ?? []),
        ...(user?.identities?.map((i) => i.provider) ?? []),
      ];

      // Apple must have the user's authorization revoked on deletion. A fresh
      // authorization code (one Face ID prompt) lets the server do that without
      // ever storing Apple tokens.
      let appleAuthorizationCode: string | undefined;
      if (providers.includes('apple') && Platform.OS === 'ios') {
        try {
          const credential = await AppleAuthentication.signInAsync({});
          appleAuthorizationCode = credential.authorizationCode ?? undefined;
        } catch (e) {
          if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') {
            throw new AuthCanceledError();
          }
          throw e;
        }
      }

      const { error } = await supabase.functions.invoke('delete-account', {
        body: { appleAuthorizationCode },
      });
      if (error) {
        if (error instanceof FunctionsHttpError) {
          const body = await error.context.json().catch(() => null);
          if (body?.error === 'apple_reauth_required') throw new AppleReauthRequiredError();
        }
        throw error;
      }
      // The auth user is gone server-side; drop the local session too.
      await supabase.auth.signOut({ scope: 'local' });
    },
  };
}
