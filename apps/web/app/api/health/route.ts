import { Redis } from "@upstash/redis";
import { fixturesConfigured } from "@/lib/fixtures";

export const runtime = "nodejs";

export async function GET() {
  const rpcUrl =
    process.env.HUGINN_SOLANA_RPC_URL ??
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
    process.env.SOLANA_RPC_URL ??
    "https://api.devnet.solana.com";

  let rpcOk = false;
  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }),
      signal: AbortSignal.timeout(4_000),
    });
    rpcOk = res.ok;
  } catch {
    rpcOk = false;
  }

  let redisOk = false;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (redisUrl && redisToken) {
    try {
      const redis = new Redis({ url: redisUrl, token: redisToken });
      await redis.ping();
      redisOk = true;
    } catch {
      redisOk = false;
    }
  }

  let relayerOk = false;
  const relayerUrl = process.env.RELAYER_URL;
  if (relayerUrl) {
    try {
      const res = await fetch(new URL("/health", relayerUrl), {
        signal: AbortSignal.timeout(4_000),
      });
      relayerOk = res.ok;
    } catch {
      relayerOk = false;
    }
  }

  const fixturesOk = fixturesConfigured();
  const ok = rpcOk && redisOk;

  return Response.json(
    {
      ok,
      rpc: rpcOk ? "ok" : "error",
      redis: redisOk ? "ok" : "error",
      relayer: relayerUrl ? (relayerOk ? "ok" : "error") : "unconfigured",
      fixtures: fixturesOk ? "configured" : "unconfigured",
    },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
