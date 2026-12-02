import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createTelegramServer } from "../src/server.js";

const WEBHOOK_SECRET = "test-webhook-secret";
const BOT_TOKEN = "test-token";
const servers = new Set();

async function startServer(options = {}) {
  const server = createTelegramServer({
    botToken: BOT_TOKEN,
    webhookSecret: WEBHOOK_SECRET,
    logger: { error() {} },
    ...options,
  });
  servers.add(server);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  return `http://127.0.0.1:${address.port}`;
}

async function postUpdate(baseUrl, body, secret = WEBHOOK_SECRET) {
  return fetch(`${baseUrl}/telegram/webhook`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-telegram-bot-api-secret-token": secret,
    },
    body,
  });
}

afterEach(async () => {
  await Promise.all(
    [...servers].map(
      (server) =>
        new Promise((resolve) => {
          server.close(resolve);
          server.closeAllConnections();
        }),
    ),
  );
  servers.clear();
});

test("valid webhook command replies through the Bot API", async (t) => {
  const calls = [];
  const baseUrl = await startServer({
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
  });

  await t.test("wallet linking is private and uses a one-time web link", async () => {
    const calls = [];
    const baseUrl = await startServer({
      profileApiUrl: "https://huginn.example",
      internalToken: "test-internal-token-0123456789abcdef",
      fetchImpl: async (url, options) => {
        calls.push({ url: String(url), options });
        if (String(url).endsWith("/api/huginn/link-challenges")) {
          return Response.json({ url: "https://huginn.example/link?token=short-lived" });
        }
        return Response.json({ ok: true });
      },
    });

    const groupResponse = await postUpdate(
      baseUrl,
      JSON.stringify({
        message: { text: "/link", from: { id: 77 }, chat: { id: -42, type: "group" } },
      }),
    );
    assert.equal(groupResponse.status, 200);
    assert.equal(calls.length, 1);
    assert.match(JSON.parse(calls[0].options.body).text, /direct chat/);

    const directResponse = await postUpdate(
      baseUrl,
      JSON.stringify({
        message: { text: "/link", from: { id: 77 }, chat: { id: 77, type: "private" } },
      }),
    );
    assert.equal(directResponse.status, 200);
    assert.equal(calls.length, 3);
    assert.equal(calls[1].url, "https://huginn.example/api/huginn/link-challenges");
    assert.equal(calls[1].options.headers.authorization, "Bearer test-internal-token-0123456789abcdef");
    assert.match(JSON.parse(calls[2].options.body).text, /short-lived/);
  });

  await t.test("profile is never disclosed in a Telegram group", async () => {
    let profileRequested = false;
    const baseUrl = await startServer({
      profileApiUrl: "https://huginn.example",
      internalToken: "test-internal-token-0123456789abcdef",
      fetchImpl: async (url) => {
        if (String(url).includes("/api/huginn/chat-profile")) profileRequested = true;
        return Response.json({ ok: true });
      },
    });

    await postUpdate(
      baseUrl,
      JSON.stringify({
        message: { text: "/profile", from: { id: 77 }, chat: { id: -42, type: "group" } },
      }),
    );
    assert.equal(profileRequested, false);
  });

  const response = await postUpdate(
    baseUrl,
    JSON.stringify({ update_id: 1, message: { text: "/help@HuginnBot", chat: { id: -42 } } }),
  );

  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/sendMessage$/);
  const payload = JSON.parse(calls[0].options.body);
  assert.equal(payload.chat_id, -42);
  assert.match(payload.text, /Commands: \/live/);
});

test("live and market commands use the configured fixture feed", async () => {
  const calls = [];
  const baseUrl = await startServer({
    apiUrl: "https://huginn.example",
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      if (String(url).endsWith("/api/live")) {
        return {
          ok: true,
          json: async () => ({
            live: [{
              home_team: { name: "Brazil" },
              away_team: { name: "Nigeria" },
              kickoff_time: "2026-12-02T18:00:00Z",
              status: "LIVE",
              minute: 63,
              home_score: 2,
              away_score: 1,
            }],
            upcoming: [],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
  });

  const response = await postUpdate(
    baseUrl,
    JSON.stringify({ message: { text: "/live", chat: { id: 1 } } }),
  );

  assert.equal(response.status, 200);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "https://huginn.example/api/live");
  assert.equal(JSON.parse(calls[1].options.body).text, "Live now\nBrazil 2-1 Nigeria | 63'");
});

test("rejects requests without the configured Telegram webhook secret", async () => {
  let sent = false;
  const baseUrl = await startServer({
    fetchImpl: async () => {
      sent = true;
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
  });

  const response = await postUpdate(
    baseUrl,
    JSON.stringify({ message: { text: "/help", chat: { id: 1 } } }),
    "wrong-secret",
  );

  assert.equal(response.status, 401);
  assert.equal(sent, false);
});

test("ignores ordinary chat messages and rejects malformed JSON", async () => {
  let sent = false;
  const baseUrl = await startServer({
    fetchImpl: async () => {
      sent = true;
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
  });

  const ignored = await postUpdate(
    baseUrl,
    JSON.stringify({ message: { text: "hello", chat: { id: 1 } } }),
  );
  assert.equal(ignored.status, 200);
  assert.equal(sent, false);

  const malformed = await postUpdate(baseUrl, "{");
  assert.equal(malformed.status, 400);
});

test("rejects oversized webhook payloads", async () => {
  const baseUrl = await startServer();
  const response = await postUpdate(baseUrl, "x".repeat(64 * 1024 + 1));

  assert.equal(response.status, 413);
});

test("returns a retryable error when Telegram rejects the reply", async () => {
  const baseUrl = await startServer({
    fetchImpl: async () => ({
      ok: false,
      status: 503,
      json: async () => ({ ok: false }),
    }),
  });

  const response = await postUpdate(
    baseUrl,
    JSON.stringify({ message: { text: "/status", chat: { id: 1 } } }),
  );

  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "Update processing failed" });
});
