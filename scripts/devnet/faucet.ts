import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { getOrCreateAssociatedTokenAccount, mintTo } from '@solana/spl-token';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const KEYPAIR_PATH =
  process.env.DEPLOYER_KEYPAIR || path.join(os.homedir(), '.config/solana/huginn-devnet.json');

async function main() {
  const [mintArg, recipientArg, amountArg] = process.argv.slice(2);
  if (!mintArg || !recipientArg) {
    console.error('Usage: node --experimental-strip-types scripts/devnet/faucet.ts <MINT> <WALLET> [AMOUNT_USDC]');
    process.exit(1);
  }

  const secret = JSON.parse(fs.readFileSync(KEYPAIR_PATH, 'utf8'));
  const payer = Keypair.fromSecretKey(Uint8Array.from(secret));
  const connection = new Connection(RPC_URL, 'confirmed');
  const mint = new PublicKey(mintArg);
  const recipient = new PublicKey(recipientArg);
  const amount = BigInt(Math.round(Number(amountArg || '100') * 1_000_000));

  const ata = await getOrCreateAssociatedTokenAccount(connection, payer, mint, recipient);
  const sig = await mintTo(connection, payer, mint, ata.address, payer, amount);
  console.log(`Minted ${Number(amount) / 1_000_000} test USDC to ${recipient.toBase58()} (${ata.address.toBase58()}): ${sig}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
