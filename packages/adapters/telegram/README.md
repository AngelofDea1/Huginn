# Telegram adapter

The webhook is a read-only pilot. `/live` and `/schedule` read fixtures from `HUGINN_API_URL`; `/markets` shows upcoming fixtures as previews only. Wallet linking and betting are disabled.

See the root [integration setup guide](../../../INTEGRATION_SETUP.md) for the steps to create a bot, configure Render secrets, deploy, and register its webhook.

## Local setup

Copy `.env.example` to `.env`, then set `TELEGRAM_BOT_TOKEN`, a private `TELEGRAM_WEBHOOK_SECRET`, and `HUGINN_API_URL`. Do not commit `.env` or paste credentials into chat.

Run the service:

```sh
npm run dev --workspace=@huginn/telegram-adapter
```

After deploying the service behind HTTPS, set `TELEGRAM_WEBHOOK_URL` to its `/telegram/webhook` endpoint and register it:

```sh
npm run set-webhook --workspace=@huginn/telegram-adapter
```

This registration command was not run. The adapter cannot place bets. Wallet linking, Turnkey signing, market reads, and transaction simulation still need implementation and devnet testing.

Run adapter tests with:

```sh
npm run test:telegram
```
