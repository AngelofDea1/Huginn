import assert from "node:assert/strict";
import test from "node:test";
import { createWalletLink, fetchChatProfile } from "../src/profile.js";

const TOKEN = "a".repeat(48);

test("wallet linking sends platform identity only to the authenticated profile API", async () => {
  let requestUrl;
  let requestOptions;
  const link = "https://huginn.example/link?token=one-time-token";
  const result = await createWalletLink(
    "https://huginn.example",
    TOKEN,
    "telegram",
    "123456",
    async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return Response.json({ url: link });
    },
  );

  assert.equal(result, link);
  assert.equal(requestUrl.href, "https://huginn.example/api/huginn/link-challenges");
  assert.equal(requestOptions.headers.authorization, `Bearer ${TOKEN}`);
  assert.deepEqual(JSON.parse(requestOptions.body), { platform: "telegram", userId: "123456" });
});

test("profile lookup requests only the authenticated user's chat identity", async () => {
  let requestUrl;
  const profile = { linked: true, wallet: "WalletAddress", preferences: { responseStyle: "Concise" } };
  const result = await fetchChatProfile(
    "https://huginn.example",
    TOKEN,
    "discord",
    "987654",
    async (url) => {
      requestUrl = url;
      return Response.json(profile);
    },
  );

  assert.equal(requestUrl.href, "https://huginn.example/api/huginn/chat-profile?platform=discord&userId=987654");
  assert.deepEqual(result, profile);
});

test("profile client rejects malformed API origins, identities, and non-success responses", async () => {
  await assert.rejects(
    createWalletLink("https://huginn.example/path", TOKEN, "telegram", "123", async () => Response.json({ url: "x" })),
    /must be an HTTP\(S\) origin/,
  );
  await assert.rejects(
    createWalletLink("https://huginn.example", TOKEN, "telegram", "user with spaces", async () => Response.json({})),
    /Invalid chat identity/,
  );
  await assert.rejects(
    fetchChatProfile("https://huginn.example", TOKEN, "discord", "123", async () => new Response(null, { status: 503 })),
    /HTTP 503/,
  );
});
