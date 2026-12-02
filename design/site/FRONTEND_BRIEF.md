# Frontend brief for apps/web

Goal: replace the current pages with the 15 pages in this folder. Same fonts as today (Geist Pixel Line headings, Inter body), same Huginn green, no gradients, no emojis, no em dashes, no labels above headings.

## Page map (new route <- source file)
- / <- index.html
- /markets <- Markets.html (list, filter chips, links to /live and /leaderboard)
- /markets/[operator]/[market] <- Match.html (bet panel; estimate updates as pick and amount change)
- /start <- Start.html (wallet, fund, link chat, chat key limits; one task per screen)
- /account <- Account.html (tabs: Positions, Vault, Chats, Chat key, Alerts)
- /for-markets <- ForMarkets.html (request form posts to /api/huginn/partner-requests, new)
- /docs <- Docs.html
- /playground <- Playground.html
- /verify/[marketId] <- Verify.html (two score sources, timeline, settlement tx)
- /link <- Link.html (one-time link from Telegram or Discord)
- /operator <- Operator.html (only for signed-in operators)
- /legal <- Legal.html (privacy, terms, responsible use; needs lawyer review)
- /live <- Live.html
- /leaderboard <- Leaderboard.html (hide from nav until it reads real data)
- not-found.tsx <- NotFound.html

## Delete
/setup, /wallet, /portfolio, /chats, /dashboard, /partner/connect, /features, /commands, /integrations, /live-chat, /privacy, /terms, /responsible-use and the second tab bar (Overview, Portfolio, Chats, Wallet).

## Navigation
Markets, Playground, For markets, Docs, then Account and a Get started button on the right.

## Remove copy
Every "not configured", "preview", "not live", "no connectors are live" and "nothing is submitted" line. Show real data, or a plain empty state with one button.

## Wire up
- Connect wallet and Sign and link buttons use the existing wallet and link-challenge routes.
- Deposit and Withdraw use the chain client.
- Bet panel: Confirm in wallet builds the place_bet transaction. Estimate formula: amount * (total + amount) / (outcome pool + amount).
- Chat key tab reads and writes set_chat_key and revoke_chat_key.
- Alerts tab saves to the profile preferences.
- Markets and Match read from /api/huginn/markets. Fix the fixture service config so this is never empty.

## Rules for every page
Centered section headings, one primary button per section, max width 1120px, 44px minimum touch targets, text contrast 4.5:1, stacks to one column under 860px. Placeholders in square brackets are for real data.
