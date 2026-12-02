const FIXTURE_TIMEOUT_MS = 2_500;
const MAX_FIXTURES = 5;

function readName(value, field) {
  const name = value?.name;
  if (typeof name !== "string" || !name.trim()) {
    throw new Error(`Live fixture response is missing ${field}`);
  }
  return name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);
}

function readScore(value) {
  if (value == null || value === "") return null;
  const score = Number(value);
  if (!Number.isSafeInteger(score) || score < 0) {
    throw new Error("Live fixture response contains an invalid score");
  }
  return score;
}

function readFixtureId(value) {
  const rawId = value?.id;
  if (
    (typeof rawId !== "number" && typeof rawId !== "string") ||
    (typeof rawId === "number" && !Number.isSafeInteger(rawId)) ||
    !/^\d+$/.test(String(rawId)) ||
    BigInt(rawId) < 1n ||
    BigInt(rawId) > 18_446_744_073_709_551_615n
  ) {
    return null;
  }
  return String(rawId);
}

function readFixture(value, isLive) {
  if (!value || typeof value !== "object") {
    throw new Error("Live fixture response contains an invalid fixture");
  }

  const kickoff = new Date(value.kickoff_time);
  if (!Number.isFinite(kickoff.getTime())) {
    throw new Error("Live fixture response contains an invalid kickoff time");
  }

  return {
    id: readFixtureId(value),
    home: readName(value.home_team, "home team"),
    away: readName(value.away_team, "away team"),
    kickoff: kickoff.toISOString(),
    status: typeof value.status === "string" ? value.status.slice(0, 20) : "",
    minute: value.minute == null ? null : readScore(value.minute),
    homeScore: isLive ? readScore(value.home_score) : null,
    awayScore: isLive ? readScore(value.away_score) : null,
  };
}

function readFixtures(value, isLive) {
  if (!Array.isArray(value)) {
    throw new Error("Live fixture response has an invalid list");
  }
  return value.map((fixture) => readFixture(fixture, isLive));
}

export async function fetchFixtureFeed(apiUrl, fetchImpl = fetch) {
  if (!apiUrl) throw new Error("HUGINN_API_URL is not configured");

  const base = new URL(apiUrl);
  if (
    !["http:", "https:"].includes(base.protocol) ||
    base.pathname !== "/" ||
    base.search ||
    base.hash ||
    base.username ||
    base.password
  ) {
    throw new Error("HUGINN_API_URL must be an HTTP(S) origin without a path");
  }

  const response = await fetchImpl(new URL("/api/live", base.origin), {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(FIXTURE_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Live fixture service returned HTTP ${response.status}`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Live fixture service returned invalid JSON");
  }

  if (!payload || typeof payload !== "object") {
    throw new Error("Live fixture service returned an invalid response");
  }

  return {
    live: readFixtures(payload.live, true),
    upcoming: readFixtures(payload.upcoming, false),
  };
}

function formatKickoff(value) {
  return `${new Date(value).toLocaleString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })} UTC`;
}

function formatUpcoming(fixtures) {
  if (fixtures.length === 0) return "No upcoming fixtures are available.";
  return fixtures
    .slice(0, MAX_FIXTURES)
    .map((fixture) => `${fixture.home} vs ${fixture.away} | ${formatKickoff(fixture.kickoff)}`)
    .join("\n");
}

export function formatFixtureReply(command, feed) {
  if (command === "markets") {
    return `Huginn prediction markets are not open yet. Upcoming fixtures are preview only.\n\n${formatUpcoming(feed.upcoming)}`;
  }

  if (command === "schedule") {
    return `Upcoming fixtures\n${formatUpcoming(feed.upcoming)}`;
  }

  const live = feed.live.slice(0, MAX_FIXTURES).map((fixture) => {
    const score = `${fixture.homeScore ?? 0}-${fixture.awayScore ?? 0}`;
    const time = fixture.status === "HT" ? "Half-time" : fixture.minute == null ? "Live" : `${fixture.minute}'`;
    return `${fixture.home} ${score} ${fixture.away} | ${time}`;
  });
  const upcoming = feed.upcoming.slice(0, 3).map((fixture) => {
    return `${fixture.home} vs ${fixture.away} | ${formatKickoff(fixture.kickoff)}`;
  });

  if (live.length === 0 && upcoming.length === 0) {
    return "No live or upcoming fixtures were found.";
  }

  return [
    live.length > 0 ? `Live now\n${live.join("\n")}` : "",
    upcoming.length > 0 ? `Upcoming\n${upcoming.join("\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}
