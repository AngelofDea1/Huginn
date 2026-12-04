export type Sport = 'football' | 'basketball' | 'tennis';

export type FixtureStatus =
  | 'scheduled'
  | 'live'
  | 'finished'
  | 'postponed'
  | 'cancelled';

export interface NormalizedFixture {
  id: string;
  sport: Sport;
  competition: string;
  home: string;
  away: string;
  kickoff: string; // ISO UTC
  status: FixtureStatus;
}

export interface FixtureResult {
  status: FixtureStatus;
  homeScore: number;
  awayScore: number;
  fetchedAt: number;
  provider: 'football-data' | 'api-football';
}

export interface LiveEvent {
  eventId: string;
  fixtureId: string;
  type: 'goal' | 'red_card';
  team: string;
  player?: string;
  minute: number;
}

export interface ListFixturesParams {
  sport: Sport;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export interface SportsProvider {
  readonly name: 'football-data' | 'api-football';
  listFixtures(params: ListFixturesParams): Promise<NormalizedFixture[]>;
  getResult(fixtureId: string): Promise<FixtureResult | null>;
  getLiveEvents(fixtureId: string): Promise<LiveEvent[]>;
}

export interface FixtureMapping {
  canonicalId: string;
  sport: Sport;
  home: string;
  away: string;
  kickoff: string;
  providers: {
    'football-data'?: string;
    'api-football'?: string;
  };
}

export class TokenBucket {
  private tokens: number;
  private lastRefillMs: number;
  private readonly maxTokens: number;
  private readonly refillRatePerMs: number;

  constructor(maxTokens: number, windowMs: number) {
    this.maxTokens = maxTokens;
    this.tokens = maxTokens;
    this.lastRefillMs = Date.now();
    this.refillRatePerMs = maxTokens / windowMs;
  }

  async acquire(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRefillMs;
    this.tokens = Math.min(this.maxTokens, this.tokens + elapsed * this.refillRatePerMs);
    this.lastRefillMs = now;

    if (this.tokens >= 1) {
      this.tokens -= 1;
      return;
    }

    const waitMs = Math.ceil((1 - this.tokens) / this.refillRatePerMs);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    this.tokens = 0;
    this.lastRefillMs = Date.now();
  }
}
