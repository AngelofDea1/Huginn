# Huginn

Huginn is prototyping a Solana football prediction market for group chats, with one pari-mutuel pool per match shared across rooms. Wallet linking and chat betting are not live.

## Status

The existing WhatsApp match-alert bot is the starting product. The Anchor program and new web experience are prototypes, not production betting services. The web preview does not connect wallets, chats, score feeds, or submit transactions. Do not deposit real funds or deploy to mainnet.

The program is unaudited. Result handling uses a trusted resolver with public evidence. It does not verify TxLINE's Merkle proof on-chain.

## Workspace

- `programs/huginn` — Anchor prototype for USDC vaults, match pools, limited chat keys, resolution, claims, and refunds.
- `packages/core` — pool rules and payout math.
- `packages/adapters/whatsapp` — existing WhatsApp match-alert bot and its retained static website.
- `packages/adapters/telegram` — authenticated Telegram webhook transport. Wallet linking and betting are disabled.
- `apps/web` — Next.js preview for matches, wallet setup, chat rollout, leaderboards, and result evidence.

Telegram is the first planned betting adapter, followed by Discord. The Telegram package currently supports only pilot/status replies; it is not connected to the market program. Discord and WhatsApp betting remain unimplemented. Existing WhatsApp match alerts remain separate from the new betting flow.

The planned delegated signer is Turnkey-managed per user. The user's wallet remains in control of withdrawals and must authorize the chat key and its on-chain limits. Turnkey is selected but not configured; no wallet-linking or betting transactions are enabled.

## Development

Requirements: Node.js 22.6+, Rust, Anchor CLI 1.2.2, and Solana CLI 4.1.2.

```sh
npm install
npm test
```

Configure platform credentials only in deployment-managed secret storage. Never paste tokens or wallet keys into chat or commit them. The Telegram webhook can be registered after the service has a public HTTPS URL:

```sh
npm run set-webhook --workspace @huginn/telegram-adapter
```

The command requires `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, and `TELEGRAM_WEBHOOK_URL` in the environment. It was not run as part of this work.

See [INTEGRATION_SETUP.md](./INTEGRATION_SETUP.md) for the exact credential checklist, where to get each value, and which integrations are not ready for credentials yet.

`Anchor.toml` keeps localnet as the default and includes a devnet program mapping. The program was built but not deployed.

```sh
NO_DNA=1 cargo test -p huginn --lib
NO_DNA=1 anchor build
```

Run the web app with `npm run dev --workspace=@huginn/web`. Run the retained WhatsApp service with `npm run dev --workspace=@huginn/whatsapp-adapter`; it still requires its existing provider credentials.

Never commit `.env` files, wallet keypairs, or chat-session data. Any WhatsApp device unlinking and rotation of credentials that were previously committed must be completed manually with the relevant provider. The program and chat integrations are prototypes; do not use real funds or deploy to mainnet.

See [DOCUMENTATION.md](./DOCUMENTATION.md) for the architecture and current trust model.
