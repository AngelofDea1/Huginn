const API_BASE_URL = 'https://v3.football.api-sports.io';
const CACHE_TTL_MS = 30 * 60 * 1000;

const LIVE_STATUSES = new Set(['1H', '2H', 'ET', 'BT', 'P', 'LIVE']);
const FINISHED_STATUSES = new Set(['FT', 'AET', 'PEN']);

function utcDate(date) {
  return date.toISOString().slice(0, 10);
}

function normalizeFixture(item) {
  const rawId = item?.fixture?.id;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error('API-Football returned a fixture with an invalid ID');
  }

  const kickoff = new Date(item.fixture.date);
  if (!Number.isFinite(kickoff.getTime())) {
    throw new Error(`API-Football returned an invalid kickoff time for fixture ${id}`);
  }

  const status = resolveLiveStatus(item);
  return {
    id,
    home_team: { name: item.teams?.home?.name ?? 'Home' },
    away_team: { name: item.teams?.away?.name ?? 'Away' },
    home_score: item.goals?.home ?? 0,
    away_score: item.goals?.away ?? 0,
    minute: item.fixture.status?.elapsed ?? 0,
    kickoff_time: kickoff.toISOString(),
    status,
  };
}

function mapEventType(event) {
  const type = String(event?.type ?? '').toLowerCase();
  const detail = String(event?.detail ?? '').toLowerCase();
  if (type === 'goal') {
    return detail.includes('penalty') ? 'penalty_outcome' : 'goal';
  }
  if (type === 'card') {
    return detail.includes('red') || detail.includes('second yellow') ? 'red_card' : 'yellow_card';
  }
  if (type === 'var') return 'var';
  return null;
}

export function buildEvents(events, fixture) {
  if (!Array.isArray(events)) return [];

  return events.flatMap((event, index) => {
    const action = mapEventType(event);
    if (!action) return [];

    const participant = event.team?.name === fixture?.home_team?.name ? 1 : 2;
    const minute = Number.isFinite(event.time?.elapsed) ? event.time.elapsed : null;

    return [{
      FixtureId: fixture?.id,
      Action: action,
      Seq: index + 1,
      Clock: { Seconds: minute === null ? 0 : minute * 60 },
      Elapsed: minute,
      Data: {
        Participant: participant,
        Player: event.player?.name ?? null,
        Outcome: String(event.detail ?? '').toLowerCase().includes('missed')
          ? 'Missed'
          : action === 'penalty_outcome' ? 'Scored' : event.detail ?? null,
      },
      Score: {
        Participant1: { Total: { Goals: fixture?.home_score ?? 0 } },
        Participant2: { Total: { Goals: fixture?.away_score ?? 0 } },
      },
      Phase: fixture?.status === 'HT' ? 3 : fixture?.status === 'FT' ? 5 : 2,
    }];
  });
}

export function resolveLiveStatus(fixture) {
  const status = String(
    fixture?.fixture?.status?.short ?? fixture?.Status ?? fixture?.status ?? '',
  ).toUpperCase();
  if (['PST', 'CANC', 'ABD', 'AWD', 'WO', 'TBD'].includes(status)) return status;

  const kickoff = Date.parse(fixture?.fixture?.date ?? fixture?.StartTime ?? fixture?.kickoff_time ?? '');
  if (Number.isFinite(kickoff) && kickoff > Date.now()) return 'NS';

  if (status === 'HT') return 'HT';
  if (LIVE_STATUSES.has(status) || status === 'LIVE') return 'LIVE';
  if (FINISHED_STATUSES.has(status) || ['FINISHED', 'FULL_TIME'].includes(status)) return 'FT';
  return 'NS';
}

export function shouldSurfaceLiveMatch(candidateStatus, previousStatus) {
  return ['LIVE', 'HT'].includes(candidateStatus) && candidateStatus === previousStatus;
}

export function createApiFootballClient({
  apiKey = process.env.API_FOOTBALL_API_KEY,
  fetchImpl = fetch,
  now = () => Date.now(),
  cacheTtlMs = CACHE_TTL_MS,
} = {}) {
  const cache = new Map();

  async function request(path, params = {}) {
    if (!apiKey) {
      throw new Error('API_FOOTBALL_API_KEY is not configured');
    }

    const url = new URL(path, API_BASE_URL);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }

    const cacheKey = url.toString();
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > now()) return cached.value;

    const response = await fetchImpl(url, {
      headers: { 'x-apisports-key': apiKey, accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`API-Football returned HTTP ${response.status}`);
    }

    const payload = await response.json();
    if (!payload || !Array.isArray(payload.response)) {
      throw new Error('API-Football returned an invalid response');
    }
    if (payload.errors && Object.keys(payload.errors).length > 0) {
      throw new Error(`API-Football rejected the request: ${JSON.stringify(payload.errors)}`);
    }

    cache.set(cacheKey, { value: payload.response, expiresAt: now() + cacheTtlMs });
    return payload.response;
  }

  async function getAllFixtures() {
    const start = new Date(now());
    const end = new Date(now() + 6 * 24 * 60 * 60 * 1000);
    const response = await request('/fixtures', {
      from: utcDate(start),
      to: utcDate(end),
      timezone: 'UTC',
    });
    return response.map(normalizeFixture);
  }

  async function getMatchDetail(matchId) {
    const id = Number(matchId);
    if (!Number.isSafeInteger(id) || id < 1) {
      throw new Error('A valid API-Football fixture ID is required');
    }

    const events = await request('/fixtures/events', { fixture: id });
    return { id: String(id), events };
  }

  async function getLiveMatches() {
    const all = await getAllFixtures();
    return all.filter((match) => match.status === 'LIVE' || match.status === 'HT');
  }

  async function getUpcomingMatches(hoursAhead = 6) {
    const all = await getAllFixtures();
    const nowMs = now();
    const cutoff = nowMs + hoursAhead * 60 * 60 * 1000;
    return all.filter((match) => {
      const kickoff = new Date(match.kickoff_time).getTime();
      return match.status === 'NS' && kickoff > nowMs && kickoff < cutoff;
    }).sort((a, b) => new Date(a.kickoff_time) - new Date(b.kickoff_time));
  }

  async function getFixtureSchedule() {
    const all = await getAllFixtures();
    return all.filter((match) => match.status === 'NS')
      .sort((a, b) => new Date(a.kickoff_time) - new Date(b.kickoff_time));
  }

  async function searchMatch(query) {
    const all = await getAllFixtures();
    const normalizedQuery = query.toLowerCase();
    return all.filter((match) => (
      match.status !== 'FT'
      && (
        match.home_team.name.toLowerCase().includes(normalizedQuery)
        || match.away_team.name.toLowerCase().includes(normalizedQuery)
      )
    )).sort((a, b) => new Date(a.kickoff_time) - new Date(b.kickoff_time));
  }

  return {
    getAllFixtures,
    getMatchDetail,
    getLiveMatches,
    getUpcomingMatches,
    getFixtureSchedule,
    searchMatch,
  };
}

const client = createApiFootballClient();

export const {
  getAllFixtures,
  getMatchDetail,
  getLiveMatches,
  getUpcomingMatches,
  getFixtureSchedule,
  searchMatch,
} = client;
