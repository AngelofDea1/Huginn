# Huginn

Live prediction markets and match intelligence inside Telegram and Discord, settled on Solana.

## Architecture

- **Solana Program (`programs/huginn/src/lib.rs`)**: Anchor program supporting multi-operator namespaced markets (`[b"market", operator, market_id]`), user USDC vaults, delegated chat keys with per-bet/daily caps, `min_match_seconds` resolver timing, and permissionless `claim`/`refund`.
- **Platform Core (`packages/core`)**: `MarketConnector` interface, `HuginnAnchorConnector`, `HuginnProfile` / active-operator resolution, AES-GCM chat key crypto, and deduplicated live alert dispatcher.
- **Relayer (`apps/relayer`)**: Signed internal service that submits `place_bet` transactions for chat users with rate limiting and pre-kickoff checks.
- **Resolver (`apps/resolver`)**: Dual-source resolution worker cross-checking `api-football` and `football-data.org` before proposing results.
- **Adapters (`packages/adapters/telegram`, `packages/adapters/discord`)**: Chat interfaces for live alerts, market discovery, and betting.
- **Web App (`apps/web`)**: Next.js interface (`https://www.huginnhq.xyz`) for `/markets`, `/start`, `/account`, `/for-markets`, `/docs`, `/playground`, and `/verify/[marketId]`.

## Devnet Addresses

- **Cluster**: `https://api.devnet.solana.com`
- **Program ID**: `L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu`
- **Test USDC Mint**: `GfiYqgfx9F6Z4Vxy1jJqTAXitnnMRjT6p2Ku9n85wqSZ`
- **Deployer**: `8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ`
- **Config PDA**: `J4CoohVt8uAT6osoyxnBvSQCTurPzn5sux8No9yFxZyY`
- **Operator 1 PDA**: `BauFgd8YvtpWGYZxQqVSwyrB5tSUzxtPZjvXT3w6TLD9`

## Running Locally

```bash
npm run check
```

## Trust Model & Limits

- **Devnet & test USDC only**: No mainnet endpoints or keys are configured.
- **Chat keys**: For the hackathon, delegated chat keys are generated server-side, stored encrypted with AES-256-GCM, capped to small amounts, and revocable on `/account`.
- **Resolution**: Dual-source off-chain resolver (`api-football` + `football-data.org`) with public evidence on `/verify/[marketId]` and a dispute window before `finalize`.
