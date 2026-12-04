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

import { parseEspnEventScore } from '../src/worker.ts';

test('parseEspnEventScore treats STATUS_FULL_TIME as finished', () => {
  const s = parseEspnEventScore({
    status: { type: { name: 'STATUS_FULL_TIME' } },
    competitions: [{ competitors: [{ homeAway: 'home', score: '0' }, { homeAway: 'away', score: '2' }] }],
  });
  assert.equal(s.source, 'espn');
  assert.equal(s.finished, true);
  assert.equal(s.homeScore, 0);
  assert.equal(s.awayScore, 2);
});

test('parseEspnEventScore treats live/in-progress status as not finished', () => {
  const s = parseEspnEventScore({
    status: { type: { name: 'STATUS_IN_PROGRESS' } },
    competitions: [{ competitors: [{ homeAway: 'home', score: '1' }, { homeAway: 'away', score: '1' }] }],
  });
  assert.equal(s.source, 'espn');
  assert.equal(s.finished, false);
});

test('parseEspnEventScore handles missing/unmapped event safely', () => {
  const s = parseEspnEventScore(undefined);
  assert.equal(s.source, 'espn');
  assert.equal(s.finished, false);
});
