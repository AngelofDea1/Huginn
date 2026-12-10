import { createSolanaRpc } from "@solana/kit";
import { Redis } from "@upstash/redis";
import {
  getMarketDecoder,
  getMarketDiscriminatorBytes,
  HUGINN_PROGRAM_ADDRESS,
} from "@huginn/chain-client";
import { getBase58Decoder, getBase64Encoder, type Base58EncodedBytes } from "@solana/kit";

export const runtime = "nodejs";

function rpcUrl() {
  return (
    process.env.HUGINN_SOLANA_RPC_URL ??
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
    "https://api.devnet.solana.com"
  );
}

// SCAN costs up to 20 Redis commands per call, and the landing page asks for
// stats on every visit, so keep the count for 10 minutes.
let linkedUsersCache: { at: number; value: number } | null = null;

async function linkedUsers(): Promise<number | null> {
  if (linkedUsersCache && Date.now() - linkedUsersCache.at < 10 * 60_000) {
    return linkedUsersCache.value;
  }
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const redis = new Redis({ url, token });
    let cursor: string | number = 0;
    let total = 0;
    for (let i = 0; i < 20; i += 1) {
      const [next, keys] = (await redis.scan(cursor, {
        match: "huginn:profile:wallet-identities:*",
        count: 200,
      })) as [string | number, string[]];
      total += keys.length;
      cursor = next;
      if (String(cursor) === "0") break;
    }
    linkedUsersCache = { at: Date.now(), value: total };
    return total;
  } catch {
    return null;
  }
}

async function withTimeout<T>(work: Promise<T>, ms = 8000): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

export async function GET() {
  try {
    const rpc = createSolanaRpc(rpcUrl());
    const discriminator = getBase58Decoder().decode(getMarketDiscriminatorBytes());
    const accounts = await withTimeout(rpc
      .getProgramAccounts(HUGINN_PROGRAM_ADDRESS, {
        encoding: "base64",
        filters: [{ memcmp: { offset: BigInt(0), bytes: discriminator as Base58EncodedBytes, encoding: "base58" } }],
      })
      .send());

    const decoder = getMarketDecoder();
    const base64 = getBase64Encoder();
    let volume = BigInt(0);
    let bets = 0;
    let settled = 0;
    for (const account of accounts) {
      const market = decoder.decode(base64.encode(account.account.data[0]));
      volume += market.pools.reduce((sum, value) => sum + value, BigInt(0));
      bets += market.positionCounts.reduce((sum, value) => sum + value, 0);
      if (market.status === 3) settled += 1;
    }

    return Response.json(
      {
        markets: accounts.length,
        settled,
        bets,
        volume: String(volume),
        linkedUsers: await linkedUsers(),
      },
      { headers: { "cache-control": "s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch (error) {
    console.error("Huginn stats failed:", error instanceof Error ? error.message : "UnknownError");
    return Response.json({ error: "Stats are unavailable." }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}
