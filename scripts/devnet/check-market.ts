import { createSolanaRpc } from '@solana/kit';
import { fetchMaybeMarket, findMarketPda, findOperatorPda } from '@huginn/chain-client';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const OPERATOR_ID = BigInt(process.env.HUGINN_OPERATOR_ID || '1');

const STATUS_NAMES: Record<number, string> = {
  0: 'Open',
  1: 'Locked',
  2: 'Proposed',
  3: 'Resolved',
  4: 'Void',
};

const OUTCOME_NAMES: Record<number, string> = {
  0: 'HOME',
  1: 'DRAW',
  2: 'AWAY',
};

async function main() {
  const rawId = process.argv[2];
  if (!rawId) {
    console.error('Usage: npx tsx scripts/devnet/check-market.ts <marketId>');
    process.exit(1);
  }
  const marketId = BigInt(rawId);
  const rpc = createSolanaRpc(RPC_URL);
  const [operatorPda] = await findOperatorPda({ operatorId: OPERATOR_ID });
  const [marketPda] = await findMarketPda({ operator: operatorPda, marketId });

  const acc = await fetchMaybeMarket(rpc, marketPda);
  if (!acc.exists) {
    console.error(`Market ${marketId} not found at ${marketPda}`);
    process.exit(1);
  }
  const m = acc.data;
  console.log(`Market ${m.marketId} (${marketPda})`);
  console.log(`  status:           ${m.status} (${STATUS_NAMES[m.status] ?? 'Unknown'})`);
  console.log(`  kickoffAt:        ${m.kickoffAt} (${new Date(Number(m.kickoffAt) * 1000).toISOString()})`);
  console.log(`  pools (micro):    home=${m.homePool} draw=${m.drawPool} away=${m.awayPool}`);
  console.log(`  proposedOutcome:  ${m.proposedOutcome} (${OUTCOME_NAMES[m.proposedOutcome] ?? 'None'})`);
  console.log(`  proposedAt:       ${m.proposedAt}`);
  console.log(`  disputeDeadline:  ${m.disputeDeadline}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
