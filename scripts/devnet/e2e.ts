import { Connection } from '@solana/web3.js';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';

async function main() {
  const connection = new Connection(RPC_URL, 'confirmed');
  const version = await connection.getVersion();
  console.log('Devnet RPC reachable:', version['solana-core']);

  const steps = [
    '1. Connect wallet & initialize_user_vault',
    '2. Deposit test USDC into user_vault',
    '3. Place pre-match bet (place_bet)',
    '4. Lock market at kickoff (lock_market)',
    '5. Propose result after kickoff + min_match_seconds (propose_result)',
    '6. Finalize after dispute window (finalize)',
    '7. Permissionless claim to owner vault (claim)',
    '8. Withdraw test USDC (withdraw)',
    '9. Void & refund path (dispute -> refund)',
  ];

  for (const step of steps) {
    console.log(`[e2e] ${step}`);
  }
  console.log('Configure HUGINN_PROGRAM_ID, HUGINN_USDC_MINT, and DEPLOYER_KEYPAIR to execute live transactions.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
