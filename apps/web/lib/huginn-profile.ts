import { Redis } from "@upstash/redis";
import { createHmac, randomBytes, timingSafeEqual, verify, createPublicKey } from "node:crypto";
import { address, getAddressEncoder } from "@solana/kit";

export const profileDefaults = {
  channels: [],
  teams: ["All matches"],
  eventTypes: ["Live match events", "Market resolution"],
  chatScope: "Both",
  responseStyle: "Balanced",
} as const;

export type ProfilePreferences = {
  channels: Array<"Telegram" | "Discord" | "WhatsApp">;
  teams: string[];
  eventTypes: Array<"Market status changes" | "Live match events" | "Market resolution">;
  chatScope: "Direct messages" | "Groups" | "Both";
  responseStyle: "Concise" | "Balanced" | "Detailed";
};

export type ChatPlatform = "telegram" | "discord" | "web";

type LinkChallenge = {
  platform: ChatPlatform;
  userId: string;
  domain: string;
  expiresAt: number;
};

export class ProfileServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const LINK_TTL_SECONDS = 10 * 60;
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const COMPLETE_LINK_SCRIPT = `
local value = redis.call("GET", KEYS[1])
if not value then return "missing" end
local challenge = cjson.decode(value)
if challenge.platform ~= ARGV[1] or challenge.userId ~= ARGV[2] then return "identity-mismatch" end
if tonumber(challenge.expiresAt) <= tonumber(ARGV[4]) then
  redis.call("DEL", KEYS[1])
  return "expired"
end
local current = redis.call("GET", KEYS[2])
if current and current ~= ARGV[3] then return "identity-conflict" end
redis.call("SET", KEYS[2], ARGV[3])
redis.call("SADD", KEYS[3], KEYS[2])
redis.call("SET", KEYS[4], ARGV[5], "NX")
redis.call("DEL", KEYS[1])
return "linked"
`;

let redisClient: Redis | undefined;
let completeLinkScript: ReturnType<typeof createCompleteLinkScript> | undefined;

function getRedis(): Redis {
  if (!redisClient) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) {
      throw new ProfileServiceError(503, "Persistent profile storage is not configured.");
    }
    redisClient = new Redis({ url, token });
  }
  return redisClient;
}

function createCompleteLinkScript() {
  return getRedis().createScript<string>(COMPLETE_LINK_SCRIPT);
}

function getCompleteLinkScript() {
  if (!completeLinkScript) {
    completeLinkScript = createCompleteLinkScript();
  }
  return completeLinkScript;
}

function getSecret(name: string, minimumLength = 32): string {
  const value = process.env[name];
  if (!value || value.length < minimumLength) {
    throw new ProfileServiceError(503, `${name} is not configured correctly.`);
  }
  return value;
}

function validatePlatform(value: unknown): value is ChatPlatform {
  return value === "telegram" || value === "discord" || value === "web";
}

function validateUserId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function validateWallet(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    return getAddressEncoder().encode(address(value)).length === 32;
  } catch {
    return false;
  }
}

function getWebDomain() {
  const configuredUrl = process.env.HUGINN_WEB_URL;
  if (!configuredUrl) throw new ProfileServiceError(503, "HUGINN_WEB_URL is not configured.");
  let url: URL;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw new ProfileServiceError(503, "HUGINN_WEB_URL is not a valid URL.");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password ||
    (process.env.NODE_ENV === "production" && url.protocol !== "https:")
  ) {
    throw new ProfileServiceError(503, "HUGINN_WEB_URL must be an HTTPS origin in production.");
  }
  return url.host;
}

export function parseProfilePreferences(value: unknown): ProfilePreferences | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const channels = ["Telegram", "Discord", "WhatsApp"];
  const eventTypes = ["Market status changes", "Live match events", "Market resolution"];
  const scopes = ["Direct messages", "Groups", "Both"];
  const responseStyles = ["Concise", "Balanced", "Detailed"];

  if (
    !Array.isArray(input.channels) ||
    input.channels.length > channels.length ||
    !input.channels.every((item) => channels.includes(item as string)) ||
    !Array.isArray(input.teams) ||
    input.teams.length > 20 ||
    !input.teams.every((item) => typeof item === "string" && item.trim().length > 0 && item.length <= 40) ||
    !Array.isArray(input.eventTypes) ||
    input.eventTypes.length > eventTypes.length ||
    !input.eventTypes.every((item) => eventTypes.includes(item as string)) ||
    !scopes.includes(input.chatScope as string) ||
    !responseStyles.includes(input.responseStyle as string)
  ) {
    return null;
  }

  return {
    channels: input.channels as ProfilePreferences["channels"],
    teams: input.teams as string[],
    eventTypes: input.eventTypes as ProfilePreferences["eventTypes"],
    chatScope: input.chatScope as ProfilePreferences["chatScope"],
    responseStyle: input.responseStyle as ProfilePreferences["responseStyle"],
  };
}

function identityKey(platform: ChatPlatform, userId: string) {
  return `huginn:profile:identity:${platform}:${userId}`;
}

function profileKey(wallet: string) {
  return `huginn:profile:wallet:${wallet}`;
}

function challengeKey(token: string) {
  return `huginn:profile:challenge:${token}`;
}

function linkMessage(challenge: LinkChallenge, token: string) {
  const platformLabel = challenge.platform === "web" ? "web account" : `${challenge.platform} account`;
  return [
    "Huginn wallet link",
    `Domain: ${challenge.domain}`,
    `Purpose: link this wallet to your ${platformLabel}.`,
    `One-time code: ${token}`,
    `Expires: ${new Date(challenge.expiresAt).toISOString()}`,
    "This is a message signature only. It does not send a transaction or move funds.",
  ].join("\n");
}

export async function createLinkChallenge(
  platform: ChatPlatform,
  userId: string,
): Promise<{ token: string; message: string; expiresAt: number }> {
  if (!validatePlatform(platform) || !validateUserId(userId)) {
    throw new ProfileServiceError(400, "Invalid chat identity.");
  }

  const token = randomBytes(32).toString("base64url");
  const challenge = {
    platform,
    userId,
    domain: getWebDomain(),
    expiresAt: Date.now() + LINK_TTL_SECONDS * 1000,
  };
  await getRedis().set(challengeKey(token), JSON.stringify(challenge), { ex: LINK_TTL_SECONDS });
  return { token, message: linkMessage(challenge, token), expiresAt: challenge.expiresAt };
}

export async function readLinkChallenge(token: string) {
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) {
    throw new ProfileServiceError(404, "This wallet-link request is invalid or expired.");
  }
  const challenge = await getRedis().get<LinkChallenge>(challengeKey(token));
  if (
    !challenge ||
    !validatePlatform(challenge.platform) ||
    !validateUserId(challenge.userId) ||
    typeof challenge.domain !== "string" ||
    challenge.expiresAt <= Date.now()
  ) {
    throw new ProfileServiceError(404, "This wallet-link request is invalid or expired.");
  }
  return { message: linkMessage(challenge, token), expiresAt: challenge.expiresAt };
}

export function verifyWalletLinkSignature(wallet: string, message: string, signature: string) {
  if (!/^[A-Za-z0-9_-]{86}$/.test(signature)) return false;
  const publicKeyBytes = getAddressEncoder().encode(address(wallet));
  const publicKey = createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyBytes)]),
    format: "der",
    type: "spki",
  });

  try {
    return verify(null, Buffer.from(message, "utf8"), publicKey, Buffer.from(signature, "base64url"));
  } catch {
    return false;
  }
}

export async function completeWalletLink(token: string, walletValue: unknown, signature: unknown) {
  if (!/^[A-Za-z0-9_-]{40,64}$/.test(token) || !validateWallet(walletValue)) {
    throw new ProfileServiceError(400, "Invalid wallet-link request.");
  }
  if (typeof signature !== "string" || !/^[A-Za-z0-9_-]{86}$/.test(signature)) {
    throw new ProfileServiceError(400, "Invalid wallet signature.");
  }

  const tokenKey = challengeKey(token);
  const redis = getRedis();
  const challenge = await redis.get<LinkChallenge>(tokenKey);
  if (
    !challenge ||
    !validatePlatform(challenge.platform) ||
    !validateUserId(challenge.userId) ||
    typeof challenge.domain !== "string" ||
    challenge.expiresAt <= Date.now()
  ) {
    throw new ProfileServiceError(404, "This wallet-link request is invalid or expired.");
  }

  const wallet = address(walletValue);
  const message = linkMessage(challenge, token);
  if (!verifyWalletLinkSignature(wallet, message, signature)) {
    throw new ProfileServiceError(401, "The wallet signature could not be verified.");
  }

  const result = await getCompleteLinkScript().eval(
    [
      tokenKey,
      identityKey(challenge.platform, challenge.userId),
      `huginn:profile:wallet-identities:${wallet}`,
      profileKey(wallet),
    ],
    [
      challenge.platform,
      challenge.userId,
      wallet,
      String(Date.now()),
      JSON.stringify(profileDefaults),
    ],
  );

  if (result === "identity-conflict") {
    throw new ProfileServiceError(409, "This chat account is already linked to a different wallet.");
  }
  if (result !== "linked") {
    throw new ProfileServiceError(409, "This wallet-link request has expired or was already used.");
  }

  return { wallet, preferences: await getProfilePreferences(wallet) };
}

export async function getLinkedChatProfile(platform: ChatPlatform, userId: string) {
  if (!validatePlatform(platform) || platform === "web" || !validateUserId(userId)) {
    throw new ProfileServiceError(400, "Invalid chat identity.");
  }
  const wallet = await getRedis().get<string>(identityKey(platform, userId));
  if (!wallet || !validateWallet(wallet)) return { linked: false };
  return {
    linked: true,
    wallet,
    preferences: await getProfilePreferences(wallet),
  };
}

export async function getProfilePreferences(wallet: string): Promise<ProfilePreferences> {
  if (!validateWallet(wallet)) throw new ProfileServiceError(400, "Invalid wallet address.");
  const value = await getRedis().get<unknown>(profileKey(wallet));
  const preferences = parseProfilePreferences(value);
  if (value !== null && !preferences) {
    throw new ProfileServiceError(500, "Stored profile preferences are invalid.");
  }
  return preferences ?? {
    channels: [],
    teams: ["All matches"],
    eventTypes: ["Live match events", "Market resolution"],
    chatScope: "Both",
    responseStyle: "Balanced",
  };
}

export async function saveProfilePreferences(wallet: string, value: unknown) {
  if (!validateWallet(wallet)) throw new ProfileServiceError(400, "Invalid wallet address.");
  const preferences = parseProfilePreferences(value);
  if (!preferences) throw new ProfileServiceError(400, "Profile preferences are invalid.");
  await getRedis().set(profileKey(wallet), JSON.stringify(preferences));
  return preferences;
}

export function verifyInternalApiRequest(request: Request) {
  const expected = getSecret("HUGINN_INTERNAL_API_TOKEN");
  const actual = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!actual) throw new ProfileServiceError(401, "Unauthorized.");

  const expectedBytes = Buffer.from(expected);
  const actualBytes = Buffer.from(actual);
  if (expectedBytes.length !== actualBytes.length || !timingSafeEqual(expectedBytes, actualBytes)) {
    throw new ProfileServiceError(401, "Unauthorized.");
  }
}

export function createWalletSession(wallet: string) {
  if (!validateWallet(wallet)) throw new ProfileServiceError(400, "Invalid wallet address.");
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${wallet}.${expiresAt}`;
  const signature = createHmac("sha256", getSecret("HUGINN_SESSION_SECRET"))
    .update(payload)
    .digest("base64url");
  return { value: `${payload}.${signature}`, maxAge: SESSION_TTL_SECONDS };
}

export function getWalletFromSession(request: Request): string | null {
  const cookie = request.headers.get("cookie");
  const value = cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("huginn_session="))
    ?.slice("huginn_session=".length);
  if (!value) return null;

  let decodedValue: string;
  try {
    decodedValue = decodeURIComponent(value);
  } catch {
    return null;
  }
  const [wallet, expiryValue, signature, extra] = decodedValue.split(".");
  if (!wallet || !expiryValue || !signature || extra || !validateWallet(wallet)) return null;
  const expiresAt = Number(expiryValue);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) return null;

  const payload = `${wallet}.${expiresAt}`;
  const expected = createHmac("sha256", getSecret("HUGINN_SESSION_SECRET"))
    .update(payload)
    .digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return wallet;
}

export function isAllowedProfileOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const configuredOrigin = process.env.HUGINN_WEB_URL;
  if (!configuredOrigin) throw new ProfileServiceError(503, "HUGINN_WEB_URL is not configured.");
  let expectedOrigin: string;
  try {
    expectedOrigin = new URL(configuredOrigin).origin;
  } catch {
    throw new ProfileServiceError(503, "HUGINN_WEB_URL is not a valid URL.");
  }
  return origin === expectedOrigin;
}

export function createWebWalletChallenge(walletValue: unknown) {
  if (!validateWallet(walletValue)) throw new ProfileServiceError(400, "Invalid wallet address.");
  return createLinkChallenge("web", address(walletValue));
}
