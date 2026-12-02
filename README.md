# Huginn

Huginn is building a Solana football prediction-market experience for chat communities. Users can link Telegram or Discord identities to a wallet, save preferences, browse available devnet markets, and confirm a bet with their own wallet.

## Status

The existing Render `Huginn` Docker service remains the WhatsApp match-alert bot. Telegram and Discord support private wallet linking, profile access, and links to the web betting flow. The web app supports owner-signed devnet transactions, but the Anchor program has not been deployed or initialized on devnet, so there are no live markets to bet on. Chat bets require a wallet confirmation on the website; automatic or delegated chat signing is not implemented.

The program is unaudited. Result handling uses a trusted resolver with public evidence. It does not verify TxLINE's Merkle proof on-chain.

## Workspace

- `programs/huginn` — Anchor prototype for USDC vaults, match pools, limited chat keys, resolution, claims, and refunds.
- `packages/core` — pool rules, payout math, and validated fixture formatting.
- `packages/adapters/whatsapp` — existing WhatsApp match-alert bot and its retained static website.
- `packages/adapters/telegram` — authenticated Telegram webhook with private `/link` and `/profile` commands and a `/bet` link to the web market flow.
- `packages/adapters/discord` — signed Discord interactions with `/link`, `/profile`, and `/bet` commands. Profile responses are private.
- `apps/web` — Next.js wallet linking, persistent profile preferences, devnet market discovery, and wallet-confirmed betting prototype.

Telegram and Discord use the existing WhatsApp service for fixture data and the Huginn web service for profiles. Discord commands register when the adapter starts. Market reads and transactions use devnet; betting is unavailable until a compatible program and markets are deployed and configured there. WhatsApp betting and Turnkey-managed delegated signing are not implemented.

Wallet linking uses a one-time message signature, not a transaction. Persistent profiles require Upstash Redis. Never share a seed phrase or private key. The program is unaudited; do not use real funds or deploy to mainnet.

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

The command requires `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, and `TELEGRAM_WEBHOOK_URL` in the environment. It was not run as part of this work. Discord credentials and its endpoint URL must also be configured in the Discord Developer Portal before its pilot can receive commands.

See [INTEGRATION_SETUP.md](./INTEGRATION_SETUP.md) for the exact credential checklist, where to get each value, and which integrations are not ready for credentials yet.

`Anchor.toml` keeps localnet as the default and includes a devnet program mapping. The program was built but not deployed.

```sh
NO_DNA=1 cargo test -p huginn --lib
NO_DNA=1 anchor build
```

Run the web app with `npm run dev --workspace=@huginn/web`. Run the retained WhatsApp service with `npm run dev --workspace=@huginn/whatsapp-adapter`; it still requires its existing provider credentials.

Never commit `.env` files, wallet keypairs, or chat-session data. Any WhatsApp device unlinking and rotation of credentials that were previously committed must be completed manually with the relevant provider. The program and chat integrations are prototypes; do not use real funds or deploy to mainnet.

See [DOCUMENTATION.md](./DOCUMENTATION.md) for the architecture and current trust model.
