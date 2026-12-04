import { createSolanaRpc, type Address } from "@solana/kit";
import { Redis } from "@upstash/redis";
import {
  fetchMaybeMarket,
  findMarketPda,
  findOperatorPda,
  HUGINN_PROGRAM_ADDRESS,
} from "@huginn/chain-client";
import { getFixtureFeed, fixturesConfigured } from "@/lib/fixtures";

const OPERATOR_IDS = [BigInt(1), BigInt(2)];

export const STATUS_LABELS = ["Open for bets", "Locked", "Result proposed", "Settled", "Void"] as const;
export const OUTCOME_LABELS = ["Home win", "Draw", "Away win"] as const;

export type MarketProof = {
  address: Address;
  operatorId: string;
  fixtureId: string;
  status: number;
  outcome: number;
  pools: string[];
  kickoffAt: number;
  proposedAt: number;
  disputeDeadline: number;
  home: string | null;
  away: string | null;
  evidence: Record<string, unknown> | null;
  pendingNote: string | null;
};

function rpcUrl() {
  return (
    process.env.HUGINN_SOLANA_RPC_URL ??
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
    "https://api.devnet.solana.com"
  );
}

async function readEvidence(marketId: string) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return { evidence: null, pendingNote: null };
  try {
    const redis = new Redis({ url, token });
    const [evidence, pending] = await Promise.all([
      redis.get<Record<string, unknown> | string>(`huginn:evidence:${marketId}`),
      redis.get<unknown>(`huginn:evidence:${marketId}:pending`),
    ]);
    const parsed = typeof evidence === "string" ? (JSON.parse(evidence) as Record<string, unknown>) : evidence;
    return {
      evidence: parsed && typeof parsed === "object" ? parsed : null,
      pendingNote: pending ? (typeof pending === "string" ? pending : JSON.stringify(pending)) : null,
    };
  } catch {
    return { evidence: null, pendingNote: null };
  }
}

export async function getMarketProof(fixtureId: string): Promise<MarketProof | null> {
  if (!/^\d{1,18}$/.test(fixtureId)) return null;
  const rpc = createSolanaRpc(rpcUrl());
  const marketId = BigInt(fixtureId);

  for (const operatorId of OPERATOR_IDS) {
    const [operator] = await findOperatorPda({ operatorId });
    const [address] = await findMarketPda({ operator, marketId });
    const market = await fetchMaybeMarket(rpc, address);
    if (!market.exists || market.programAddress !== HUGINN_PROGRAM_ADDRESS) continue;

    const { evidence, pendingNote } = await readEvidence(fixtureId);
    let home: string | null = null;
    let away: string | null = null;
    if (fixturesConfigured()) {
      try {
        const feed = await getFixtureFeed();
        const fixture = [...feed.live, ...feed.upcoming].find((item) => String(item.id) === fixtureId);
        if (fixture) {
          home = fixture.home;
          away = fixture.away;
        }
      } catch {
        // Team names are optional; the on-chain record still renders.
      }
    }
    if (!home && evidence && typeof evidence.home === "string") home = evidence.home;
    if (!away && evidence && typeof evidence.away === "string") away = evidence.away;

    return {
      address,
      operatorId: String(operatorId),
      fixtureId,
      status: market.data.status,
      outcome: market.data.outcome,
      pools: market.data.pools.map(String),
      kickoffAt: Number(market.data.kickoffAt),
      proposedAt: Number(market.data.proposedAt),
      disputeDeadline: Number(market.data.disputeDeadline),
      home,
      away,
      evidence,
      pendingNote,
    };
  }
  return null;
}
