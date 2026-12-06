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

test("claim command lists claimable wins as buttons and claim button submits to relayer", async () => {
  const prevRelayerUrl = process.env.RELAYER_URL;
  process.env.RELAYER_URL = "https://relayer.example.test";
  try {
    const deferredEdits = [];
    const relayerCalls = [];
    const fetchImpl = async (url, options = {}) => {
      const target = String(url);
      if (target.startsWith("https://relayer.example.test/positions")) {
        relayerCalls.push({ url: target, method: options.method ?? "GET" });
        return {
          ok: true,
          json: async () => ({
            positions: [
              { marketId: "42", title: "Arsenal vs Chelsea", outcome: "HOME", amountUsdc: "10", status: "Won" },
              { marketId: "43", title: "Real Madrid vs Barca", outcome: "AWAY", amountUsdc: "5", status: "Open" },
            ],
          }),
        };
      }
      if (target === "https://relayer.example.test/claim") {
        relayerCalls.push({ url: target, method: options.method, body: JSON.parse(options.body) });
        return {
          ok: true,
          json: async () => ({
            claimedUsdc: 18.5,
            message: "Claimed 18.50 USDC to your vault.",
            signature: "5sigTest123",
          }),
        };
      }
      if (target.startsWith("https://discord.com/api/v10/webhooks/")) {
        deferredEdits.push({ url: target, body: JSON.parse(options.body) });
        return { ok: true, status: 200 };
      }
      throw new Error(`Unexpected fetch: ${target}`);
    };

    const baseUrl = await startServer({
      apiUrl: "https://huginn.example.test",
      internalToken: "secret-token",
      fetchImpl,
    });

    const slashBody = JSON.stringify({
      type: 2,
      application_id: "123456789",
      token: "claim-slash-token",
      user: { id: "user-123" },
      data: { name: "claim" },
    });
    const slashRes = await postInteraction(baseUrl, slashBody);
    assert.equal(slashRes.status, 200);
    assert.deepEqual(await slashRes.json(), { type: 5, data: { flags: 64 } });

    await new Promise((resolve) => setTimeout(resolve, 25));
    assert.equal(deferredEdits.length, 1);
    assert.equal(deferredEdits[0].body.content, "Select a match to claim:");
    assert.equal(deferredEdits[0].body.components.length, 1);
    assert.equal(deferredEdits[0].body.components[0].components[0].custom_id, "claim:42:0");
    assert.match(deferredEdits[0].body.components[0].components[0].label, /Arsenal vs Chelsea/);

    const buttonBody = JSON.stringify({
      type: 3,
      application_id: "123456789",
      token: "claim-button-token",
      user: { id: "user-123" },
      data: { custom_id: "claim:42:0" },
    });
    const buttonRes = await postInteraction(baseUrl, buttonBody);
    assert.equal(buttonRes.status, 200);
    assert.deepEqual(await buttonRes.json(), { type: 5, data: { flags: 64 } });

    await new Promise((resolve) => setTimeout(resolve, 25));
    assert.equal(deferredEdits.length, 2);
    assert.match(deferredEdits[1].body.content, /Claimed 18\.50 USDC to your vault\./);
    assert.match(deferredEdits[1].body.content, /5sigTest123/);
    assert.deepEqual(relayerCalls[1], {
      url: "https://relayer.example.test/claim",
      method: "POST",
      body: { platform: "discord", platformUserId: "user-123", marketId: "42" },
    });
  } finally {
    if (prevRelayerUrl === undefined) {
      delete process.env.RELAYER_URL;
    } else {
      process.env.RELAYER_URL = prevRelayerUrl;
    }
  }
});
