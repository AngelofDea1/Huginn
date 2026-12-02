import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { afterEach, test } from "node:test";
import { DISCORD_COMMANDS } from "../src/commands.js";
import { createDiscordServer } from "../src/server.js";
import { registerDiscordCommands } from "../scripts/register-commands.js";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const publicKeyHex = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex");
const servers = new Set();

async function startServer(options = {}) {
  const server = createDiscordServer({
    publicKey: publicKeyHex,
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

function makeRequest(body, timestamp = String(Math.floor(Date.now() / 1000)), signatureKey = privateKey) {
  const signature = sign(null, Buffer.from(`${timestamp}${body}`), signatureKey).toString("hex");
  return {
    "content-type": "application/json",
    "x-signature-timestamp": timestamp,
    "x-signature-ed25519": signature,
  };
}

async function postInteraction(baseUrl, body, timestamp, signatureKey) {
  return fetch(`${baseUrl}/discord/interactions`, {
    method: "POST",
    headers: makeRequest(body, timestamp, signatureKey),
    body,
  });
}

afterEach(async () => {
  await Promise.all(
    [...servers].map((server) => new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    })),
  );
  servers.clear();
});

test("Discord ping is answered only after validating the request signature", async () => {
  const baseUrl = await startServer();
  const body = JSON.stringify({ type: 1 });
  const response = await postInteraction(baseUrl, body);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { type: 1 });
});

test("rejects altered signatures and stale timestamps", async () => {
  const baseUrl = await startServer();
  const body = JSON.stringify({ type: 1 });
  const invalidKey = generateKeyPairSync("ed25519").privateKey;
  const altered = await postInteraction(baseUrl, body, undefined, invalidKey);
  const staleTimestamp = String(Math.floor(Date.now() / 1000) - 600);
  const stale = await postInteraction(baseUrl, body, staleTimestamp);

  assert.equal(altered.status, 401);
  assert.equal(stale.status, 401);
});

test("live command defers within Discord's response window and edits the reply", async () => {
  let resolveEdit;
  const edited = new Promise((resolve) => {
    resolveEdit = resolve;
  });
  const baseUrl = await startServer({
    apiUrl: "https://huginn.example",
    fetchImpl: async (url, options) => {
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

      resolveEdit(JSON.parse(options.body));
      return { ok: true, status: 200 };
    },
  });
  const body = JSON.stringify({
    type: 2,
    application_id: "123456789",
    token: "interaction-token",
    data: { name: "live" },
  });

  const response = await postInteraction(baseUrl, body);
  assert.deepEqual(await response.json(), { type: 5 });

  const editedBody = await edited;
  assert.equal(editedBody.content, "Live now\nBrazil 2-1 Nigeria | 63'");
  assert.deepEqual(editedBody.allowed_mentions, { parse: [] });
});

test("commands clearly disclose the pilot limits", async () => {
  const baseUrl = await startServer();
  const body = JSON.stringify({ type: 2, data: { name: "bet" } });
  const response = await postInteraction(baseUrl, body);
  const result = await response.json();

  assert.equal(result.type, 4);
  assert.match(result.data.content, /Huginn website/);
  assert.equal(result.data.flags, 64);
  assert.equal(result.data.allowed_mentions.parse.length, 0);
});

test("wallet linking defers privately and returns a one-time link", async () => {
  let edited;
  const baseUrl = await startServer({
    profileApiUrl: "https://huginn.example",
    internalToken: "test-internal-token-0123456789abcdef",
    fetchImpl: async (url, options) => {
      if (String(url).endsWith("/api/huginn/link-challenges")) {
        assert.equal(options.headers.authorization, "Bearer test-internal-token-0123456789abcdef");
        return Response.json({ url: "https://huginn.example/link?token=one-time" });
      }
      edited = JSON.parse(options.body);
      return { ok: true, status: 200 };
    },
  });
  const body = JSON.stringify({
    type: 2,
    application_id: "123456789",
    token: "interaction-token",
    member: { user: { id: "987654321" } },
    data: { name: "link" },
  });

  const response = await postInteraction(baseUrl, body);
  assert.deepEqual(await response.json(), { type: 5, data: { flags: 64 } });
  while (!edited) await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(edited.content, /one-time/);
});

test("registers global commands with server and direct-message contexts", async () => {
  let call;
  await registerDiscordCommands({
    applicationId: "123456789",
    botToken: "test-token",
    fetchImpl: async (url, options) => {
      call = { url: String(url), options };
      return { ok: true, json: async () => [] };
    },
  });

  assert.equal(call.url, "https://discord.com/api/v10/applications/123456789/commands");
  assert.equal(call.options.method, "PUT");
  assert.equal(call.options.headers.authorization, "Bot test-token");
  assert.ok(DISCORD_COMMANDS.some((command) => command.name === "live"));
  assert.ok(DISCORD_COMMANDS.every((command) => command.contexts.includes(0) && command.contexts.includes(1)));
});

test("command registration rejects invalid credentials and surfaces API failures", async () => {
  await assert.rejects(
    registerDiscordCommands({ applicationId: "not-an-id", botToken: "test-token" }),
    /application ID/,
  );
  await assert.rejects(
    registerDiscordCommands({
      applicationId: "123456789",
      botToken: "test-token",
      fetchImpl: async () => ({ ok: false, status: 401 }),
    }),
    /HTTP 401/,
  );
});
