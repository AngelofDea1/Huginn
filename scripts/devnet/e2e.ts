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
  fetchMaybeUserVault,
  findMarketPda,
  findOperatorPda,
  findUserVaultPda,
  getClaimInstructionAsync,
  getCreateMarketInstructionAsync,
  getDepositInstructionAsync,
  getFinalizeInstructionAsync,
  getInitializeUserVaultInstructionAsync,
  getLockMarketInstructionAsync,
  getPlaceBetInstructionAsync,
  getProposeResultInstructionAsync,
  Outcome,
} from '@huginn/chain-client';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const WS_URL = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
const USDC_MINT = address(
  process.env.HUGINN_USDC_MINT || 'EjeoFaZmrS7kkx4NvSHToDx8oZ9fx1mn4VARPg2qZhUH'
);
const OPERATOR_ID = BigInt(process.env.HUGINN_OPERATOR_ID || '1');

async function loadKeypairSigner() {
  const raw = process.env.DEPLOYER_KEYPAIR || process.env.RESOLVER_KEYPAIR;
  if (raw && raw.trim().startsWith('[')) {
    return createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(raw)));
  }
  const keypairPath = raw || path.join(os.homedir(), '.config/solana/huginn-devnet.json');
  const secret = JSON.parse(fs.readFileSync(keypairPath, 'utf8'));
  return createKeyPairSignerFromBytes(Uint8Array.from(secret));
}

async function sendIxs(
  rpc: ReturnType<typeof createSolanaRpc>,
  rpcSubscriptions: ReturnType<typeof createSolanaRpcSubscriptions>,
  payer: Awaited<ReturnType<typeof createKeyPairSignerFromBytes>>,
  ixs: Parameters<typeof appendTransactionMessageInstructions>[0]
) {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
  const tx = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(ixs, m)
  );
  const signed = await signTransactionMessageWithSigners(tx);
  const sig = getSignatureFromTransaction(signed);
  await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, {
    commitment: 'confirmed',
  });
  return sig;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const signer = await loadKeypairSigner();
  const rpc = createSolanaRpc(RPC_URL);
  const rpcSubscriptions = createSolanaRpcSubscriptions(WS_URL);
  const [operatorPda] = await findOperatorPda({ operatorId: OPERATOR_ID });
  const [userVaultPda] = await findUserVaultPda({ owner: signer.address });

  const marketId = BigInt(Math.floor(Date.now() / 1000));
  const kickoffAt = marketId + 15n;
  const [marketPda] = await findMarketPda({ operator: operatorPda, marketId });

  console.log(`[e2e] signer=${signer.address} operator=${operatorPda} marketId=${marketId}`);

  // 1. Ensure user vault exists
  const maybeVault = await fetchMaybeUserVault(rpc, userVaultPda);
  if (!maybeVault.exists) {
    const ix = await getInitializeUserVaultInstructionAsync({ owner: signer });
    const sig = await sendIxs(rpc, rpcSubscriptions, signer, [ix]);
    console.log(`[e2e] 1. initialize_user_vault sig=${sig}`);
  } else {
    console.log(`[e2e] 1. user_vault already exists: ${userVaultPda}`);
  }

  // 2. Create short test market
  const createIx = await getCreateMarketInstructionAsync({
    operator: operatorPda,
    resolver: signer,
    marketId,
    kickoffAt,
  });
  const createSig = await sendIxs(rpc, rpcSubscriptions, signer, [createIx]);
  console.log(`[e2e] 2. create_market sig=${createSig}`);

  // 3. Deposit 2 USDC (2_000_000)
  const depositIx = await getDepositInstructionAsync({
    owner: signer,
    usdcMint: USDC_MINT,
    amount: 2_000_000n,
  });
  const depositSig = await sendIxs(rpc, rpcSubscriptions, signer, [depositIx]);
  console.log(`[e2e] 3. deposit sig=${depositSig}`);

  // 4. Place bet 1 USDC (1_000_000) on HOME
  const betIx = await getPlaceBetInstructionAsync({
    payer: signer,
    owner: signer.address,
    operator: operatorPda,
    market: marketPda,
    outcome: Outcome.Home,
    amount: 1_000_000n,
  });
  const betSig = await sendIxs(rpc, rpcSubscriptions, signer, [betIx]);
  console.log(`[e2e] 4. place_bet sig=${betSig}`);

  // 5. Wait for kickoff and lock_market
  const waitMs = Math.max(0, Number(kickoffAt) * 1000 - Date.now() + 2000);
  if (waitMs > 0) {
    console.log(`[e2e] waiting ${Math.ceil(waitMs / 1000)}s for kickoff...`);
    await sleep(waitMs);
  }
  const lockIx = await getLockMarketInstructionAsync({
    operator: operatorPda,
    market: marketPda,
  });
  const lockSig = await sendIxs(rpc, rpcSubscriptions, signer, [lockIx]);
  console.log(`[e2e] 5. lock_market sig=${lockSig}`);

  // 6. Propose result (requires min_match_seconds to have elapsed)
  const proposeIx = await getProposeResultInstructionAsync({
    operator: operatorPda,
    market: marketPda,
    resolver: signer,
    outcome: Outcome.Home,
  });
  const proposeSig = await sendIxs(rpc, rpcSubscriptions, signer, [proposeIx]);
  console.log(`[e2e] 6. propose_result sig=${proposeSig}`);

  // 7. Finalize (requires dispute_window_seconds to have elapsed)
  const finalizeIx = await getFinalizeInstructionAsync({
    operator: operatorPda,
    market: marketPda,
  });
  const finalizeSig = await sendIxs(rpc, rpcSubscriptions, signer, [finalizeIx]);
  console.log(`[e2e] 7. finalize sig=${finalizeSig}`);

  // 8. Claim
  const claimIx = await getClaimInstructionAsync({
    owner: signer.address,
    operator: operatorPda,
    market: marketPda,
  });
  const claimSig = await sendIxs(rpc, rpcSubscriptions, signer, [claimIx]);
  console.log(`[e2e] 8. claim sig=${claimSig}`);

  console.log('[e2e] FULL CYCLE COMPLETE');
}

main().catch((err) => {
  console.error('[e2e] FAILED:', err);
  process.exit(1);
});
