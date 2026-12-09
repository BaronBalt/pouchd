// Request handling for delete-account, kept free of Deno/Supabase APIs so it can be tested.

export type AccountUser = { id: string; providers: string[] };

export type Deps = {
  /** Resolves the caller from their access token, or null if it is invalid. */
  getUser(jwt: string): Promise<AccountUser | null>;
  /** Deletes the auth user; the database cascades to profile, check-ins and follows. */
  deleteUser(id: string): Promise<void>;
  /** Removes the user's uploaded photos (check-in photos, avatar, banner). */
  deleteUserFiles(id: string): Promise<void>;
  /** Null when the Apple secrets are not configured. */
  revokeApple: ((authorizationCode: string) => Promise<void>) | null;
  /**
   * Development only: delete even if Apple revocation can't happen
   * (e.g. Expo Go, whose codes are issued to Expo's bundle ID, not yours).
   */
  appleRevocationOptional: boolean;
  log?: (message: string) => void;
};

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

export async function handleDeleteAccount(req: Request, deps: Deps): Promise<Response> {
  const log = deps.log ?? (() => {});
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const jwt = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const user = jwt ? await deps.getUser(jwt) : null;
  if (!user) return json(401, { error: 'unauthorized' });

  let code: string | undefined;
  try {
    const body = (await req.json()) as { appleAuthorizationCode?: unknown };
    if (typeof body?.appleAuthorizationCode === 'string' && body.appleAuthorizationCode) {
      code = body.appleAuthorizationCode;
    }
  } catch {
    // An empty body is fine for accounts that don't use Apple.
  }

  // 1. Check Apple's requirements before touching anything, so a refused request
  //    leaves the account exactly as it was.
  let revokeWith: string | null = null;
  if (user.providers.includes('apple')) {
    const optional = deps.appleRevocationOptional;
    if (!deps.revokeApple) {
      if (!optional) return json(500, { error: 'apple_not_configured' });
      log(`apple not configured; skipping revocation for ${user.id}`);
    } else if (!code) {
      if (!optional) return json(400, { error: 'apple_reauth_required' });
      log(`no apple code; skipping revocation for ${user.id}`);
    } else {
      revokeWith = code;
    }
  }

  // 2. Apple authorization, before anything is deleted: it's the step most likely to fail
  //    (an expired code, or Expo Go's code for the wrong app), and a refusal must leave
  //    the account and its photos untouched. If a later step fails after this, a retry
  //    gets a fresh code and the same Apple ID still signs in to the same account.
  if (revokeWith && deps.revokeApple) {
    try {
      await deps.revokeApple(revokeWith);
    } catch (e) {
      log(`apple revocation failed for ${user.id}: ${(e as Error).message}`);
      if (!deps.appleRevocationOptional) return json(502, { error: 'apple_revoke_failed' });
    }
  }

  // 3. Uploaded photos.
  try {
    await deps.deleteUserFiles(user.id);
  } catch (e) {
    log(`file cleanup failed for ${user.id}: ${(e as Error).message}`);
    return json(500, { error: 'files_delete_failed' });
  }

  // 4. The account itself (cascades to profile, check-ins, follows).
  try {
    await deps.deleteUser(user.id);
  } catch (e) {
    log(`delete failed for ${user.id}: ${(e as Error).message}`);
    return json(500, { error: 'delete_failed' });
  }
  return json(200, { deleted: true });
}
