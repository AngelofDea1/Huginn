# Huginn Integration Setup

This guide covers the environment variables and Render services used by Huginn:
- `huginn-web`: Next.js web app, wallet linking, markets, and verification pages
- `huginn-telegram`: Telegram webhook bot adapter
- `huginn-discord`: Discord interactions bot adapter
- `huginn-relayer`: Solana devnet transaction relayer and test USDC faucet
- `huginn-resolver`: Football score resolver and settlement worker

## Core Environment Variables

| Variable | Services | Purpose |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | `huginn-web`, `huginn-resolver` | Profiles, link challenges, rate limiting, and settlement evidence |
| `HUGINN_PROFILE_SESSION_SECRET` | `huginn-web` | Signs wallet session cookies |
| `HUGINN_INTERNAL_API_TOKEN` | `huginn-web`, `huginn-telegram`, `huginn-discord`, `huginn-relayer` | Shared bearer token for internal service calls |
| `HUGINN_PROFILE_API_URL` | `huginn-telegram`, `huginn-discord` | Public HTTPS origin of `huginn-web` |
| `RELAYER_URL` | `huginn-web`, `huginn-telegram`, `huginn-discord` | Public HTTPS origin of `huginn-relayer` |
| `SOLANA_RPC_URL` | `huginn-web`, `huginn-relayer`, `huginn-resolver` | Solana Devnet RPC endpoint |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` | `huginn-telegram` | Telegram Bot API and webhook verification |
| `DISCORD_APP_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN` | `huginn-discord` | Discord slash command registration and signature verification |
| `FOOTBALL_DATA_API_KEY` | `huginn-resolver`, `huginn-web` | Live football fixture and score data |
