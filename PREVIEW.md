# Huginn product preview

Huginn is evolving from a live football companion into a prediction-market experience inside the match chats fans already use.

## Planned match flow

- Connect a Solana wallet on the Huginn site, fund a personal USDC vault, and authorize an expiring chat key with per-bet and daily caps.
- In a Telegram group, `/bet brazil 5` creates a clear intent and confirmation button. The relayer submits the capped bet; the response links to the on-chain transaction.
- Pool totals and live match alerts are shared across rooms. Kickoff locks betting in the program, not in the chat bot.
- After full time, the resolver cross-checks two score sources, proposes the result, and publishes an evidence page. Users claim or refund through their vault.

## Current vs planned

The existing WhatsApp service provides football match telemetry, commentary, and chat delivery. The Telegram package now has an authenticated webhook transport for pilot/status replies, but wallet linking, market data, and betting are disabled. The wallet flow, Anchor market program, independent score verification, and evidence page are prototypes, not production-ready.

The first demo target is local/devnet with test USDC. No platform credentials or deployment are configured. The resolver is trusted; public evidence does not make settlement trustless.
