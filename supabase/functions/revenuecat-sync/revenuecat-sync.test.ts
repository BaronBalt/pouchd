import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleSync, NEVER, premiumUntil, type Deps, type Subscriber } from './handler.ts';

const NOW = new Date('2026-12-10T12:00:00Z');
const USER = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const SECRET = 'Bearer whsec-test';

function deps(subscribers: Record<string, Subscriber | null>, writes: [string, string | null][]) {
  return {
    webhookAuth: SECRET,
    async getUserId(jwt: string) {
      return jwt === 'good-token' ? USER : null;
    },
    async getSubscriber(id: string) {
      return subscribers[id] ?? null;
    },
    async setPremiumUntil(id: string, until: string | null) {
      writes.push([id, until]);
    },
    now: () => NOW,
  } satisfies Deps;
}

const post = (auth: string, body?: unknown) =>
  new Request('http://localhost', {
    method: 'POST',
    headers: { authorization: auth },
    body: body ? JSON.stringify(body) : undefined,
  });

test('premiumUntil: active, expired, grace period, lifetime, none', () => {
  const sub = (e: Record<string, unknown>) => ({ entitlements: { pouchd_plus: e } }) as Subscriber;
  assert.equal(
    premiumUntil(sub({ expires_date: '2027-01-10T12:00:00Z' }), NOW),
    '2027-01-10T12:00:00.000Z',
  );
  assert.equal(premiumUntil(sub({ expires_date: '2026-12-01T00:00:00Z' }), NOW), null);
  assert.equal(
    premiumUntil(
      sub({
        expires_date: '2026-12-01T00:00:00Z',
        grace_period_expires_date: '2026-12-15T00:00:00Z',
      }),
      NOW,
    ),
    '2026-12-15T00:00:00.000Z',
  );
  assert.equal(premiumUntil(sub({ expires_date: null }), NOW), NEVER);
  assert.equal(premiumUntil({ entitlements: { other: { expires_date: null } } }, NOW), null);
  assert.equal(premiumUntil(null, NOW), null);
});

test('the app syncs only the caller, with a valid token', async () => {
  const writes: [string, string | null][] = [];
  const d = deps({ [USER]: { entitlements: { pouchd_plus: { expires_date: null } } } }, writes);
  assert.equal((await handleSync(post('Bearer bad-token'), d)).status, 401);
  assert.equal((await handleSync(post(''), d)).status, 401);
  const res = await handleSync(post('Bearer good-token'), d);
  assert.equal(res.status, 200);
  assert.deepEqual(writes, [[USER, NEVER]]);
});

test('a webhook syncs the users in the event, including transfers', async () => {
  const writes: [string, string | null][] = [];
  const d = deps(
    { [OTHER]: { entitlements: { pouchd_plus: { expires_date: '2027-01-01T00:00:00Z' } } } },
    writes,
  );
  const res = await handleSync(
    post(SECRET, {
      event: {
        type: 'TRANSFER',
        app_user_id: '$RCAnonymousID:abc',
        transferred_from: [USER],
        transferred_to: [OTHER],
      },
    }),
    d,
  );
  assert.equal(res.status, 200);
  assert.deepEqual(writes, [
    [USER, null],
    [OTHER, '2027-01-01T00:00:00.000Z'],
  ]);
});

test('a wrong webhook secret is treated as a bad user token', async () => {
  const writes: [string, string | null][] = [];
  const res = await handleSync(
    post('Bearer whsec-wrong', { event: { app_user_id: USER } }),
    deps({}, writes),
  );
  assert.equal(res.status, 401);
  assert.deepEqual(writes, []);
});

test('a store error is reported and nothing is written', async () => {
  const writes: [string, string | null][] = [];
  const d = {
    ...deps({}, writes),
    async getSubscriber(): Promise<Subscriber | null> {
      throw new Error('RevenueCat 500');
    },
  };
  assert.equal((await handleSync(post('Bearer good-token'), d)).status, 502);
  assert.deepEqual(writes, []);
});
