import test from 'node:test';
import assert from 'node:assert/strict';
import { runResolverTick, type ResolutionEvidence, type TrackedMarket } from '../src/worker.ts';

function makeMarket(overrides: Partial<TrackedMarket> = {}): TrackedMarket {
  return {
    marketId: '1001',
    fixtureId: 1001,
    operatorId: '1',
    status: 1,
    kickoffAt: 1000,
    minMatchSeconds: 6300,
    proposedAt: 0,
    disputeDeadline: 9000,
    ...overrides,
  };
}

test('open market before kickoff takes no action', async () => {
  const actions: string[] = [];
  await runResolverTick({
    nowSec: () => 500,
    listMarkets: async () => [makeMarket({ status: 0, kickoffAt: 1000 })],
    fetchSources: async () => {
      throw new Error('should not fetch');
    },
    lockMarket: async () => {
      actions.push('lock');
      return 'tx';
    },
    proposeResult: async () => 'tx',
    finalizeMarket: async () => 'tx',
    saveEvidence: async () => {},
  });
  assert.deepEqual(actions, []);
});

test('locks open market at kickoff', async () => {
  const locked: string[] = [];
  await runResolverTick({
    nowSec: () => 1000,
    listMarkets: async () => [makeMarket({ status: 0, kickoffAt: 1000 })],
    fetchSources: async () => {
      throw new Error('should not fetch');
    },
    lockMarket: async (m) => {
      locked.push(m.marketId);
      return 'lock-tx-1';
    },
    proposeResult: async () => 'tx',
    finalizeMarket: async () => 'tx',
    saveEvidence: async () => {},
  });
  assert.deepEqual(locked, ['1001']);
});

test('proposes and saves evidence when both sources agree and finished', async () => {
  const proposed: string[] = [];
  const saved: ResolutionEvidence[] = [];
  await runResolverTick({
    nowSec: () => 8000,
    listMarkets: async () => [makeMarket({ status: 1 })],
    fetchSources: async () => [
      { source: 'football-data', homeScore: 2, awayScore: 1, finished: true, fetchedAt: 8000 },
      { source: 'api-football', homeScore: 2, awayScore: 1, finished: true, fetchedAt: 8000 },
    ],
    lockMarket: async () => 'lock-tx',
    proposeResult: async (m, outcome) => {
      proposed.push(`${m.marketId}:${outcome}`);
      return 'propose-tx-1';
    },
    finalizeMarket: async () => 'finalize-tx',
    saveEvidence: async (e) => {
      saved.push(e);
    },
  });
  assert.deepEqual(proposed, ['1001:HOME']);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].proposeTx, 'propose-tx-1');
  assert.equal(saved[0].agreed, true);
});

test('does not propose when sources disagree', async () => {
  const proposed: string[] = [];
  const notes: string[] = [];
  await runResolverTick({
    nowSec: () => 8000,
    listMarkets: async () => [makeMarket({ status: 1 })],
    fetchSources: async () => [
      { source: 'football-data', homeScore: 2, awayScore: 1, finished: true, fetchedAt: 8000 },
      { source: 'api-football', homeScore: 1, awayScore: 1, finished: true, fetchedAt: 8000 },
    ],
    lockMarket: async () => 'lock-tx',
    proposeResult: async () => {
      proposed.push('should-not-happen');
      return 'tx';
    },
    finalizeMarket: async () => 'tx',
    saveEvidence: async () => {},
    savePendingNote: async (_id, note) => {
      notes.push(note);
    },
  });
  assert.equal(proposed.length, 0);
  assert.ok(notes[0]?.includes('disagree'));
});

test('does not propose when one source is down / not finished', async () => {
  const proposed: string[] = [];
  const notes: string[] = [];
  await runResolverTick({
    nowSec: () => 8000,
    listMarkets: async () => [makeMarket({ status: 1 })],
    fetchSources: async () => [
      { source: 'football-data', homeScore: 2, awayScore: 1, finished: true, fetchedAt: 8000 },
      { source: 'api-football', homeScore: 0, awayScore: 0, finished: false, fetchedAt: 8000 },
    ],
    lockMarket: async () => 'lock-tx',
    proposeResult: async () => {
      proposed.push('should-not-happen');
      return 'tx';
    },
    finalizeMarket: async () => 'tx',
    saveEvidence: async () => {},
    savePendingNote: async (_id, note) => {
      notes.push(note);
    },
  });
  assert.equal(proposed.length, 0);
  assert.equal(notes[0], 'waiting for second source');
});

test('already proposed market is not re-proposed; finalizes after dispute deadline', async () => {
  const proposed: string[] = [];
  const finalized: string[] = [];
  await runResolverTick({
    nowSec: () => 9500,
    listMarkets: async () => [makeMarket({ status: 2, proposedAt: 8000, disputeDeadline: 9000 })],
    fetchSources: async () => {
      throw new Error('should not fetch sources for already proposed market');
    },
    lockMarket: async () => 'tx',
    proposeResult: async () => {
      proposed.push('should-not-happen');
      return 'tx';
    },
    finalizeMarket: async (m) => {
      finalized.push(m.marketId);
      return 'finalize-tx-1';
    },
    saveEvidence: async () => {},
  });
  assert.equal(proposed.length, 0);
  assert.deepEqual(finalized, ['1001']);
});

test('already finalized market is skipped idempotently', async () => {
  const actions: string[] = [];
  await runResolverTick({
    nowSec: () => 10000,
    listMarkets: async () => [makeMarket({ status: 3 })],
    fetchSources: async () => {
      actions.push('fetch');
      throw new Error('should not fetch');
    },
    lockMarket: async () => {
      actions.push('lock');
      return 'tx';
    },
    proposeResult: async () => {
      actions.push('propose');
      return 'tx';
    },
    finalizeMarket: async () => {
      actions.push('finalize');
      return 'tx';
    },
    saveEvidence: async () => {},
  });
  assert.deepEqual(actions, []);
});

test('crash between lock and propose recovers on next tick', async () => {
  let status: 0 | 1 | 2 | 3 | 4 = 0;
  const proposed: string[] = [];
  const deps = {
    nowSec: () => 8000,
    listMarkets: async () => [makeMarket({ status })],
    fetchSources: async () =>
      [
        { source: 'football-data', homeScore: 1, awayScore: 0, finished: true, fetchedAt: 8000 },
        { source: 'api-football', homeScore: 1, awayScore: 0, finished: true, fetchedAt: 8000 },
      ] as [
        { source: string; homeScore: number; awayScore: number; finished: boolean; fetchedAt: number },
        { source: string; homeScore: number; awayScore: number; finished: boolean; fetchedAt: number }
      ],
    lockMarket: async () => {
      status = 1;
      return 'lock-tx';
    },
    proposeResult: async (m: TrackedMarket, outcome: 'HOME' | 'DRAW' | 'AWAY') => {
      proposed.push(`${m.marketId}:${outcome}`);
      status = 2;
      return 'propose-tx';
    },
    finalizeMarket: async () => 'tx',
    saveEvidence: async () => {},
  };

  // Tick 1: locks market (simulating crash before propose)
  await runResolverTick(deps);
  assert.equal(status, 1);
  assert.equal(proposed.length, 0);

  // Tick 2: recovers and proposes
  await runResolverTick(deps);
  assert.equal(status, 2);
  assert.deepEqual(proposed, ['1001:HOME']);
});

test('a market waiting for its second source is retried with a backoff, not every tick', async () => {
  let fetches = 0;
  let notes = 0;
  const retryAfter = new Map<string, number>();
  const notFinished = { source: 'x', homeScore: 0, awayScore: 0, finished: false, fetchedAt: 0 };
  const deps = (now: number) => ({
    nowSec: () => now,
    listMarkets: async () => [makeMarket({ status: 1, kickoffAt: 1000, minMatchSeconds: 6300 })],
    fetchSources: async () => {
      fetches += 1;
      return [notFinished, notFinished] as [typeof notFinished, typeof notFinished];
    },
    lockMarket: async () => 'tx',
    proposeResult: async () => 'tx',
    finalizeMarket: async () => 'tx',
    saveEvidence: async () => {},
    savePendingNote: async () => {
      notes += 1;
    },
    retryAfter,
  });
  const first = 1000 + 6300;
  await runResolverTick(deps(first));
  await runResolverTick(deps(first + 60));
  await runResolverTick(deps(first + 120));
  assert.equal(fetches, 1);
  await runResolverTick(deps(first + 5 * 60));
  assert.equal(fetches, 2);
  assert.equal(notes, 2);
});

test('a market more than a day past its result time is re-checked every 6 hours', async () => {
  const { resultRetryDelaySec } = await import('../src/worker.ts');
  const m = makeMarket({ kickoffAt: 0, minMatchSeconds: 0 });
  assert.equal(resultRetryDelaySec(m, 60), 300);
  assert.equal(resultRetryDelaySec(m, 4 * 3600), 1800);
  assert.equal(resultRetryDelaySec(m, 30 * 3600), 6 * 3600);
});

test('without memory between runs, an old waiting market is only checked once per retry period', async () => {
  let fetches = 0;
  const notFinished = { source: 'x', homeScore: 0, awayScore: 0, finished: false, fetchedAt: 0 };
  const run = (now: number) =>
    runResolverTick({
      nowSec: () => now,
      listMarkets: async () => [makeMarket({ status: 1, kickoffAt: 0, minMatchSeconds: 0 })],
      fetchSources: async () => {
        fetches += 1;
        return [notFinished, notFinished] as [typeof notFinished, typeof notFinished];
      },
      lockMarket: async () => 'tx',
      proposeResult: async () => 'tx',
      finalizeMarket: async () => 'tx',
      saveEvidence: async () => {},
      checkWindowSec: 300,
    });
  // First 3 hours: every run checks.
  await run(600);
  await run(900);
  assert.equal(fetches, 2);
  // Between 3 and 24 hours: once per 30 minutes, so one of these six runs.
  fetches = 0;
  for (let t = 4 * 3600; t < 4 * 3600 + 1800; t += 300) await run(t);
  assert.equal(fetches, 1);
});
