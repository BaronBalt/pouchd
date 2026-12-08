// Sign in with Apple token revocation.
// https://developer.apple.com/documentation/sign_in_with_apple/revoke_tokens
import { importPKCS8, SignJWT } from 'jose';

export type AppleConfig = {
  /** 10-character Team ID from the Apple Developer account. */
  teamId: string;
  /** Key ID of the Sign in with Apple private key (.p8). */
  keyId: string;
  /** The app's bundle ID, which is the client_id for native sign-in. */
  clientId: string;
  /** Contents of the .p8 file (PKCS#8 PEM). */
  privateKey: string;
};

export class AppleError extends Error {
  step: 'token' | 'revoke';
  status: number;
  constructor(step: 'token' | 'revoke', status: number, body: string) {
    super(`Apple ${step} request failed (${status}): ${body}`);
    this.step = step;
    this.status = status;
  }
}

const APPLE = 'https://appleid.apple.com';

/** Short-lived ES256 client secret JWT that Apple's REST endpoints require. */
export async function createClientSecret(config: AppleConfig, now = Date.now()): Promise<string> {
  // Secrets set from a shell often arrive with literal "\n" instead of newlines.
  const pem = config.privateKey.replace(/\\n/g, '\n');
  const key = await importPKCS8(pem, 'ES256');
  const iat = Math.floor(now / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: config.keyId })
    .setIssuer(config.teamId)
    .setSubject(config.clientId)
    .setAudience(APPLE)
    .setIssuedAt(iat)
    .setExpirationTime(iat + 300)
    .sign(key);
}

function form(values: Record<string, string>) {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(values).toString(),
  };
}

/**
 * Exchanges a fresh authorization code from the app for tokens, then revokes them.
 * This removes the app from the user's "Sign in with Apple" list.
 */
export async function revokeAppleAuthorization(
  config: AppleConfig,
  authorizationCode: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const clientSecret = await createClientSecret(config);
  const base = { client_id: config.clientId, client_secret: clientSecret };

  const tokenRes = await fetchImpl(
    `${APPLE}/auth/token`,
    form({ ...base, code: authorizationCode, grant_type: 'authorization_code' }),
  );
  if (!tokenRes.ok) throw new AppleError('token', tokenRes.status, await tokenRes.text());
  const tokens = (await tokenRes.json()) as { refresh_token?: string; access_token?: string };

  const token = tokens.refresh_token ?? tokens.access_token;
  if (!token) throw new AppleError('token', tokenRes.status, 'no token in response');
  const hint = tokens.refresh_token ? 'refresh_token' : 'access_token';

  const revokeRes = await fetchImpl(
    `${APPLE}/auth/revoke`,
    form({ ...base, token, token_type_hint: hint }),
  );
  if (!revokeRes.ok) throw new AppleError('revoke', revokeRes.status, await revokeRes.text());
}
