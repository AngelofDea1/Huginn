import { createSolanaRpc } from "@solana/kit";
import {
  fetchMaybeConfig,
  fetchMaybeMarket,
  findConfigPda,
  findMarketPda,
  findOperatorPda,
  HUGINN_PROGRAM_ADDRESS,
} from "@huginn/chain-client";
import { fixturesConfigured, getFixtureFeed } from "@/lib/fixtures";

export const runtime = "nodejs";

const REFERENCE_OPERATOR_ID = BigInt(1);

function rpcUrl() {
  const value =
    process.env.HUGINN_SOLANA_RPC_URL ??
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
    "https://api.devnet.solana.com";
  const parsed = new URL(value);
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("Solana RPC URL must be an HTTP(S) endpoint.");
  }
  return parsed.toString();
}

const noStore = { "cache-control": "no-store" };

export async function GET() {
  try {
    const rpc = createSolanaRpc(rpcUrl());
    const [configAddress] = await findConfigPda();
    const maybeConfig = await fetchMaybeConfig(rpc, configAddress);

    if (!maybeConfig.exists || maybeConfig.programAddress !== HUGINN_PROGRAM_ADDRESS) {
      return Response.json({ configured: false, markets: [] }, { headers: noStore });
    }
    const config = maybeConfig.data;

    if (!fixturesConfigured()) {
      return Response.json(
        {
          configured: true,
          paused: config.paused,
          usdcMint: config.usdcMint,
          perUserCap: String(config.perUserCap),
          feeBps: config.feeBps,
          minBet: String(config.minBet),
          markets: [],
          error: "Match data is not configured.",
        },
        { headers: noStore },
      );
    }

    const feed = await getFixtureFeed();
    const [operatorAddress] = await findOperatorPda({ operatorId: REFERENCE_OPERATOR_ID });
    const now = Date.now();

    const results = await Promise.all(
      feed.upcoming.slice(0, 40).map(async (fixture) => {
        const marketId = BigInt(fixture.id);
        const [marketAddress] = await findMarketPda({ operator: operatorAddress, marketId });
        const maybeMarket = await fetchMaybeMarket(rpc, marketAddress);
        if (
          !maybeMarket.exists ||
          maybeMarket.programAddress !== HUGINN_PROGRAM_ADDRESS ||
          maybeMarket.data.status !== 0 ||
          Date.parse(fixture.kickoff) <= now
        ) {
          return null;
        }
        return {
          operator: "huginn",
          address: marketAddress,
          marketId: fixture.id,
          home: fixture.home,
          away: fixture.away,
          kickoff: fixture.kickoff,
          pools: maybeMarket.data.pools.map(String),
        };
      }),
    );

    return Response.json(
      {
        configured: true,
        paused: config.paused,
        usdcMint: config.usdcMint,
        perUserCap: String(config.perUserCap),
        feeBps: config.feeBps,
        markets: results.filter((m) => m !== null),
      },
      { headers: noStore },
    );
  } catch (error) {
    console.error("Huginn market lookup failed:", error instanceof Error ? error.message : "UnknownError");
    return Response.json(
      { error: "Markets are temporarily unavailable.", markets: [] },
      { status: 502, headers: noStore },
    );
  }
}
