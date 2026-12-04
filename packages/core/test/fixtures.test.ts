import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchFixtureFeed, formatFixtureReply } from "../src/fixtures.js";

const payload = {
  live: [{
    id: 125,
    home_team: { name: " Brazil " },
    away_team: { name: "Nigeria" },
    kickoff_time: "2026-12-02T18:00:00Z",
    status: "LIVE",
    minute: 62,
    home_score: 2,
    away_score: 1,
  }],
  upcoming: [{
    id: "987654",
    home_team: { name: "Argentina" },
    away_team: { name: "England" },
    kickoff_time: "2026-12-03T19:00:00Z",
  }],
};

test("fetches and validates the shared live fixture feed", async () => {
  let requested;
  const feed = await fetchFixtureFeed("https://huginn.example", async (url, options) => {
    requested = { url: String(url), options };
    return { ok: true, json: async () => payload };
  });

  assert.equal(requested.url, "https://huginn.example/api/live");
  assert.equal(requested.options.headers.accept, "application/json");
  assert.equal(feed.live[0].home, "Brazil");
  assert.equal(feed.live[0].id, "125");
  assert.equal(feed.live[0].homeScore, 2);
  assert.equal(feed.upcoming[0].id, "987654");
  assert.equal(feed.upcoming[0].away, "England");
});

test("ignores fixture IDs that cannot safely identify a u64 market", async () => {
  const feed = await fetchFixtureFeed("https://huginn.example", async () => ({
    ok: true,
    json: async () => ({
      live: [],
      upcoming: [{
        id: Number.MAX_SAFE_INTEGER + 1,
        home_team: { name: "Brazil" },
        away_team: { name: "Nigeria" },
        kickoff_time: "2026-12-03T19:00:00Z",
      }],
    }),
  }));
  assert.equal(feed.upcoming[0].id, null);
});

test("rejects malformed or unavailable fixture responses", async () => {
  await assert.rejects(
    fetchFixtureFeed("https://huginn.example/path", async () => ({ ok: true, json: async () => payload })),
    /origin without a path/,
  );
  await assert.rejects(
    fetchFixtureFeed("https://huginn.example", async () => ({ ok: false, status: 503 })),
    /HTTP 503/,
  );
  await assert.rejects(
    fetchFixtureFeed("https://huginn.example", async () => ({ ok: true, json: async () => ({ live: [] }) })),
    /invalid list/,
  );
});

test("formats live matches and labels upcoming fixtures as previews", () => {
  const feed = {
    live: [{
      home: "Brazil",
      away: "Nigeria",
      status: "LIVE",
      minute: 62,
      homeScore: 2,
      awayScore: 1,
      kickoff: "2026-12-02T18:00:00.000Z",
    }],
    upcoming: [{
      home: "Argentina",
      away: "England",
      kickoff: "2026-12-03T19:00:00.000Z",
      status: "",
      minute: null,
      homeScore: null,
      awayScore: null,
    }],
  };
  assert.match(formatFixtureReply("live", feed), /Brazil 2-1 Nigeria \| 62'/);
  assert.match(formatFixtureReply("markets", feed), /Open Huginn markets/);
  assert.match(formatFixtureReply("markets", feed), /Argentina vs England/);
});
