# Changelog

## 1.0.0
- Deployed Huginn Anchor program on Solana Devnet (`L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu`).
- Added non-custodial user vaults, capped chat keys, and parimutuel football markets.
- Added Telegram and Discord adapters with `/start`, `/markets`, `/live`, `/bet`, `/portfolio`, `/claim`, `/alerts`, and `/link`.
- Added dual-source resolver (`huginn-resolver`) using Football-Data.org plus TheSportsDB or ESPN, with a 30-minute dispute window and public `/verify/<fixtureId>` evidence.
- Added Next.js web app (`apps/web`) with wallet linking, markets, portfolio, and SEO/ADA hardening.
