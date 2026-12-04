export type Fixture = {
  id: string;
  home: string;
  away: string;
  kickoff: string;
  status: string;
  minute: number | null;
  homeScore: number | null;
  awayScore: number | null;
};

export type FixtureFeed = { live: Fixture[]; upcoming: Fixture[] };

type ApiFootballItem = {
  fixture?: { id?: number; date?: string; status?: { short?: string; elapsed?: number | null } };
  teams?: { home?: { name?: string }; away?: { name?: string } };
  goals?: { home?: number | null; away?: number | null };
};

const BASE = "https://v3.football.api-sports.io/fixtures";
const LIVE_STATUSES = new Set(["1H", "2H", "HT", "ET", "BT", "P", "LIVE"]);

function apiKey() {
  return process.env.FOOTBALL_DATA_API_KEY || process.env.API_FOOTBALL_API_KEY || process.env.API_FOOTBALL_KEY || "";
}

function toFixture(item: ApiFootballItem): Fixture | null {
  const id = Number(item.fixture?.id);
  const kickoff = item.fixture?.date ? Date.parse(item.fixture.date) : NaN;
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isFinite(kickoff)) return null;
  return {
    id: String(id),
    home: item.teams?.home?.name ?? "Home",
    away: item.teams?.away?.name ?? "Away",
    kickoff: new Date(kickoff).toISOString(),
    status: String(item.fixture?.status?.short ?? "NS").toUpperCase(),
    minute: item.fixture?.status?.elapsed ?? null,
    homeScore: item.goals?.home ?? null,
    awayScore: item.goals?.away ?? null,
  };
}

async function request(url: URL, revalidate: number): Promise<ApiFootballItem[]> {
  const res = await fetch(url, {
    headers: { "x-apisports-key": apiKey(), accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`Fixture provider returned HTTP ${res.status}`);
  const payload = (await res.json()) as { response?: ApiFootballItem[] };
  return Array.isArray(payload.response) ? payload.response : [];
}

export function fixturesConfigured() {
  return Boolean(apiKey());
}

export async function getFixtureFeed(): Promise<FixtureFeed> {
  const fdKey = process.env.FOOTBALL_DATA_API_KEY || "";
  if (fdKey) {
    const from = new Date().toISOString().slice(0, 10);
    const to = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const res = await fetch(`https://api.football-data.org/v4/matches?dateFrom=${from}&dateTo=${to}`, {
      headers: { "X-Auth-Token": fdKey, accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        matches?: Array<{
          id?: number;
          utcDate?: string;
          status?: string;
          homeTeam?: { name?: string };
          awayTeam?: { name?: string };
          score?: { fullTime?: { home?: number | null; away?: number | null } };
        }>;
      };
      const all: Fixture[] = (data.matches ?? [])
        .filter((m) => m.id && m.utcDate)
        .map((m) => ({
          id: String(m.id),
          home: m.homeTeam?.name ?? "Home",
          away: m.awayTeam?.name ?? "Away",
          kickoff: new Date(m.utcDate!).toISOString(),
          status: String(m.status ?? "SCHEDULED").toUpperCase(),
          minute: null,
          homeScore: m.score?.fullTime?.home ?? null,
          awayScore: m.score?.fullTime?.away ?? null,
        }));
      const live = all.filter((f) => f.status === "IN_PLAY" || f.status === "PAUSED" || f.status === "LIVE").slice(0, 24);
      const now = Date.now();
      const upcoming = all
        .filter((f) => (f.status === "SCHEDULED" || f.status === "TIMED") && Date.parse(f.kickoff) > now)
        .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))
        .slice(0, 40);
      return { live, upcoming };
    }
  }

  if (!apiKey()) throw new Error("Fixture provider key is not configured");

  const liveUrl = new URL(BASE);
  liveUrl.searchParams.set("live", "all");

  const from = new Date();
  const to = new Date(from.getTime() + 3 * 24 * 60 * 60 * 1000);
  const upcomingUrl = new URL(BASE);
  upcomingUrl.searchParams.set("from", from.toISOString().slice(0, 10));
  upcomingUrl.searchParams.set("to", to.toISOString().slice(0, 10));
  upcomingUrl.searchParams.set("timezone", "UTC");

  const [liveItems, upcomingItems] = await Promise.all([
    request(liveUrl, 120),
    request(upcomingUrl, 1800),
  ]);

  const live = liveItems
    .map(toFixture)
    .filter((f): f is Fixture => f !== null && LIVE_STATUSES.has(f.status))
    .slice(0, 24);

  const now = Date.now();
  const upcoming = upcomingItems
    .map(toFixture)
    .filter((f): f is Fixture => f !== null && f.status === "NS" && Date.parse(f.kickoff) > now)
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))
    .slice(0, 40);

  return { live, upcoming };
}

/** Shape consumed by the Telegram and Discord adapters (@huginn/core/fixtures). */
export function toBotFeed(feed: FixtureFeed) {
  const map = (f: Fixture) => ({
    id: Number(f.id),
    home_team: { name: f.home },
    away_team: { name: f.away },
    kickoff_time: f.kickoff,
    status: f.status,
    minute: f.minute,
    home_score: f.homeScore,
    away_score: f.awayScore,
  });
  return { live: feed.live.map(map), upcoming: feed.upcoming.map(map) };
}
