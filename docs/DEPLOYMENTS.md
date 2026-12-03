# Huginn Devnet Deployments

> Devnet and test USDC only. Do not configure mainnet endpoints or keys.

| Component | Address / Value | Notes |
| --- | --- | --- |
| Cluster | `https://api.devnet.solana.com` | Solana Devnet |
| Deployer Wallet | `8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ` | Huginn-only devnet keypair (`~/.config/solana/huginn-devnet.json`) |
| Program ID | `L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu` | Deployed to Solana Devnet |
| Test USDC Mint | `GfiYqgfx9F6Z4Vxy1jJqTAXitnnMRjT6p2Ku9n85wqSZ` | 6-decimal SPL token on Devnet |
| Reference Operator | `BauFgd8YvtpWGYZxQqVSwyrB5tSUzxtPZjvXT3w6TLD9` | Operator ID `1` (`5SRFCqJKbTmMCgmrtVwC6vbMFHDaSiWq3dz7vT1jG6MvPeAaKGbp9TzGvzpneZbtTMXK5zjrji8DJzJBFSMPC4pP`) |
| Config PDA | `J4CoohVt8uAT6osoyxnBvSQCTurPzn5sux8No9yFxZyY` | Seeds: `["config"]` (`4mKYKgkmr3XQpbq9dz2Hz7dCLLmSNQ2oBE4Nzr9oeBJKAB41ZjT1DuCYu3zDJXiRDrWZFnt11izPswdoNgyMxyYC`) |

## Setup Commands

```bash
node --experimental-strip-types scripts/devnet/deploy.ts
node --experimental-strip-types scripts/devnet/init.ts
node --experimental-strip-types scripts/devnet/seed-markets.ts
node --experimental-strip-types scripts/devnet/faucet.ts <MINT> <WALLET> 100
```
