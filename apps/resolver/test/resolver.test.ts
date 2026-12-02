import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateResolution } from '../src/worker.ts';

test('evaluateResolution agrees when both sources are finished with identical scores', () => {
  const result = evaluateResolution(
    '1001',
    1001,
    { source: 'api-football', homeScore: 2, awayScore: 1, finished: true, fetchedAt: 1000 },
    { source: 'football-data', homeScore: 2, awayScore: 1, finished: true, fetchedAt: 1001 }
  );
  assert.equal(result.agreed, true);
  assert.equal(result.outcome, 'HOME');
});

test('evaluateResolution refuses to propose when sources disagree', () => {
  const result = evaluateResolution(
    '1001',
    1001,
    { source: 'api-football', homeScore: 2, awayScore: 1, finished: true, fetchedAt: 1000 },
    { source: 'football-data', homeScore: 1, awayScore: 1, finished: true, fetchedAt: 1001 }
  );
  assert.equal(result.agreed, false);
  assert.equal(result.outcome, null);
});
