import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFixtureMappings,
  fixturesMatch,
  FootballDataProvider,
  normalizeTeamName,
  TheSportsDbProvider,
  type NormalizedFixture,
} from '../src/sports/index.ts';

test('normalizeTeamName strips common club prefixes and punctuation', () => {
  assert.equal(normalizeTeamName('FC Barcelona'), 'barcelona');
  assert.equal(normalizeTeamName('Arsenal FC'), 'arsenal');
  assert.equal(normalizeTeamName('Real Madrid CF'), 'realmadrid');
});

test('fixturesMatch matches within 15 minute kickoff tolerance', () => {
  const a: NormalizedFixture = {
    id: 'fd-1',
    sport: 'football',
    competition: 'Premier League',
    home: 'Arsenal FC',
    away: 'Chelsea FC',
    kickoff: '2026-12-05T15:00:00.000Z',
    status: 'scheduled',
  };
  const b: NormalizedFixture = {
    id: 'af-99',
    sport: 'football',
    competition: 'Premier League',
    home: 'Arsenal',
    away: 'Chelsea',
    kickoff: '2026-12-05T15:10:00.000Z',
    status: 'scheduled',
  };
  assert.equal(fixturesMatch(a, b), true);

  const far: NormalizedFixture = { ...b, kickoff: '2026-12-05T15:30:00.000Z' };
  assert.equal(fixturesMatch(a, far), false);
});

test('buildFixtureMappings links canonical id to both providers when matched', () => {
  const fd: NormalizedFixture[] = [
    {
      id: '5001',
      sport: 'football',
      competition: 'La Liga',
      home: 'FC Barcelona',
      away: 'Real Madrid CF',
      kickoff: '2026-12-06T20:00:00.000Z',
      status: 'scheduled',
    },
  ];
  const af: NormalizedFixture[] = [
    {
      id: '8888',
      sport: 'football',
      competition: 'La Liga',
      home: 'Barcelona',
      away: 'Real Madrid',
      kickoff: '2026-12-06T20:00:00.000Z',
      status: 'scheduled',
    },
  ];
  const mappings = buildFixtureMappings(fd, af);
  assert.equal(mappings.length, 1);
  assert.equal(mappings[0].canonicalId, '5001');
  assert.equal(mappings[0].providers['football-data'], '5001');
  assert.equal(mappings[0].providers['api-football'], '8888');
});

test('FootballDataProvider normalizes fixtures from v4 response', async () => {
  const provider = new FootballDataProvider('test-key', async () =>
    new Response(
      JSON.stringify({
        matches: [
          {
            id: 12345,
            utcDate: '2026-12-05T15:00:00Z',
            status: 'SCHEDULED',
            competition: { name: 'Premier League' },
            homeTeam: { name: 'Arsenal FC' },
            awayTeam: { name: 'Chelsea FC' },
          },
        ],
      }),
      { status: 200 }
    )
  );
  const fixtures = await provider.listFixtures({
    sport: 'football',
    from: '2026-12-05',
    to: '2026-12-06',
  });
  assert.equal(fixtures.length, 1);
  assert.equal(fixtures[0].id, '12345');
  assert.equal(fixtures[0].sport, 'football');
  assert.equal(fixtures[0].status, 'scheduled');
});

test('FootballDataProvider and TheSportsDB agree on finished score', async () => {
  const fd = new FootballDataProvider('test-key', async () =>
    new Response(
      JSON.stringify({ status: 'FINISHED', score: { fullTime: { home: 2, away: 1 } } }),
      { status: 200 }
    )
  );
  const tsdb = new TheSportsDbProvider('123', async () =>
    new Response(
      JSON.stringify({
        events: [{ strStatus: 'Match Finished', intHomeScore: '2', intAwayScore: '1' }],
      }),
      { status: 200 }
    )
  );
  const [r1, r2] = await Promise.all([fd.getResult('558812'), tsdb.getResult('999')]);
  assert.equal(r1?.status, 'finished');
  assert.equal(r2?.status, 'finished');
  assert.equal(r1?.homeScore, r2?.homeScore);
  assert.equal(r1?.awayScore, r2?.awayScore);
});

test('FootballDataProvider and TheSportsDB disagree on score', async () => {
  const fd = new FootballDataProvider('test-key', async () =>
    new Response(
      JSON.stringify({ status: 'FINISHED', score: { fullTime: { home: 2, away: 1 } } }),
      { status: 200 }
    )
  );
  const tsdb = new TheSportsDbProvider('123', async () =>
    new Response(
      JSON.stringify({
        events: [{ strStatus: 'Match Finished', intHomeScore: '1', intAwayScore: '1' }],
      }),
      { status: 200 }
    )
  );
  const [r1, r2] = await Promise.all([fd.getResult('558812'), tsdb.getResult('999')]);
  assert.notEqual(r1?.homeScore, r2?.homeScore);
});
