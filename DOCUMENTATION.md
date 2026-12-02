# Huginn product direction and architecture

Huginn is prototyping a first-party Solana football prediction market for group chats, with one pari-mutuel pool per fixture shared across rooms. Wallet linking and chat betting are not live.

The existing WhatsApp match-alert bot is the starting product. The Anchor program and the new Next.js pages are prototypes. The web preview does not connect wallets, chats, score sources, or submit transactions.

## Product surfaces

- `/markets`: sample home/draw/away pool and chat bet preview.
- `/wallet`: planned wallet, chat-link, and chat-key limit flow.
- `/setup`: browser-only match alert preferences.
- `/leaderboard`: room-level rankings, not connected to on-chain data.
- `/verify/demo`: evidence page layout, with no live fixture or proof.
- `/integrations`: chat platform rollout and product flow, not a partner market API.

## Monorepo

- `programs/huginn`: Anchor program. It creates a program vault, caps deposits and pool size, authorizes limited chat keys, and records pools and settlement.
- `packages/core`: shared pool math and domain rules.
- `packages/adapters/whatsapp`: existing match-alert bot and retained static website.
- `apps/web`: Next.js product preview. Wallet and live chat integrations are not enabled.
- `packages/adapters/telegram`: authenticated Telegram Bot API webhook with pilot/status replies; wallet linking and bets are disabled.
- `packages/data` is planned. Discord and WhatsApp betting, wallet linking, market indexing, score feeds, and independent final-score checks remain to be integrated.

Messaging adapters should only carry user requests and notifications. They must not receive seed phrases or private keys. The program is the source of truth for balances, stakes, pool totals, status, and payouts. Telegram is planned first, Discord next, and WhatsApp betting only after platform validation.

## Delegated signing boundary

The selected design uses a separate Turnkey-managed chat signer per user. The user's wallet must authorize that signer's public key and on-chain limits; it retains withdrawal and revocation control. The chat signer must only place bets within the program's cap and expiry rules. Turnkey is not configured in this prototype, and no wallet-linking or signing path is live.

## On-chain accounts and rules

- `Config`: admin, resolver, relayer, USDC mint, fee recipient, hard-capped fee, deposit/pool caps, pause state, and total escrowed funds.
- `Market`: TxLINE fixture ID, kickoff, three pools (home/draw/away), result, dispute deadline, and lifecycle status.
- `UserVault`: user-owned authority record, balances, and optional capped, expiring chat key.
- `Position`: a user's stakes for one market.

Only the wallet owner can withdraw, set or revoke a chat key, and cancel a pre-kickoff bet. A chat key may only place bets within its configured per-bet and daily limits. The program locks betting at kickoff, regardless of bot timing.

Claims distribute the pool proportionally to winning stakes. Fees are charged only on profit, bounded by the program, and calculated with integer arithmetic. A market with no winning-side stake is voided; void or sufficiently overdue unresolved markets refund positions.

## Settlement trust model

The planned resolver proposes a result after checking TxLINE and an independent score source. A dispute window allows the admin to void a proposal; anyone can finalize after the window. The public evidence page should show both source results, the TxLINE proof reference, and the settlement transaction.

This is a **trusted resolver with public evidence**, not a trustless oracle: the current design does not verify TxLINE's Merkle proof inside the Huginn program. The demo must state this clearly.

## Operational safety

Use devnet and test USDC only. The program is unaudited. Keep the resolver and relayer on separate keys, keep relayer SOL balances small, use strict caps, and retain an emergency pause. Pausing blocks deposits and bets but must not block withdrawals or refunds. Mainnet, public real-money wagering, and production chat integration require independent contract review and separate legal/platform-policy review.

The Telegram adapter requires `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` from deployment-managed secret storage. Register its HTTPS webhook only after deploying the service. No platform credentials or deployments are included in this repository change.

`Anchor.toml` retains localnet as the default to avoid accidental remote actions; it includes a devnet program mapping, but no program is deployed there yet.

See [INTEGRATION_SETUP.md](./INTEGRATION_SETUP.md) for operator-side credential setup and the current readiness of each provider integration.
