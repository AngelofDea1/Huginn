import { createSolanaRpc } from "@solana/kit";
import {
  fetchMaybeConfig,
  fetchMaybeMarket,
  findConfigPda,
  findMarketPda,
  findOperatorPda,
  HUGINN_PROGRAM_ADDRESS,
} from "@huginn/chain-client";
import { fetchFixtureFeed } from "@huginn/core/fixtures";

export const runtime = "nodejs";

function rpcOrigin() {
  const rpcUrl =
    process.env.HUGINN_SOLANA_RPC_URL ??
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ??
    "https://api.devnet.solana.com";
  const parsed = new URL(rpcUrl);
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("HUGINN_SOLANA_RPC_URL must be an HTTP(S) endpoint.");
  }
  return parsed.toString();
}

export async function GET() {
  try {
    const apiUrl = process.env.HUGINN_API_URL;
    if (!apiUrl) {
      return Response.json(
        { error: "The fixture service is not configured.", markets: [], fixtures: [] },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }

    const [feed, rpc] = await Promise.all([
      fetchFixtureFeed(apiUrl),
      Promise.resolve(createSolanaRpc(rpcOrigin())),
    ]);
    const [configAddress] = await findConfigPda();
    const maybeConfig = await fetchMaybeConfig(rpc, configAddress);
    const fixtures = [...feed.upcoming, ...feed.live]
      .filter((fixture) => fixture.id !== null)
      .slice(0, 20);

    if (!maybeConfig.exists || maybeConfig.programAddress !== HUGINN_PROGRAM_ADDRESS) {
      return Response.json(
        { configured: false, cluster: "devnet", fixtures, markets: [] },
        { headers: { "cache-control": "no-store" } },
      );
    }

    const config = maybeConfig.data;
    const [operatorAddress] = await findOperatorPda({ operatorId: BigInt(1) });
    const marketResults = await Promise.all(
      fixtures.map(async (fixture) => {
        const marketId = BigInt(fixture.id!);
        const [marketAddress] = await findMarketPda({
          operator: operatorAddress,
          marketId,
        });
        const maybeMarket = await fetchMaybeMarket(rpc, marketAddress);
        if (
          !maybeMarket.exists ||
          maybeMarket.programAddress !== HUGINN_PROGRAM_ADDRESS ||
          maybeMarket.data.fixtureId !== marketId ||
          maybeMarket.data.status !== 0 ||
          BigInt(fixture.kickoff) <= BigInt(Math.floor(Date.now() / 1000))
        ) {
          return null;
        }

        return {
          address: marketAddress,
          fixtureId: fixture.id,
          kickoff: fixture.kickoff,
          home: fixture.home,
          away: fixture.away,
          pools: maybeMarket.data.pools.map(String),
        };
      }),
    );

    return Response.json(
      {
        configured: true,
        paused: config.paused,
        cluster: "devnet",
        usdcMint: config.usdcMint,
        perUserCap: String(config.perUserCap),
        feeBps: config.feeBps,
        markets: marketResults.filter((market) => market !== null),
        fixtures,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("Huginn market lookup failed:", error instanceof Error ? error.name : "UnknownError");
    return Response.json(
      { error: "Live markets are temporarily unavailable.", markets: [], fixtures: [] },
      { status: 502, headers: { "cache-control": "no-store" } },
    );
  }
}
