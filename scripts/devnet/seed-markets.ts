const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';

const SAMPLE_MARKETS = [
  { marketId: 1001, fixtureId: 1001, label: 'Argentina vs Brazil', hoursFromNow: 24 },
  { marketId: 1002, fixtureId: 1002, label: 'Nigeria vs Spain', hoursFromNow: 48 },
  { marketId: 1003, fixtureId: 1003, label: 'England vs France', hoursFromNow: 72 },
];

async function main() {
  const res = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSlot' }),
  });
  const { result: slot } = await res.json();
  console.log(`Connected to devnet (slot ${slot}).`);

  const nowSec = Math.floor(Date.now() / 1000);
  for (const m of SAMPLE_MARKETS) {
    const kickoffAt = nowSec + m.hoursFromNow * 3600;
    console.log(
      `Seed target: marketId=${m.marketId} fixtureId=${m.fixtureId} (${m.label}) kickoffAt=${kickoffAt}`
    );
  }
  console.log('Invoke create_market for each entry using your operator resolver keypair.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
