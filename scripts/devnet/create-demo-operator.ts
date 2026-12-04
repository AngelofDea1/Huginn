import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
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
  fetchMaybeOperator,
  findOperatorPda,
  getRegisterOperatorInstructionAsync,
} from '@huginn/chain-client';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const WS_URL = process.env.SOLANA_WS_URL || 'wss://api.devnet.solana.com';
const DEMO_OPERATOR_ID = BigInt(process.env.HUGINN_DEMO_OPERATOR_ID || '2');
const KEYPAIR_PATH =
  process.env.DEPLOYER_KEYPAIR || path.join(os.homedir(), '.config/solana/huginn-devnet.json');

async function main() {
  const secret = JSON.parse(fs.readFileSync(KEYPAIR_PATH, 'utf8'));
  const admin = await createKeyPairSignerFromBytes(Uint8Array.from(secret));
  const rpc = createSolanaRpc(RPC_URL);
  const rpcSubscriptions = createSolanaRpcSubscriptions(WS_URL);

  const [operatorPda] = await findOperatorPda({ operatorId: DEMO_OPERATOR_ID });
  const existing = await fetchMaybeOperator(rpc, operatorPda);
  if (existing.exists) {
    console.log(`Demo operator ${DEMO_OPERATOR_ID} already exists at ${operatorPda}`);
    return;
  }

  const ix = await getRegisterOperatorInstructionAsync({
    admin,
    operatorId: DEMO_OPERATOR_ID,
    authority: admin.address,
    name: 'Huginn Demo',
    feeRecipient: admin.address,
    feeBps: 200,
    resolver: admin.address,
  });

  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send();
  const tx = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(admin, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions([ix], m)
  );
  const signed = await signTransactionMessageWithSigners(tx);
  const sig = getSignatureFromTransaction(signed);
  await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(signed, {
    commitment: 'confirmed',
  });
  console.log(`Registered demo operator ${DEMO_OPERATOR_ID} at ${operatorPda} sig=${sig}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
