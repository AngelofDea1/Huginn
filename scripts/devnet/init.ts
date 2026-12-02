import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { createMint } from '@solana/spl-token';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const KEYPAIR_PATH =
  process.env.DEPLOYER_KEYPAIR || path.join(os.homedir(), '.config/solana/huginn-devnet.json');

async function main() {
  const secret = JSON.parse(fs.readFileSync(KEYPAIR_PATH, 'utf8'));
  const payer = Keypair.fromSecretKey(Uint8Array.from(secret));
  const connection = new Connection(RPC_URL, 'confirmed');

  console.log('Deployer:', payer.publicKey.toBase58());
  const mint = await createMint(connection, payer, payer.publicKey, null, 6);
  console.log('Created test USDC mint (6 decimals):', mint.toBase58());
  console.log('Next: call initialize_config and register_operator with your generated chain client, then record addresses in docs/DEPLOYMENTS.md.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
