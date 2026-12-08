# Changelog

## 2.0.0 (2026-12-06)
- Added non-custodial user vaults, delegated chat keys with per-bet and daily caps, and on-chain parimutuel markets on Solana Devnet (`L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu`).
- Added `huginn-relayer` for authenticated chat betting (`/bet`, `/claim`, `/positions`) with idempotency and program error mapping.
- Added `huginn-resolver` with dual-source resolution (`football-data.org` + TheSportsDB/ESPN), 30-minute dispute window, live score updates, and settlement notifications.
- Added Telegram and Discord adapters (`/start`, `/markets`, `/live`, `/bet`, `/portfolio`, `/claim`, `/alerts`, `/link`).
- Added Next.js web app (`apps/web`) with wallet linking, devnet test-USDC faucet, `/markets` SSR, `/live`, `/portfolio`, `/for-markets`, and `/verify/[fixtureId]`.

## 1.0.0
- Initial v1 release with live match intelligence in chat.
