import {
  type FixtureResult,
  type FixtureStatus,
  type ListFixturesParams,
  type LiveEvent,
  type NormalizedFixture,
  type SportsProvider,
} from './types.ts';

const BASE_URL = 'https://v3.football.api-sports.io';

function mapStatus(short?: string): FixtureStatus {
  const s = String(short ?? '').toUpperCase();
  if (['1H', '2H', 'HT', 'ET', 'BT', 'P', 'LIVE'].includes(s)) return 'live';
  if (['FT', 'AET', 'PEN'].includes(s)) return 'finished';
  if (['PST', 'SUSP', 'INT'].includes(s)) return 'postponed';
  if (['CANC', 'ABD', 'AWD', 'WO'].includes(s)) return 'cancelled';
  return 'scheduled';
}

export class ApiFootballProvider implements SportsProvider {
  readonly name = 'api-football' as const;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(
    apiKey = process.env.API_FOOTBALL_API_KEY || process.env.API_FOOTBALL_KEY || '',
    fetchImpl = fetch
  ) {
    this.apiKey = apiKey;
    this.fetchImpl = fetchImpl;
  }

  private async request<T>(path: string): Promise<T> {
    if (!this.apiKey) {
      throw new Error('API_FOOTBALL_API_KEY is not configured');
    }
    const res = await this.fetchImpl(`${BASE_URL}${path}`, {
      headers: { 'x-apisports-key': this.apiKey, accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`API-Football returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as { errors?: Record<string, string> } & T;
    if (json.errors && Object.keys(json.errors).length > 0) {
      throw new Error(`API-Football error: ${JSON.stringify(json.errors)}`);
    }
    return json;
  }

  async listFixtures(params: ListFixturesParams): Promise<NormalizedFixture[]> {
    if (params.sport !== 'football') return [];
    const data = await this.request<{
      response?: Array<{
        fixture?: { id?: number; date?: string; status?: { short?: string } };
        league?: { name?: string };
        teams?: { home?: { name?: string }; away?: { name?: string } };
      }>;
    }>(`/fixtures?from=${params.from}&to=${params.to}&timezone=UTC`);

    const out: NormalizedFixture[] = [];
    for (const item of data.response ?? []) {
      const id = item.fixture?.id;
      const date = item.fixture?.date;
      if (!id || !date) continue;
      out.push({
        id: String(id),
        sport: 'football',
        competition: item.league?.name ?? 'Football',
        home: item.teams?.home?.name ?? 'Home',
        away: item.teams?.away?.name ?? 'Away',
        kickoff: new Date(date).toISOString(),
        status: mapStatus(item.fixture?.status?.short),
      });
    }
    return out;
  }

  async getResult(fixtureId: string): Promise<FixtureResult | null> {
    const data = await this.request<{
      response?: Array<{
        fixture?: { status?: { short?: string } };
        goals?: { home?: number | null; away?: number | null };
      }>;
    }>(`/fixtures?id=${fixtureId}`);
    const item = data.response?.[0];
    if (!item) return null;
    return {
      status: mapStatus(item.fixture?.status?.short),
      homeScore: Number(item.goals?.home ?? 0),
      awayScore: Number(item.goals?.away ?? 0),
      fetchedAt: Math.floor(Date.now() / 1000),
      provider: 'api-football',
    };
  }

  async getLiveEvents(fixtureId: string): Promise<LiveEvent[]> {
    const data = await this.request<{
      response?: Array<{
        time?: { elapsed?: number | null };
        team?: { name?: string };
        player?: { name?: string };
        type?: string;
        detail?: string;
      }>;
    }>(`/fixtures/events?fixture=${fixtureId}`);

    const out: LiveEvent[] = [];
    for (const ev of data.response ?? []) {
      const type = String(ev.type ?? '').toLowerCase();
      const detail = String(ev.detail ?? '').toLowerCase();
      const minute = Number(ev.time?.elapsed ?? 0);
      const team = ev.team?.name ?? 'Unknown';
      const player = ev.player?.name ?? '';

      if (type === 'goal') {
        out.push({
          eventId: `af:${fixtureId}:goal:${minute}:${team}:${player}`,
          fixtureId,
          type: 'goal',
          team,
          player: player || undefined,
          minute,
        });
      } else if (type === 'card' && detail.includes('red')) {
        out.push({
          eventId: `af:${fixtureId}:red:${minute}:${team}:${player}`,
          fixtureId,
          type: 'red_card',
          team,
          player: player || undefined,
          minute,
        });
      }
    }
    return out;
  }
}
