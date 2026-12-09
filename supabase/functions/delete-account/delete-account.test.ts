import assert from 'node:assert/strict';
import { test } from 'node:test';

import { exportPKCS8, generateKeyPair, jwtVerify, decodeProtectedHeader } from 'jose';

import { revokeAppleAuthorization, AppleError } from './apple.ts';
import { handleDeleteAccount, type Deps } from './handler.ts';

const { publicKey, privateKey } = await generateKeyPair('ES256', { extractable: true });
const pem = await exportPKCS8(privateKey);
// Simulate a secret pasted with literal \n sequences.
const config = {
  teamId: 'TEAM123456',
  keyId: 'KEY1234567',
  clientId: 'app.pouchd',
  privateKey: pem.replace(/\n/g, '\\n'),
};

type Call = { url: string; form: URLSearchParams };
function mockFetch(responses: Response[]) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, form: new URLSearchParams(String(init.body)) });
    return responses.shift()!;
  }) as unknown as typeof fetch;
  return { calls, impl };
}

test('exchanges the code and revokes the refresh token with a valid client secret', async () => {
  const { calls, impl } = mockFetch([
    Response.json({ access_token: 'at', refresh_token: 'rt', id_token: 'x' }),
    new Response('', { status: 200 }),
  ]);
  await revokeAppleAuthorization(config, 'CODE', impl);

  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://appleid.apple.com/auth/token');
  assert.equal(calls[0].form.get('grant_type'), 'authorization_code');
  assert.equal(calls[0].form.get('code'), 'CODE');
  assert.equal(calls[0].form.get('client_id'), 'app.pouchd');

  assert.equal(calls[1].url, 'https://appleid.apple.com/auth/revoke');
  assert.equal(calls[1].form.get('token'), 'rt');
  assert.equal(calls[1].form.get('token_type_hint'), 'refresh_token');

  const secret = calls[1].form.get('client_secret')!;
  assert.deepEqual(decodeProtectedHeader(secret), { alg: 'ES256', kid: 'KEY1234567' });
  const { payload } = await jwtVerify(secret, publicKey, {
    issuer: 'TEAM123456',
    audience: 'https://appleid.apple.com',
    subject: 'app.pouchd',
  });
  assert.ok(payload.exp! - payload.iat! <= 15777000);
});

test('falls back to the access token when there is no refresh token', async () => {
  const { calls, impl } = mockFetch([Response.json({ access_token: 'at' }), new Response('')]);
  await revokeAppleAuthorization(config, 'CODE', impl);
  assert.equal(calls[1].form.get('token'), 'at');
  assert.equal(calls[1].form.get('token_type_hint'), 'access_token');
});

test('surfaces Apple errors', async () => {
  const { impl } = mockFetch([new Response('{"error":"invalid_grant"}', { status: 400 })]);
  await assert.rejects(revokeAppleAuthorization(config, 'OLD', impl), (e: AppleError) => {
    assert.equal(e.step, 'token');
    assert.equal(e.status, 400);
    return true;
  });
});

// ---- handler ----

function deps(over: Partial<Deps> & { providers?: string[] } = {}) {
  const deleted: string[] = [];
  const revoked: string[] = [];
  const filesDeleted: string[] = [];
  const d: Deps = {
    getUser: async (jwt) =>
      jwt === 'good' ? { id: 'u1', providers: over.providers ?? ['google'] } : null,
    deleteUser: async (id) => {
      deleted.push(id);
    },
    deleteUserFiles: async (id) => {
      filesDeleted.push(id);
    },
    revokeApple: async (code) => {
      revoked.push(code);
    },
    appleRevocationOptional: false,
    ...over,
  };
  return { d, deleted, revoked, filesDeleted };
}

const post = (body?: unknown, jwt = 'good') =>
  new Request('http://x/delete-account', {
    method: 'POST',
    headers: { authorization: `Bearer ${jwt}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test('rejects missing or bad tokens', async () => {
  const { d, deleted } = deps();
  assert.equal((await handleDeleteAccount(post({}, 'bad'), d)).status, 401);
  assert.equal(deleted.length, 0);
});

test('deletes a Google user without touching Apple, even with an empty body', async () => {
  const { d, deleted, revoked } = deps();
  const res = await handleDeleteAccount(post(), d);
  assert.equal(res.status, 200);
  assert.deepEqual(deleted, ['u1']);
  assert.deepEqual(revoked, []);
});

test('Apple user: revokes, then deletes', async () => {
  const { d, deleted, revoked } = deps({ providers: ['apple'] });
  const res = await handleDeleteAccount(post({ appleAuthorizationCode: 'C' }), d);
  assert.equal(res.status, 200);
  assert.deepEqual(revoked, ['C']);
  assert.deepEqual(deleted, ['u1']);
});

test('Apple user without a code: asks for re-auth and keeps the account', async () => {
  const { d, deleted, filesDeleted } = deps({ providers: ['apple'] });
  const res = await handleDeleteAccount(post({}), d);
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'apple_reauth_required' });
  assert.equal(deleted.length, 0);
  assert.equal(filesDeleted.length, 0);
});

test('Apple revocation failure keeps the account and its photos', async () => {
  const { d, deleted, filesDeleted } = deps({
    providers: ['apple'],
    revokeApple: async () => {
      throw new Error('boom');
    },
  });
  const res = await handleDeleteAccount(post({ appleAuthorizationCode: 'C' }), d);
  assert.equal(res.status, 502);
  assert.equal(deleted.length, 0);
  assert.equal(filesDeleted.length, 0);
});

test('Apple user: revokes before removing photos and the account', async () => {
  const order: string[] = [];
  const { d } = deps({
    providers: ['apple'],
    revokeApple: async () => {
      order.push('revoke');
    },
    deleteUserFiles: async () => {
      order.push('files');
    },
    deleteUser: async () => {
      order.push('user');
    },
  });
  assert.equal((await handleDeleteAccount(post({ appleAuthorizationCode: 'C' }), d)).status, 200);
  assert.deepEqual(order, ['revoke', 'files', 'user']);
});

test('Apple not configured: refuses unless revocation is optional', async () => {
  const strict = deps({ providers: ['apple'], revokeApple: null });
  assert.equal(
    (await handleDeleteAccount(post({ appleAuthorizationCode: 'C' }), strict.d)).status,
    500,
  );
  assert.equal(strict.deleted.length, 0);

  const dev = deps({ providers: ['apple'], revokeApple: null, appleRevocationOptional: true });
  assert.equal((await handleDeleteAccount(post({}), dev.d)).status, 200);
  assert.deepEqual(dev.deleted, ['u1']);
});

test('optional mode tolerates a failed revocation (Expo Go codes)', async () => {
  const { d, deleted } = deps({
    providers: ['apple'],
    appleRevocationOptional: true,
    revokeApple: async () => {
      throw new Error('invalid_client');
    },
  });
  assert.equal((await handleDeleteAccount(post({ appleAuthorizationCode: 'C' }), d)).status, 200);
  assert.deepEqual(deleted, ['u1']);
});

test('CORS preflight and wrong method', async () => {
  const { d } = deps();
  const pre = await handleDeleteAccount(new Request('http://x', { method: 'OPTIONS' }), d);
  assert.equal(pre.status, 200);
  assert.ok(pre.headers.get('access-control-allow-headers')?.includes('authorization'));
  assert.equal((await handleDeleteAccount(new Request('http://x'), d)).status, 405);
});

test("removes the user's files before deleting the account", async () => {
  const { d, deleted, filesDeleted } = deps();
  assert.equal((await handleDeleteAccount(post(), d)).status, 200);
  assert.deepEqual(filesDeleted, ['u1']);
  assert.deepEqual(deleted, ['u1']);
});

test('file cleanup failure keeps the account', async () => {
  const { d, deleted, revoked } = deps({
    providers: ['apple'],
    deleteUserFiles: async () => {
      throw new Error('storage down');
    },
  });
  const res = await handleDeleteAccount(post({ appleAuthorizationCode: 'C' }), d);
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'files_delete_failed' });
  assert.equal(deleted.length, 0);
  // Already revoked by then; a retry sends a fresh code.
  assert.deepEqual(revoked, ['C']);
});
