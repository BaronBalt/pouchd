// Supabase Edge Function: keeps profiles.premium_until in step with Pouchd Plus purchases.
// Deploy with --no-verify-jwt: RevenueCat's webhook has no Supabase token, so the handler
// checks either the webhook secret or the user's token itself.
//
// Secrets (supabase secrets set ...):
//   REVENUECAT_SECRET_KEY    RevenueCat secret API key (sk_…), for GET /v1/subscribers
//   REVENUECAT_WEBHOOK_AUTH  the exact Authorization header value set on the webhook
import { createClient } from '@supabase/supabase-js';

import { handleSync, type Subscriber } from './handler.ts';

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const secretKey = Deno.env.get('REVENUECAT_SECRET_KEY');

Deno.serve((req) =>
  handleSync(req, {
    webhookAuth: Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? null,
    async getUserId(jwt) {
      const { data, error } = await admin.auth.getUser(jwt);
      return error || !data.user ? null : data.user.id;
    },
    async getSubscriber(appUserId) {
      if (!secretKey) throw new Error('REVENUECAT_SECRET_KEY is not set');
      const res = await fetch(
        `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`,
        { headers: { authorization: `Bearer ${secretKey}` } },
      );
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`RevenueCat ${res.status}`);
      return ((await res.json()) as { subscriber?: Subscriber }).subscriber ?? null;
    },
    async setPremiumUntil(userId, until) {
      const { error } = await admin
        .from('profiles')
        .update({ premium_until: until })
        .eq('id', userId);
      if (error) throw error;
    },
    log: (m) => console.log(m),
  }),
);
