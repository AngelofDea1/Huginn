import "dotenv/config";
import { Redis } from "@upstash/redis";

const SEEDED_FIXTURES = [558812, 565882, 558502, 559609, 564770, 561979];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function normalize(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(1\.|fc|cf|sc|ac|afc|club|united|city)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function teamsMatch(aHome: string, aAway: string, bHome: string, bAway: string): boolean {
  const h1 = normalize(aHome);
  const a1 = normalize(aAway);
  const h2 = normalize(bHome);
  const a2 = normalize(bAway);
  if (!h1 || !a1 || !h2 || !a2) return false;
  return (h1.includes(h2) || h2.includes(h1)) && (a1.includes(a2) || a2.includes(a1));
}

async function fetchFootballDataMatch(fixtureId: number, key: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://api.football-data.org/v4/matches/${fixtureId}`, {
      headers: { "X-Auth-Token": key },
    });
    if (res.status === 429) {
      await sleep(10_000 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`Football-Data ${fixtureId} failed: ${res.status}`);
    return (await res.json()) as {
      utcDate?: string;
      competition?: { name?: string; code?: string };
      homeTeam?: { name?: string; shortName?: string };
      awayTeam?: { name?: string; shortName?: string };
    };
  }
  throw new Error(`Football-Data ${fixtureId} rate-limited after retries`);
}

interface TsdbEvent {
  idEvent?: string;
  strHomeTeam?: string;
  strAwayTeam?: string;
  strStatus?: string;
  intHomeScore?: string | null;
  intAwayScore?: string | null;
}

const LEAGUE_IDS: Record<string, string> = {
  DED: "4337", // Eredivisie
  BL1: "4331", // Bundesliga
  BL2: "4331",
  SA: "4332",  // Serie A
  FL1: "4334", // Ligue 1
  PD: "4335",  // La Liga
  PL: "4328",  // Premier League
  ELC: "4329", // Championship
};

async function findInTsdb(
  tsdbKey: string,
  home: string,
  away: string,
  date: string,
  compCode: string,
): Promise<{ event: TsdbEvent | null; via: string }> {
  const headers = { "User-Agent": "Huginn/1.0" };
  const q = encodeURIComponent(`${home.replace(/\s+/g, "_")}_vs_${away.replace(/\s+/g, "_")}`);

  const searchRes = await fetch(
    `https://www.thesportsdb.com/api/v1/json/${tsdbKey}/searchevents.php?e=${q}&s=2026-2027`,
    { headers },
  );
  if (searchRes.ok) {
    const d = (await searchRes.json()) as { event?: TsdbEvent[] | null };
    const hit = (d.event ?? []).find((e) => teamsMatch(home, away, e.strHomeTeam ?? "", e.strAwayTeam ?? ""));
    if (hit?.idEvent) return { event: hit, via: "searchevents" };
  }

  const leagueId = LEAGUE_IDS[compCode];
  if (leagueId) {
    for (const ep of ["eventspastleague.php", "eventsnextleague.php"]) {
      const r = await fetch(`https://www.thesportsdb.com/api/v1/json/${tsdbKey}/${ep}?id=${leagueId}`, { headers });
      if (r.ok) {
        const d = (await r.json()) as { events?: TsdbEvent[] | null };
        const hit = (d.events ?? []).find((e) => teamsMatch(home, away, e.strHomeTeam ?? "", e.strAwayTeam ?? ""));
        if (hit?.idEvent) return { event: hit, via: ep.replace(".php", "") };
      }
    }
  }

  const dayRes = await fetch(
    `https://www.thesportsdb.com/api/v1/json/${tsdbKey}/eventsday.php?d=${date}&s=Soccer`,
    { headers },
  );
  if (dayRes.ok) {
    const d = (await dayRes.json()) as { events?: TsdbEvent[] | null };
    const hit = (d.events ?? []).find((e) => teamsMatch(home, away, e.strHomeTeam ?? "", e.strAwayTeam ?? ""));
    if (hit?.idEvent) return { event: hit, via: "eventsday" };
  }

  return { event: null, via: "none" };
}

async function main() {
  const footballDataKey = process.env.FOOTBALL_DATA_API_KEY;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const tsdbKey = process.env.THESPORTSDB_API_KEY || "123";
  if (!footballDataKey || !redisUrl || !redisToken) {
    throw new Error("Missing FOOTBALL_DATA_API_KEY, UPSTASH_REDIS_REST_URL, or UPSTASH_REDIS_REST_TOKEN");
  }

  const redis = new Redis({ url: redisUrl, token: redisToken });
  console.log("fixtureId | teams | lookup | tsdbId | status & score");
  console.log("---|---|---|---|---");

  for (let i = 0; i < SEEDED_FIXTURES.length; i++) {
    if (i > 0) await sleep(7_000);
    const id = SEEDED_FIXTURES[i]!;
    const fd = await fetchFootballDataMatch(id, footballDataKey);
    const date = (fd.utcDate ?? "").slice(0, 10);
    const home = fd.homeTeam?.shortName || fd.homeTeam?.name || "";
    const away = fd.awayTeam?.shortName || fd.awayTeam?.name || "";
    const compCode = fd.competition?.code || "";

    const { event, via } = await findInTsdb(tsdbKey, home, away, date, compCode);
    if (!event?.idEvent) {
      console.log(`${id} | ${home} vs ${away} | none | - | UNMATCHED`);
      continue;
    }

    await redis.set(`huginn:fixturemap:${id}`, event.idEvent);
    const lookupRes = await fetch(
      `https://www.thesportsdb.com/api/v1/json/${tsdbKey}/lookupevent.php?id=${event.idEvent}`,
      { headers: { "User-Agent": "Huginn/1.0" } },
    );
    const lookupJson = lookupRes.ok
      ? ((await lookupRes.json()) as { events?: TsdbEvent[] | null })
      : { events: null };
    const ev = lookupJson.events?.[0] ?? event;
    const score = `${ev.intHomeScore ?? "?"}-${ev.intAwayScore ?? "?"}`;
    console.log(`${id} | ${home} vs ${away} | ${via} | ${event.idEvent} | ${ev.strStatus ?? "unknown"} (${score})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
