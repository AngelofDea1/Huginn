import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRelayerServer } from '../src/server.ts';

async function startTestRelayer(options = {}) {
  const server = createRelayerServer({
    internalToken: 'test-secret',
    rateLimitMax: 2,
    rateLimitWindowMs: 60_000,
    submitBet: async (req) => ({ signature: `sig-${req.idempotencyKey}` }),
    ...options,
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

test('relayer rejects missing or invalid bearer token', async () => {
  const { server, baseUrl } = await startTestRelayer();
  try {
    const res = await fetch(`${baseUrl}/bets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 401);
  } finally {
    server.close();
  }
});

test('relayer enforces idempotency keys without double-betting', async () => {
  let calls = 0;
  const { server, baseUrl } = await startTestRelayer({
    submitBet: async () => {
      calls += 1;
      return { signature: `sig-${calls}` };
    },
  });
  try {
    const payload = {
      userId: 'u1',
      platform: 'telegram',
      wallet: '8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ',
      marketId: '1001',
      outcome: 'HOME',
      amount: 5,
      kickoffAt: Math.floor(Date.now() / 1000) + 3600,
      idempotencyKey: 'idem-1',
    };
    const r1 = await fetch(`${baseUrl}/bets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer test-secret' },
      body: JSON.stringify(payload),
    });
    const r2 = await fetch(`${baseUrl}/bets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer test-secret' },
      body: JSON.stringify(payload),
    });
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(calls, 1);
  } finally {
    server.close();
  }
});

test('relayer rejects bets after kickoff', async () => {
  const { server, baseUrl } = await startTestRelayer();
  try {
    const res = await fetch(`${baseUrl}/bets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer test-secret' },
      body: JSON.stringify({
        userId: 'u1',
        platform: 'telegram',
        wallet: '8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ',
        marketId: '1001',
        outcome: 'HOME',
        amount: 5,
        kickoffAt: Math.floor(Date.now() / 1000) - 10,
        idempotencyKey: 'idem-past',
      }),
    });
    assert.equal(res.status, 400);
  } finally {
    server.close();
  }
});

test('relayer enforces rate limiting', async () => {
  const { server, baseUrl } = await startTestRelayer({ rateLimitMax: 2 });
  try {
    const send = (k: string) =>
      fetch(`${baseUrl}/bets`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer test-secret' },
        body: JSON.stringify({
          userId: 'u-rate',
          platform: 'telegram',
          wallet: '8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ',
          marketId: '1001',
          outcome: 'HOME',
          amount: 5,
          kickoffAt: Math.floor(Date.now() / 1000) + 3600,
          idempotencyKey: k,
        }),
      });
    assert.equal((await send('k1')).status, 200);
    assert.equal((await send('k2')).status, 200);
    assert.equal((await send('k3')).status, 429);
  } finally {
    server.close();
  }
});
