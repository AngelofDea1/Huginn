import "dotenv/config";
import { Redis } from "@upstash/redis";

const SEEDED_FIXTURES = [558812, 565882, 558502, 559609, 564770, 561979];

function normalize(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(fc|cf|sc|ac|afc|club|united|city)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function mapFixtureToTheSportsDb(
  fixtureId: number,
  footballDataKey: string,
  redis: Redis,
): Promise<{ fixtureId: number; tsdbId: string | null; match: string }> {
  const fdRes = await fetch(`https://api.football-data.org/v4/matches/${fixtureId}`, {
    headers: { "X-Auth-Token": footballDataKey },
  });
  if (!fdRes.ok) {
    throw new Error(`Football-Data ${fixtureId} failed: ${fdRes.status}`);
  }
  const fd = (await fdRes.json()) as {
    utcDate?: string;
    homeTeam?: { name?: string; shortName?: string };
    awayTeam?: { name?: string; shortName?: string };
  };

  const date = (fd.utcDate ?? "").slice(0, 10);
  const home = fd.homeTeam?.shortName || fd.homeTeam?.name || "";
  const away = fd.awayTeam?.shortName || fd.awayTeam?.name || "";
  const matchLabel = `${home} vs ${away} (${date})`;

  const tsdbKey = process.env.THESPORTSDB_API_KEY || "123";
  const tsdbRes = await fetch(
    `https://www.thesportsdb.com/api/v1/json/${tsdbKey}/eventsday.php?d=${date}&s=Soccer`,
    { headers: { "User-Agent": "Huginn/1.0" } },
  );
  if (!tsdbRes.ok) {
    throw new Error(`TheSportsDB eventsday failed: ${tsdbRes.status}`);
  }
  const tsdb = (await tsdbRes.json()) as {
    events?: Array<{ idEvent?: string; strHomeTeam?: string; strAwayTeam?: string }> | null;
  };

  const normHome = normalize(home);
  const normAway = normalize(away);
  const found = (tsdb.events ?? []).find((ev) => {
    const h = normalize(ev.strHomeTeam ?? "");
    const a = normalize(ev.strAwayTeam ?? "");
    return (h.includes(normHome) || normHome.includes(h)) && (a.includes(normAway) || normAway.includes(a));
  });

  if (!found?.idEvent) {
    return { fixtureId, tsdbId: null, match: matchLabel };
  }

  await redis.set(`huginn:fixturemap:${fixtureId}`, found.idEvent);
  return { fixtureId, tsdbId: found.idEvent, match: matchLabel };
}

async function main() {
  const footballDataKey = process.env.FOOTBALL_DATA_API_KEY;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!footballDataKey || !redisUrl || !redisToken) {
    throw new Error("Missing FOOTBALL_DATA_API_KEY, UPSTASH_REDIS_REST_URL, or UPSTASH_REDIS_REST_TOKEN");
  }

  const redis = new Redis({ url: redisUrl, token: redisToken });
  for (const id of SEEDED_FIXTURES) {
    const res = await mapFixtureToTheSportsDb(id, footballDataKey, redis);
    if (res.tsdbId) {
      console.log(`MAPPED ${res.fixtureId} -> ${res.tsdbId} (${res.match})`);
    } else {
      console.log(`UNMATCHED ${res.fixtureId} (${res.match})`);
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
