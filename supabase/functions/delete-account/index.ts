// Supabase Edge Function: deletes the caller's account, their uploaded photos, and revokes
// their Sign in with Apple authorization first, as App Store guideline 5.1.1(v) requires.
//
// Secrets (supabase secrets set ...):
//   APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (contents of the .p8), APPLE_CLIENT_ID (app.pouchd)
//   APPLE_REVOCATION_OPTIONAL=true   only in a development project (lets Expo Go deletes through)
import { createClient } from '@supabase/supabase-js';

import { revokeAppleAuthorization, type AppleConfig } from './apple.ts';
import { handleDeleteAccount } from './handler.ts';

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const teamId = Deno.env.get('APPLE_TEAM_ID');
const keyId = Deno.env.get('APPLE_KEY_ID');
const privateKey = Deno.env.get('APPLE_PRIVATE_KEY');
const clientId = Deno.env.get('APPLE_CLIENT_ID') ?? 'app.pouchd';
const apple: AppleConfig | null =
  teamId && keyId && privateKey ? { teamId, keyId, privateKey, clientId } : null;

Deno.serve((req) =>
  handleDeleteAccount(req, {
    async getUser(jwt) {
      const { data, error } = await admin.auth.getUser(jwt);
      if (error || !data.user) return null;
      const fromMeta = data.user.app_metadata?.providers as string[] | undefined;
      const fromIdentities = data.user.identities?.map((i) => i.provider) ?? [];
      return {
        id: data.user.id,
        providers: [...new Set([...(fromMeta ?? []), ...fromIdentities])],
      };
    },
    async deleteUserFiles(id) {
      for (const bucket of ['checkin-photos', 'profile-images']) {
        // Everything a user uploads lives under "<user id>/"; list in pages and remove.
        for (;;) {
          const { data, error } = await admin.storage.from(bucket).list(id, { limit: 100 });
          if (error) throw error;
          if (!data?.length) break;
          const { error: removeError } = await admin.storage
            .from(bucket)
            .remove(data.map((f) => `${id}/${f.name}`));
          if (removeError) throw removeError;
        }
      }
    },
    async deleteUser(id) {
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
    },
    revokeApple: apple ? (code) => revokeAppleAuthorization(apple, code) : null,
    appleRevocationOptional: Deno.env.get('APPLE_REVOCATION_OPTIONAL') === 'true',
    log: (m) => console.log(m),
  }),
);
