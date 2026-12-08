# Huginn

[![CI](https://github.com/AngelofDea1/Huginn/actions/workflows/ci.yml/badge.svg)](https://github.com/AngelofDea1/Huginn/actions/workflows/ci.yml)

Bet on football from Telegram or Discord. Every market, bet and result lives on Solana devnet with test USDC.

Live site: https://www.huginnhq.xyz  
Program (devnet): [L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu](https://explorer.solana.com/address/L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu?cluster=devnet)

## Judge quick path

- **Live site**: https://www.huginnhq.xyz
- **Program on Solana Explorer (devnet)**: [L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu](https://explorer.solana.com/address/L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu?cluster=devnet)
- **Technical demo**: https://youtu.be/SCq_tfqSSgQ
- **Pitch video**: https://youtu.be/QRWKfz3oYds
- **Settled market example**: https://www.huginnhq.xyz/verify/558812 · [Claim tx on Solana Explorer (devnet)](https://explorer.solana.com/tx/4AXELXVdTJ4qv87D5EktHEHVGP1poSqV8DJTzD2zg4K9LhGdPuYs7yToPHJ6dEVJwgP9o5b2v5CEPFQGKPaxKGj5?cluster=devnet)
- **X posts**: [Official (@HuginnHQ)](https://x.com/HuginnHQ/status/2129809456930107832) · [Builder (@heisastaX)](https://x.com/heisastaX/status/2129814496927457320)
- **Try it in two minutes**:
  - **Telegram bot**: https://t.me/huginnHQ_bot
  - **Discord invite**: https://discord.com/oauth2/authorize?client_id=1577645747535482890&permissions=0&integration_type=0&scope=bot+applications.commands
  1. Connect your Solana wallet on `/portfolio`, request devnet test USDC from the faucet, and deposit into your vault.
  2. Generate a one-time link code on `/portfolio#connect-chat`, set your per-bet and daily caps, and enable chat betting.
  3. In Telegram or Discord, run `/start`, `/link <code>`, `/markets`, `/bet`, `/portfolio`, `/claim`, `/alerts`, `/live`.

## What it is

Huginn is a platform layer that puts prediction markets inside the chat apps people already use. A fan links Telegram or Discord to a Solana wallet on the website, funds a vault with test USDC, sets a spending cap for chat, then picks a match and backs an outcome from the chat. Goals and red cards arrive as direct messages. After the final whistle the result is posted with public evidence and winners claim into their vault.

Markets are pari-mutuel pools: winners split the pool, so a new market opens with no liquidity provider and no seed capital.

## v1 vs v2

| Capability | v1 (pre-hackathon) | v2 (hackathon) |
| --- | --- | --- |
| Live match intelligence in chats | Yes | Yes |
| Non-custodial user vaults on Solana | — | Yes |
| Delegated chat keys with per-bet & daily caps | — | Yes |
| On-chain parimutuel markets & relayer | — | Yes |
| Two-source resolution + 30-min dispute window | — | Yes |
| Public `/verify/[fixtureId]` proof pages & faucet | — | Yes |

## Status today

| Part | State |
| --- | --- |
| Program on devnet, 11 Rust tests | Working |
| Markets seeded on devnet from real fixtures (football-data.org) | Working |
| Website: wallet connect, vault, faucet, chat linking, markets list, verify | Live |
| Resolver: reads markets and applies lock, propose, finalize | Live |
| Betting and claiming from chat (Telegram & Discord via relayer) | Live |
| Match status & full-time settlement alerts | Live (goal/red-card dispatcher built, not yet active as a live worker) |

This table is updated as each item is proven on devnet.

## Architecture

```
Telegram / Discord  ->  chat adapters  ->  relayer  ->  Huginn program (Solana devnet)
                                                              ^
website (wallet, vault, markets, verify)  --------------------+
resolver (two result sources, lock / propose / finalize)  -----+
```

- `programs/huginn`: Anchor program. Market PDA `[market, operator, market_id]`, user vault, chat key with caps, claim and refund.
- `packages/chain-client`: generated TypeScript client.
- `packages/core`: market connector interface, chat key crypto, alert dispatcher, sports data providers.
- `packages/adapters/telegram`, `packages/adapters/discord`: chat bots.
- `apps/relayer`: submits `place_bet` for linked chats.
- `apps/resolver`: settlement worker with `/health`.
- `apps/web`: Next.js site.
- `scripts/devnet`: deploy, seed markets, check a market, end-to-end run.

## Trust model and limits

- **Devnet only, unaudited**: Deployed on Solana devnet using test USDC. No real funds are at risk.
- **Trusted resolver**: The resolver operator proposes and finalizes match outcomes using two independent result sources (`football-data.org` and TheSportsDB).
- **Dispute window**: 30 minutes between `propose_result` and `finalize_result`.
- **Protocol fee**: 2% of winning profit only (never charged on principal or refunds).
- **Capped chat keys**: Delegated chat keys are encrypted at rest and constrained on-chain by per-bet and daily spending caps. Only the vault owner can withdraw.

## Documentation

- [DOCUMENTATION.md](DOCUMENTATION.md): Architecture, current implementation, and connector interface.
- [INTEGRATION_SETUP.md](INTEGRATION_SETUP.md): Environment variables, Render deployment, and secrets.
- [docs/PITCH.md](docs/PITCH.md): Product overview and hackathon pitch.
- [docs/DEPLOYMENTS.md](docs/DEPLOYMENTS.md): Devnet program and market deployment records.
- [CHANGELOG.md](CHANGELOG.md): Release history (`2.0.0` and `1.0.0`).
- [SECURITY.md](SECURITY.md): Security policy and vulnerability reporting.
- [CONTRIBUTING.md](CONTRIBUTING.md): How to contribute and run checks.

## Run it locally

Requirements: Node 22.6 or newer, Rust and the Solana toolchain for program tests.

```bash
git clone https://github.com/AngelofDea1/Huginn.git
cd Huginn
npm ci
cp .env.example .env     # fill in the values you have; the site builds without them
npm run check            # unit tests, typecheck, lint, Rust tests
npm run build:web
npm run dev --workspace @huginn/web
```

Check a market on devnet:

```bash
npx tsx scripts/devnet/check-market.ts <fixtureId>
```

Seed markets from upcoming fixtures (needs `FOOTBALL_DATA_API_KEY` and the operator resolver keypair):

```bash
npx tsx scripts/devnet/seed-markets.ts
```

## Devnet Proof (Proposed Markets)

| Fixture | Outcome | Propose Tx (Devnet Explorer) | Verification Page |
| --- | --- | --- | --- |
| `558812` | `DRAW` | [`C5YXW3...qXJz4`](https://explorer.solana.com/tx/C5YXW3HBiLzUdEDBjpxmWR9EoVMqyUF9wfiiNp7oA9aDYeUtDtYHWAAdotLMEEJUhmDwPYSAGREoTZiafqqXJz4?cluster=devnet) | [`/verify/558812`](https://www.huginnhq.xyz/verify/558812) |
| `565882` | `HOME` | [`BhJghL...aZ4CA`](https://explorer.solana.com/tx/BhJghLMSfkZh5ynYXKXdJirTAUojHDgy8YH1Y2HaSVadrnXoa24jbFdocpjvjpYLXq6AngkpNCeyrFMJEBaZ4CA?cluster=devnet) (Claim: [`2fVBtP...VuwdA`](https://explorer.solana.com/tx/2fVBtPkn4ECNRm2YT21HtBr2dBkjniBxcH56fn4tKigLc7M8XFvZ91ho3SnRrpiPY39m69FTgJ64fSNsV2vVuwdA?cluster=devnet)) | [`/verify/565882`](https://www.huginnhq.xyz/verify/565882) |
| `558502` | `HOME` | [`2dgBvt...uNA32`](https://explorer.solana.com/tx/2dgBvtLgDac3a8jdqr9BvksEywYKcfCppbatGX4MKL3MZD6LaNCzFXLjrznhVXB4GTxKf1w2wtdafBHbHTTuNA32?cluster=devnet) | [`/verify/558502`](https://www.huginnhq.xyz/verify/558502) |
| `559609` | `AWAY` | [`UJb47H...djgU3`](https://explorer.solana.com/tx/UJb47H2TMR7Yb6NUj85jydpcfBZSBWiDjAKEG6DSpn3EJg5Drk5z2XyENFTrwqhbMRHJZ1UJwjwvMrXNNtdjgU3?cluster=devnet) | [`/verify/559609`](https://www.huginnhq.xyz/verify/559609) |
| `564770` | `DRAW` | [`4zG8te...mChX`](https://explorer.solana.com/tx/4zG8tePrcZYAEYyKhJkVTaXPLuCjc5eDW8VtsPuwEHCCPfBxmMbdDC5NHTZ2hs9uFAdpfbkFvQbn1tSmvYRcmChX?cluster=devnet) | [`/verify/564770`](https://www.huginnhq.xyz/verify/564770) |
| `561979` | `DRAW` | [`5RhVjt...gb2WQ`](https://explorer.solana.com/tx/5RhVjtPn8zPVK4JsavzAk7zs58i2h2kVv5ykQd2Hn5JXtuNpuTVHz6sof84aMD37qLm1ef6f8VbJZyAWzLBgb2WQ?cluster=devnet) | [`/verify/561979`](https://www.huginnhq.xyz/verify/561979) |

## Trust model and limits

- Devnet and test USDC only. No mainnet keys or endpoints are configured.
- Resolution is a trusted service, not trustless. The resolver settles only when two independent sources agree on the final score (Football-Data.org plus TheSportsDB via `huginn:fixturemap:<fixtureId>`, or ESPN's unofficial public soccer scoreboard JSON as a fallback), publishes its evidence, and a dispute window runs before payouts.
- Chat keys are generated server side, stored encrypted with AES-256-GCM, capped per bet and per day, and can be revoked from the Portfolio page. Only the wallet owner can withdraw from a vault.
- Free data tiers are rate limited. The site and bots read from a shared cache, never from the providers directly.

## Tests

```bash
npm test                              # core, profile, Telegram, Discord
npm test --workspace=@huginn/resolver
npm test --workspace=@huginn/relayer
cargo test -p huginn --lib            # program
```

## Licence

MIT. See `LICENSE`.
