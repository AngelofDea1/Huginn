import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEvents,
  resolveLiveStatus,
  shouldSurfaceLiveMatch,
} from '../src/services/apiFootball.js';

test('buildEvents normalizes goals, cards, and VAR events from API-Football', () => {
  const fixture = {
    id: 123,
    status: 'LIVE',
    home_team: { name: 'Nigeria' },
    away_team: { name: 'Spain' },
    home_score: 1,
    away_score: 0,
  };
  const events = buildEvents([
    {
      type: 'Goal',
      detail: 'Penalty',
      time: { elapsed: 24 },
      team: { name: 'Nigeria' },
      player: { name: 'Player One' },
    },
    {
      type: 'Card',
      detail: 'Red Card',
      time: { elapsed: 63 },
      team: { name: 'Spain' },
      player: { name: 'Player Two' },
    },
    {
      type: 'Var',
      detail: 'Goal Disallowed',
      time: { elapsed: 71 },
      team: { name: 'Nigeria' },
    },
  ], fixture);

  assert.deepEqual(events.map((event) => event.Action), ['penalty_outcome', 'red_card', 'var']);
  assert.equal(events[0].Data.Outcome, 'Scored');
  assert.equal(events[0].Data.Participant, 1);
  assert.equal(events[1].Data.Participant, 2);
  assert.equal(events[1].Data.Player, 'Player Two');
  assert.equal(events[2].Elapsed, 71);
});

test('resolveLiveStatus does not trust a live status before kickoff', () => {
  const futureFixture = {
    fixture: {
      date: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      status: { short: '1H' },
    },
  };
  assert.equal(resolveLiveStatus(futureFixture), 'NS');
  assert.equal(resolveLiveStatus({ fixture: { status: { short: 'HT' } } }), 'HT');
  assert.equal(resolveLiveStatus({ fixture: { status: { short: 'FT' } } }), 'FT');
});

test('shouldSurfaceLiveMatch requires an explicit unchanged live status', () => {
  assert.equal(shouldSurfaceLiveMatch('LIVE', null), false);
  assert.equal(shouldSurfaceLiveMatch('LIVE', 'NS'), false);
  assert.equal(shouldSurfaceLiveMatch('LIVE', 'LIVE'), true);
  assert.equal(shouldSurfaceLiveMatch('HT', 'HT'), true);
});
