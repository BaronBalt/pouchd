// Request handling for revenuecat-sync, kept free of Deno/Supabase APIs so it can be tested.
//
// Two callers:
//  - The app, with the user's access token, right after a purchase or restore: syncs them.
//  - RevenueCat's webhook, with our shared secret, on every purchase, renewal, expiry or
//    refund: syncs the user in the event.
// Either way the store is asked directly (RevenueCat's REST API), so a forged or stale
// event can never grant Plus on its own.

export const ENTITLEMENT = 'pouchd_plus';

/** Lifetime purchases have no expiry; this stands in for "never". */
export const NEVER = '9999-12-31T00:00:00Z';

export type Deps = {
  /** The caller's user id from their access token, or null if it is invalid. */
  getUserId(jwt: string): Promise<string | null>;
  /** The Authorization value RevenueCat sends, as set in its webhook settings. */
  webhookAuth: string | null;
  /** RevenueCat's subscriber record (GET /v1/subscribers/{id}), or null if unknown. */
  getSubscriber(appUserId: string): Promise<Subscriber | null>;
  /** Writes profiles.premium_until; null means no Plus. */
  setPremiumUntil(userId: string, until: string | null): Promise<void>;
  now?: () => Date;
  log?: (message: string) => void;
};

export type Subscriber = {
  entitlements?: Record<
    string,
    { expires_date?: string | null; grace_period_expires_date?: string | null }
  >;
};

type WebhookEvent = {
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  transferred_from?: string[];
  transferred_to?: string[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json' },
  });
}

/** Constant-time string comparison, so the webhook secret can't be guessed by timing. */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** When Plus ends for this subscriber: an ISO date, NEVER for lifetime, null for none. */
export function premiumUntil(subscriber: Subscriber | null, now: Date): string | null {
  const e = subscriber?.entitlements?.[ENTITLEMENT];
  if (!e) return null;
  if (e.expires_date == null) return NEVER;
  const ends = [e.expires_date, e.grace_period_expires_date]
    .filter((d): d is string => !!d)
    .map((d) => new Date(d))
    .filter((d) => !Number.isNaN(d.getTime()));
  const latest = ends.sort((a, b) => b.getTime() - a.getTime())[0];
  return latest && latest > now ? latest.toISOString() : null;
}

export async function handleSync(req: Request, deps: Deps): Promise<Response> {
  const log = deps.log ?? (() => {});
  const now = deps.now ?? (() => new Date());
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const auth = req.headers.get('authorization') ?? '';
  let userIds: string[];

  if (deps.webhookAuth && safeEqual(auth, deps.webhookAuth)) {
    let event: WebhookEvent | undefined;
    try {
      event = ((await req.json()) as { event?: WebhookEvent }).event;
    } catch {
      return json(400, { error: 'bad_request' });
    }
    // A transfer moves a purchase between accounts: both sides change.
    userIds = [
      event?.app_user_id,
      event?.original_app_user_id,
      ...(event?.transferred_from ?? []),
      ...(event?.transferred_to ?? []),
    ].filter((id): id is string => !!id && UUID.test(id));
    log(`webhook ${event?.type ?? '?'} for ${userIds.length} user(s)`);
  } else {
    const jwt = auth.replace(/^Bearer\s+/i, '');
    const id = jwt ? await deps.getUserId(jwt) : null;
    if (!id) return json(401, { error: 'unauthorized' });
    userIds = [id];
  }

  const results: Record<string, string | null> = {};
  for (const id of new Set(userIds)) {
    try {
      const until = premiumUntil(await deps.getSubscriber(id), now());
      await deps.setPremiumUntil(id, until);
      results[id] = until;
    } catch (e) {
      log(`sync failed for ${id}: ${(e as Error).message}`);
      return json(502, { error: 'sync_failed' });
    }
  }
  return json(200, { synced: results });
}
