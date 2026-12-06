import {
  TokenBucket,
  type FixtureResult,
  type FixtureStatus,
  type ListFixturesParams,
  type LiveEvent,
  type NormalizedFixture,
  type SportsProvider,
} from './types.ts';

// 30 requests/min limit -> token bucket at 25/60s
const bucket = new TokenBucket(25, 60_000);

function mapStatus(strStatus?: string | null): FixtureStatus {
  const s = String(strStatus ?? '').toUpperCase();
  if (s === 'FT' || s === 'AET' || s === 'PEN' || s === 'MATCH FINISHED') return 'finished';
  if (s === 'PST' || s === 'POSTPONED') return 'postponed';
  if (s === 'CANC' || s === 'CANCELLED') return 'cancelled';
  if (['1H', '2H', 'HT', 'LIVE', 'IN PLAY'].includes(s)) return 'live';
  return 'scheduled';
}

export class TheSportsDbProvider implements SportsProvider {
  readonly name = 'thesportsdb' as unknown as 'api-football';
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(apiKey = process.env.THESPORTSDB_API_KEY || '123', fetchImpl = fetch) {
    this.apiKey = apiKey;
    this.fetchImpl = fetchImpl;
  }

  private async request<T>(path: string): Promise<T> {
    await bucket.acquire();
    const url = `https://www.thesportsdb.com/api/v1/json/${this.apiKey}${path}`;
    const res = await this.fetchImpl(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`TheSportsDB returned HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  async listFixtures(params: ListFixturesParams): Promise<NormalizedFixture[]> {
    if (params.sport !== 'football') return [];
    const data = await this.request<{
      events?: Array<{
        idEvent?: string;
        strLeague?: string;
        strHomeTeam?: string;
        strAwayTeam?: string;
        strTimestamp?: string;
        dateEvent?: string;
        strTime?: string;
        strStatus?: string;
      }> | null;
    }>(`/eventsday.php?d=${params.from}&s=Soccer`);

    const out: NormalizedFixture[] = [];
    for (const ev of data.events ?? []) {
      if (!ev.idEvent) continue;
      const rawDate = ev.strTimestamp ?? (ev.dateEvent ? `${ev.dateEvent}T${ev.strTime || '00:00:00'}Z` : null);
      const parsedDate = rawDate ? new Date(rawDate) : null;
      const iso = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : null;
      if (!iso) continue;
      out.push({
        id: ev.idEvent,
        sport: 'football',
        competition: ev.strLeague ?? 'Football',
        home: ev.strHomeTeam ?? 'Home',
        away: ev.strAwayTeam ?? 'Away',
        kickoff: iso,
        status: mapStatus(ev.strStatus),
      });
    }
    return out;
  }

  async getResult(fixtureId: string): Promise<FixtureResult | null> {
    const data = await this.request<{
      events?: Array<{
        strStatus?: string | null;
        intHomeScore?: string | null;
        intAwayScore?: string | null;
      }> | null;
    }>(`/lookupevent.php?id=${fixtureId}`);
    const ev = data.events?.[0];
    if (!ev) return null;
    return {
      status: mapStatus(ev.strStatus),
      homeScore: Number(ev.intHomeScore ?? 0),
      awayScore: Number(ev.intAwayScore ?? 0),
      fetchedAt: Math.floor(Date.now() / 1000),
      provider: 'thesportsdb' as unknown as 'api-football',
    };
  }

  async getLiveEvents(_fixtureId: string): Promise<LiveEvent[]> {
    return [];
  }
}
