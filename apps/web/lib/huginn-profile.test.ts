import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { test } from "node:test";
import { getAddressDecoder } from "@solana/kit";
import {
  createWalletSession,
  getWalletFromSession,
  parseProfilePreferences,
  verifyWalletLinkSignature,
} from "./huginn-profile.ts";

function createWallet() {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const der = publicKey.export({ format: "der", type: "spki" });
  const wallet = getAddressDecoder().decode(new Uint8Array(der.subarray(-32)));
  return { wallet, privateKey };
}

test("wallet-link signatures bind the exact one-time message to the wallet", () => {
  const { wallet, privateKey } = createWallet();
  const message = "Huginn wallet link\nOne-time code: test-token";
  const signature = sign(null, Buffer.from(message), privateKey).toString("base64url");

  assert.equal(verifyWalletLinkSignature(wallet, message, signature), true);
  assert.equal(verifyWalletLinkSignature(wallet, `${message}\nchanged`, signature), false);
  assert.equal(verifyWalletLinkSignature(wallet, message, "invalid"), false);
});

test("wallet sessions are signed, expire, and reject tampering", () => {
  const previousSecret = process.env.HUGINN_SESSION_SECRET;
  process.env.HUGINN_SESSION_SECRET = "test-session-secret-0123456789abcdef";
  try {
    const { wallet } = createWallet();
    const session = createWalletSession(wallet);
    const request = new Request("https://huginn.example", {
      headers: { cookie: `huginn_session=${encodeURIComponent(session.value)}` },
    });
    const tampered = new Request("https://huginn.example", {
      headers: { cookie: `huginn_session=${encodeURIComponent(`${session.value}x`)}` },
    });

    assert.equal(getWalletFromSession(request), wallet);
    assert.equal(getWalletFromSession(tampered), null);
    assert.equal(getWalletFromSession(new Request("https://huginn.example")), null);
  } finally {
    if (previousSecret === undefined) delete process.env.HUGINN_SESSION_SECRET;
    else process.env.HUGINN_SESSION_SECRET = previousSecret;
  }
});

test("profile preferences validate supported choices and bounded team names", () => {
  const valid = {
    channels: ["Telegram", "Discord"],
    teams: ["Nigeria"],
    eventTypes: ["Live match events"],
    chatScope: "Groups",
    responseStyle: "Concise",
  };
  assert.deepEqual(parseProfilePreferences(valid), valid);
  assert.equal(parseProfilePreferences({ ...valid, teams: ["x".repeat(41)] }), null);
  assert.equal(parseProfilePreferences({ ...valid, responseStyle: "Unknown" }), null);
});
