# Huginn Devnet Deployments

> Devnet and test USDC only. Do not configure mainnet endpoints or keys.

| Component | Address / Value | Notes |
| --- | --- | --- |
| Cluster | `https://api.devnet.solana.com` | Solana Devnet |
| Deployer Wallet | `8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ` | Huginn-only devnet keypair (`~/.config/solana/huginn-devnet.json`) |
| Program ID | `L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu` | Deployed to Solana Devnet |
| Test USDC Mint | `GfiYqgfx9F6Z4Vxy1jJqTAXitnnMRjT6p2Ku9n85wqSZ` | 6-decimal SPL token on Devnet |
| Reference Operator | `TBD` | Registered via `register_operator` |
| Config PDA | `TBD` | Seeds: `["config"]` |

## Setup Commands

```bash
node --experimental-strip-types scripts/devnet/deploy.ts
node --experimental-strip-types scripts/devnet/init.ts
node --experimental-strip-types scripts/devnet/seed-markets.ts
node --experimental-strip-types scripts/devnet/faucet.ts <MINT> <WALLET> 100
```
