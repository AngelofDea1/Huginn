import test from 'node:test';
import assert from 'node:assert/strict';
import { createApiFootballClient } from '../src/services/apiFootball.js';

const NOW = Date.parse('2026-12-02T12:00:00.000Z');

function fixtureResponse() {
  return {
    response: [{
      fixture: {
        id: 123,
        date: '2026-12-02T18:00:00+00:00',
        status: { short: 'NS', elapsed: null },
      },
      teams: {
        home: { name: 'Nigeria' },
        away: { name: 'Spain' },
      },
      goals: { home: null, away: null },
    }],
  };
}

test('API-Football client authenticates and caches fixture requests', async () => {
  const requests = [];
  const client = createApiFootballClient({
    apiKey: 'test-key',
    now: () => NOW,
    fetchImpl: async (url, options) => {
      requests.push({ url: new URL(url), options });
      return Response.json(fixtureResponse());
    },
  });

  const fixtures = await client.getAllFixtures();
  const again = await client.getAllFixtures();

  assert.equal(requests.length, 1);
  assert.equal(requests[0].options.headers['x-apisports-key'], 'test-key');
  assert.equal(requests[0].url.pathname, '/fixtures');
  assert.equal(fixtures[0].id, 123);
  assert.equal(fixtures[0].home_team.name, 'Nigeria');
  assert.equal(fixtures[0].status, 'NS');
  assert.equal(fixtures[0].home_score, 0);
  assert.deepEqual(again, fixtures);
});

test('API-Football client fails explicitly when the API key is missing', async () => {
  const client = createApiFootballClient({
    apiKey: '',
    fetchImpl: async () => {
      throw new Error('fetch should not be called');
    },
  });

  await assert.rejects(client.getAllFixtures(), /API_FOOTBALL_API_KEY is not configured/);
});

test('API-Football client surfaces provider HTTP errors', async () => {
  const client = createApiFootballClient({
    apiKey: 'test-key',
    fetchImpl: async () => new Response('unavailable', { status: 429 }),
  });

  await assert.rejects(client.getAllFixtures(), /API-Football returned HTTP 429/);
});
