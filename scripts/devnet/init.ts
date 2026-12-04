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
  fetchMaybeConfig,
  fetchMaybeOperator,
  findConfigPda,
  findOperatorPda,
  getInitializeConfigInstructionAsync,
  getRegisterOperatorInstructionAsync,
} from '@huginn/chain-client';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const WS_URL = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
const USDC_MINT = address(
  process.env.HUGINN_USDC_MINT || 'EjeoFaZmrS7kkx4NvSHToDx8oZ9fx1mn4VARPg2qZhUH'
);
const KEYPAIR_PATH =
  process.env.DEPLOYER_KEYPAIR || path.join(os.homedir(), '.config/solana/huginn-devnet.json');

async function sendIxs(rpc: ReturnType<typeof createSolanaRpc>, rpcSubscriptions: ReturnType<typeof createSolanaRpcSubscriptions>, payer: Awaited<ReturnType<typeof createKeyPairSignerFromBytes>>, ixs: Parameters<typeof appendTransactionMessageInstructions>[0]) {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
  const tx = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(ixs, m)
  );
  const signed = await signTransactionMessageWithSigners(tx);
  const sig = getSignatureFromTransaction(signed);
  await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, { commitment: 'confirmed' });
  return sig;
}

async function main() {
  const secret = JSON.parse(fs.readFileSync(KEYPAIR_PATH, 'utf8'));
  const admin = await createKeyPairSignerFromBytes(Uint8Array.from(secret));
  const rpc = createSolanaRpc(RPC_URL);
  const rpcSubscriptions = createSolanaRpcSubscriptions(WS_URL);

  console.log('Admin / Deployer:', admin.address);
  console.log('Test USDC Mint:', USDC_MINT);

  const [configPda] = await findConfigPda();
  const existingConfig = await fetchMaybeConfig(rpc, configPda);
  if (!existingConfig.exists) {
    const ix = await getInitializeConfigInstructionAsync({
      admin,
      usdcMint: USDC_MINT,
      resolver: admin.address,
      relayer: admin.address,
      feeTreasury: admin.address,
      feeBps: 200,
      perUserCap: 500_000_000n,
      perMarketCap: 10_000_000_000n,
      globalCap: 100_000_000_000n,
      disputeWindowSeconds: 1800n,
    });
    const sig = await sendIxs(rpc, rpcSubscriptions, admin, [ix]);
    console.log(`Initialized Config (${configPda}): ${sig}`);
  } else {
    console.log(`Config already initialized: ${configPda}`);
  }

  const [operatorPda] = await findOperatorPda({ operatorId: 1n });
  const existingOperator = await fetchMaybeOperator(rpc, operatorPda);
  if (!existingOperator.exists) {
    const ix = await getRegisterOperatorInstructionAsync({
      admin,
      operatorId: 1n,
      authority: admin.address,
      name: 'Huginn',
      feeRecipient: admin.address,
      feeBps: 200,
      resolver: admin.address,
    });
    const sig = await sendIxs(rpc, rpcSubscriptions, admin, [ix]);
    console.log(`Registered Operator 1 (${operatorPda}): ${sig}`);
  } else {
    console.log(`Operator 1 already registered: ${operatorPda}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
