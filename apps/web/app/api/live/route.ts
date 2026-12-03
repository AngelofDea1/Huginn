export const runtime = "nodejs";

interface ApiFootballFixture {
  fixture?: {
    id?: number;
    date?: string;
    status?: { short?: string; elapsed?: number | null };
  };
  teams?: {
    home?: { name?: string };
    away?: { name?: string };
  };
  goals?: { home?: number | null; away?: number | null };
}

const LIVE_STATUSES = new Set(["1H", "2H", "HT", "ET", "BT", "P", "LIVE"]);

export async function GET() {
  const apiKey = process.env.API_FOOTBALL_API_KEY || process.env.API_FOOTBALL_KEY;
  if (!apiKey) {
    return Response.json(
      { live: [], upcoming: [] },
      { headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const now = new Date();
    const end = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000);
    const url = new URL("https://v3.football.api-sports.io/fixtures");
    url.searchParams.set("from", now.toISOString().slice(0, 10));
    url.searchParams.set("to", end.toISOString().slice(0, 10));
    url.searchParams.set("timezone", "UTC");

    const res = await fetch(url, {
      headers: { "x-apisports-key": apiKey, accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 1800 },
    });
    if (!res.ok) {
      return Response.json(
        { live: [], upcoming: [] },
        { headers: { "cache-control": "no-store" } },
      );
    }

    const payload = (await res.json()) as { response?: ApiFootballFixture[] };
    const items = Array.isArray(payload.response) ? payload.response : [];

    const live = [];
    const upcoming = [];
    for (const item of items) {
      const id = Number(item.fixture?.id);
      if (!Number.isSafeInteger(id) || id < 1) continue;
      const status = String(item.fixture?.status?.short ?? "NS").toUpperCase();
      const kickoff = item.fixture?.date ? Math.floor(Date.parse(item.fixture.date) / 1000) : 0;
      const entry = {
        id,
        home: item.teams?.home?.name ?? "Home",
        away: item.teams?.away?.name ?? "Away",
        homeScore: item.goals?.home ?? 0,
        awayScore: item.goals?.away ?? 0,
        minute: item.fixture?.status?.elapsed ?? 0,
        kickoff,
        status,
      };
      if (LIVE_STATUSES.has(status)) {
        live.push(entry);
      } else if (status === "NS") {
        upcoming.push(entry);
      }
    }

    return Response.json(
      { live, upcoming: upcoming.slice(0, 30) },
      { headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json(
      { live: [], upcoming: [] },
      { headers: { "cache-control": "no-store" } },
    );
  }
}
