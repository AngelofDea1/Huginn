import {
  TokenBucket,
  type FixtureResult,
  type FixtureStatus,
  type ListFixturesParams,
  type LiveEvent,
  type NormalizedFixture,
  type SportsProvider,
} from './types.ts';

const BASE_URL = 'https://api.football-data.org/v4';
// Stay under 10 requests per minute (use 9 tokens per 60s)
const bucket = new TokenBucket(9, 60_000);

function mapStatus(status?: string): FixtureStatus {
  switch (String(status ?? '').toUpperCase()) {
    case 'IN_PLAY':
    case 'PAUSED':
    case 'LIVE':
      return 'live';
    case 'FINISHED':
      return 'finished';
    case 'POSTPONED':
      return 'postponed';
    case 'CANCELLED':
    case 'SUSPENDED':
      return 'cancelled';
    default:
      return 'scheduled';
  }
}

export class FootballDataProvider implements SportsProvider {
  readonly name = 'football-data' as const;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(apiKey = process.env.FOOTBALL_DATA_API_KEY || '', fetchImpl = fetch) {
    this.apiKey = apiKey;
    this.fetchImpl = fetchImpl;
  }

  private async request<T>(path: string): Promise<T> {
    if (!this.apiKey) {
      throw new Error('FOOTBALL_DATA_API_KEY is not configured');
    }
    await bucket.acquire();
    const res = await this.fetchImpl(`${BASE_URL}${path}`, {
      headers: { 'X-Auth-Token': this.apiKey, accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`football-data.org returned HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  async listFixtures(params: ListFixturesParams): Promise<NormalizedFixture[]> {
    if (params.sport !== 'football') return [];
    const data = await this.request<{
      matches?: Array<{
        id?: number;
        utcDate?: string;
        status?: string;
        competition?: { name?: string };
        homeTeam?: { name?: string };
        awayTeam?: { name?: string };
      }>;
    }>(`/matches?dateFrom=${params.from}&dateTo=${params.to}`);

    const out: NormalizedFixture[] = [];
    for (const m of data.matches ?? []) {
      if (!m.id || !m.utcDate) continue;
      out.push({
        id: String(m.id),
        sport: 'football',
        competition: m.competition?.name ?? 'Football',
        home: m.homeTeam?.name ?? 'Home',
        away: m.awayTeam?.name ?? 'Away',
        kickoff: new Date(m.utcDate).toISOString(),
        status: mapStatus(m.status),
      });
    }
    return out;
  }

  async getResult(fixtureId: string): Promise<FixtureResult | null> {
    const m = await this.request<{
      status?: string;
      score?: { fullTime?: { home?: number | null; away?: number | null } };
    }>(`/matches/${fixtureId}`);
    return {
      status: mapStatus(m.status),
      homeScore: Number(m.score?.fullTime?.home ?? 0),
      awayScore: Number(m.score?.fullTime?.away ?? 0),
      fetchedAt: Math.floor(Date.now() / 1000),
      provider: 'football-data',
    };
  }

  async getLiveEvents(_fixtureId: string): Promise<LiveEvent[]> {
    // football-data.org free tier does not include minute-by-minute goal/card events
    return [];
  }
}
