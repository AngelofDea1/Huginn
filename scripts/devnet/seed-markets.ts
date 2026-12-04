import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  address,
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  getSignatureFromTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from '@solana/kit';
import {
  fetchMaybeMarket,
  findMarketPda,
  findOperatorPda,
  getCreateMarketInstructionAsync,
} from '@huginn/chain-client';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const WS_URL = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
const OPERATOR_ID = BigInt(process.env.HUGINN_OPERATOR_ID || '1');
const TARGET_COUNT = Number(process.env.SEED_MARKET_COUNT || '5');

async function loadKeypairSigner() {
  const raw = process.env.RESOLVER_KEYPAIR || process.env.DEPLOYER_KEYPAIR;
  if (raw && raw.trim().startsWith('[')) {
    return createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(raw)));
  }
  const keypairPath = raw || path.join(os.homedir(), '.config/solana/huginn-devnet.json');
  const secret = JSON.parse(fs.readFileSync(keypairPath, 'utf8'));
  return createKeyPairSignerFromBytes(Uint8Array.from(secret));
}

type UpcomingFixture = {
  id: number;
  label: string;
  kickoffSec: number;
};

import { FootballDataProvider } from '../../packages/core/src/sports/footballData.ts';

async function fetchUpcomingFixtures(): Promise<UpcomingFixture[]> {
  const provider = new FootballDataProvider();
  const from = new Date();
  const to = new Date(from.getTime() + 4 * 24 * 60 * 60 * 1000);
  const fixtures = await provider.listFixtures({
    sport: 'football',
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  });
  const nowSec = Math.floor(Date.now() / 1000);
  const out: UpcomingFixture[] = [];
  for (const f of fixtures) {
    const id = Number(f.id);
    const kickoffSec = Math.floor(Date.parse(f.kickoff) / 1000);
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isFinite(kickoffSec)) continue;
    if (kickoffSec <= nowSec + 300) continue;
    out.push({ id, label: `${f.home} vs ${f.away}`, kickoffSec });
    if (out.length >= TARGET_COUNT) break;
  }
  return out;
}

async function main() {
  const resolver = await loadKeypairSigner();
  const rpc = createSolanaRpc(RPC_URL);
  const rpcSubscriptions = createSolanaRpcSubscriptions(WS_URL);
  const [operatorPda] = await findOperatorPda({ operatorId: OPERATOR_ID });

  console.log(`Resolver: ${resolver.address}`);
  console.log(`Operator ${OPERATOR_ID} PDA: ${operatorPda}`);

  const fixtures = await fetchUpcomingFixtures();
  if (fixtures.length === 0) {
    throw new Error('No upcoming fixtures returned from API-Football.');
  }
  console.log(`Fetched ${fixtures.length} upcoming fixtures.`);

  for (const f of fixtures) {
    const marketId = BigInt(f.id);
    const [marketPda] = await findMarketPda({ operator: operatorPda, marketId });
    const existing = await fetchMaybeMarket(rpc, marketPda);
    if (existing.exists) {
      console.log(`[skip] marketId=${f.id} (${f.label}) already exists at ${marketPda}`);
      continue;
    }

    const ix = await getCreateMarketInstructionAsync({
      operator: operatorPda,
      resolver,
      usdcMint: address(
        process.env.HUGINN_USDC_MINT || 'EjeoFaZmrS7kkx4NvSHToDx8oZ9fx1mn4VARPg2qZhUH'
      ),
      marketId,
      fixtureId: marketId,
      kickoffAt: BigInt(f.kickoffSec),
    });
    const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
    const tx = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(resolver, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
      (m) => appendTransactionMessageInstructions([ix], m)
    );
    const signed = await signTransactionMessageWithSigners(tx);
    const sig = getSignatureFromTransaction(signed);
    await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, {
      commitment: 'confirmed',
    });
import { execFileSync } from 'node:child_process';

    console.log(`[created] marketId=${f.id} (${f.label}) pda=${marketPda} sig=${sig}`);
  }

  if (fixtures.length > 0) {
    const ids = fixtures.map((f) => String(f.id));
    console.log(`[seed-markets] mapping ${ids.join(', ')} to second source...`);
    execFileSync('npx', ['tsx', 'scripts/devnet/map-fixtures.ts', ...ids], {
      stdio: 'inherit',
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
