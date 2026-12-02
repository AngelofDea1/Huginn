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

test("valid webhook command replies through the Bot API", async () => {
  const calls = [];
  const baseUrl = await startServer({
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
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
  assert.match(payload.text, /Betting is not enabled/);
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
