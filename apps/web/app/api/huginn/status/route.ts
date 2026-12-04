import { createSolanaRpc } from "@solana/kit";
import { Redis } from "@upstash/redis";
import { fixturesConfigured } from "@/lib/fixtures";

export const runtime = "nodejs";

const noStore = { "cache-control": "no-store" };

function rpcUrl() {
  return (
    process.env.HUGINN_SOLANA_RPC_URL ??
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
    "https://api.devnet.solana.com"
  );
}

async function withTimeout<T>(work: Promise<T>, ms = 4000): Promise<T> {
  return Promise.race([
    work,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function check(run: () => Promise<unknown>): Promise<"ok" | "down"> {
  try {
    await withTimeout(run());
    return "ok";
  } catch {
    return "down";
  }
}

async function ping(url: string | undefined): Promise<"ok" | "down" | "unset"> {
  if (!url) return "unset";
  return check(async () => {
    const response = await fetch(new URL("/health", url), { cache: "no-store" });
    if (!response.ok) throw new Error("bad status");
  });
}

export async function GET() {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  const [chain, redis, relayer, resolver] = await Promise.all([
    check(() => createSolanaRpc(rpcUrl()).getSlot().send()),
    redisUrl && redisToken
      ? check(() => new Redis({ url: redisUrl, token: redisToken }).ping())
      : Promise.resolve("down" as const),
    ping(process.env.RELAYER_URL),
    ping(process.env.RESOLVER_URL),
  ]);

  const parts = {
    chain,
    redis,
    relayer,
    resolver,
    fixtures: fixturesConfigured() ? ("ok" as const) : ("down" as const),
  };
  const checked = Object.values(parts).filter((value) => value !== "unset");
  const healthy = checked.every((value) => value === "ok");
  return Response.json({ healthy, parts }, { headers: noStore });
}
