# Telegram adapter

The webhook transport is a pilot prototype. `/start`, `/help`, `/markets`, `/wallet`, `/bet`, and `/status` return status text only. It is not connected to a wallet, market data, Turnkey, or the Huginn program.

See the root [integration setup guide](../../../INTEGRATION_SETUP.md) for the steps to create a bot, configure Render secrets, deploy, and register its webhook.

## Local setup

Copy `.env.example` to `.env`, then set `TELEGRAM_BOT_TOKEN` and a private `TELEGRAM_WEBHOOK_SECRET`. Do not commit `.env` or paste credentials into chat.

Run the service:

```sh
npm run dev --workspace=@huginn/telegram-adapter
```

After deploying the service behind HTTPS, set `TELEGRAM_WEBHOOK_URL` to its `/telegram/webhook` endpoint and register it:

```sh
npm run set-webhook --workspace=@huginn/telegram-adapter
```

This registration command was not run. Chat betting stays disabled until wallet linking, Turnkey signing, market reads, and transaction simulation are implemented and tested on devnet.

Run adapter tests with:

```sh
npm run test:telegram
```
