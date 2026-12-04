# Huginn — Prediction Markets Inside Every Chat

## Problem
Prediction market users live in Telegram and Discord, but placing a bet forces them to leave chat, connect a wallet on a web app, and manually track live match events. Meanwhile, prediction market operators have no shared distribution layer into chat communities.

## Solution
Huginn brings prediction markets directly into Telegram and Discord:
- **Bet from any chat**: `/markets`, `/bet`, `/portfolio`, `/claim` with delegated, capped chat keys.
- **Multi-operator platform**: Any prediction market can plug in via `MarketConnector` and namespace its markets on-chain.
- **Live alerts & dual-source resolution**: Real-time match alerts to DMs and public evidence-backed settlement.

## Why Solana
Sub-second finality, low transaction fees for small chat bets, and Anchor PDAs that isolate operator markets and user vaults cleanly.

## Demo Flow
1. Connect wallet on `/setup`, fund test USDC vault, link Telegram/Discord, set a capped chat key.
2. Place a pre-match bet from Telegram/Discord via `apps/relayer`.
3. Receive live match alerts in DM.
4. Dual-source resolver proposes result after full time; `/verify/[fixtureId]` displays public evidence.
5. Permissionless `claim` settles winnings directly to the user's vault.
