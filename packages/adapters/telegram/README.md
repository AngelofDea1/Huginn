# Telegram adapter

The adapter verifies the configured webhook secret and handles private wallet-link/profile interactions. `/bet` opens the web flow, where a user would confirm an action with their own wallet. It does not sign or submit a bet from chat. Market connector support and a deployed on-chain market are not available yet.

`/live` and `/schedule` read fixture data from `HUGINN_API_URL`. Wallet profiles use `HUGINN_PROFILE_API_URL` and the shared `HUGINN_INTERNAL_API_TOKEN`.

See the root [integration setup guide](../../../INTEGRATION_SETUP.md) for provider credentials, deployment settings, and current limits.

## Local setup

Copy `.env.example` to `.env`, then set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `HUGINN_API_URL`, `HUGINN_PROFILE_API_URL`, and `HUGINN_INTERNAL_API_TOKEN`. Do not commit `.env` or paste credentials into chat.

Run the service:

```sh
npm run dev --workspace=@huginn/telegram-adapter
```

After deploying the service behind HTTPS, set `TELEGRAM_WEBHOOK_URL` to its `/telegram/webhook` endpoint and register it:

```sh
npm run set-webhook --workspace=@huginn/telegram-adapter
```

Run adapter tests with:

```sh
npm run test:telegram
```
