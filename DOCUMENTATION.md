# Huginn product direction and architecture

Huginn is building a chat-first interface for multiple Solana prediction markets.

## Product model

- One Huginn identity belongs to a person and can link a wallet, chat identities, and preferences.
- A chat is a room. A group can have an active market; a direct message can switch markets.
- Every market-related message and confirmation identifies the market, event, outcome, amount, and fee when those values are available.
- A user's portfolio is grouped by market.
- Huginn routes requests and notifications. It does not custody user funds. Wallets sign transactions and market programs control funds.
- Equivalent events across markets should produce one alert that names the relevant markets.

## Current implementation

- `/` explains the product and its two audiences.
- `/integrations` describes the market connection flow. It does not register partners.
- `/docs` contains a proposed connector contract, not a released SDK.
- `/playground` is a local chat simulation. It does not call a chat API, market connector, or wallet.
- `/markets` reads the existing first-party devnet reference market. External connectors are not active.
- `/wallet` supports wallet identity linking and exposes the separate Anchor vault prototype. The program is not deployed to devnet.
- `/setup` saves alert and response preferences locally and, when authenticated, to the wallet profile.
- `/link` verifies a one-time wallet message for a chat-link request.
- `/verify/demo` is an evidence-page preview without a market result or settlement transaction.

Telegram and Discord adapters include private wallet-link/profile interactions and a web link for wallet-confirmed market actions. WhatsApp remains a separate football-alert service. The new web app no longer proxies the retired browser chat endpoints.

## Connector proposal

A market connector should provide:

- Market list with identity, outcomes, status, and resolution rules.
- Quotes for a selected outcome and amount.
- An unsigned transaction for the user's wallet to review and sign.
- Positions for a wallet, grouped by market.
- Result events with reviewable resolution evidence.

The connector SDK, partner onboarding, and external market integrations are not implemented. The first-party Anchor match-pool program is a separate reference prototype, not a generic market connector.

## Identity and data flow

Wallet linking uses a one-time message signature, not a transaction. The web service verifies the signature and creates an HTTP-only session. When configured, Upstash Redis stores wallet-linked profiles and preferences. Unlinked setup preferences can remain in browser storage.

Chat adapters call the profile API with an internal bearer token. They must not receive seed phrases or private keys. Private profile details should only be returned in direct or ephemeral responses, never in public group messages.

## On-chain prototype and trust model

The Anchor program defines USDC vaults, match pools, capped chat keys, claims, refunds, and resolution. It has not been deployed or initialized on devnet and is unaudited. Do not use real funds or mainnet.

The prototype uses a trusted resolver with public evidence. Public evidence does not make settlement trustless, and the current program does not verify external market proofs on-chain.

## Operational safety

Keep deployment secrets in Render or another secret manager. Keep local `.env` files out of version control. Review every wallet transaction before signing. Production market participation requires connector validation, contract review, platform-policy review, and jurisdiction and eligibility controls.

See [INTEGRATION_SETUP.md](./INTEGRATION_SETUP.md) for provider credentials, service configuration, and readiness notes.
