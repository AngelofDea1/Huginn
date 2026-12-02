# Huginn environment variables

An environment variable is a named setting a service reads when it starts. Example:

```text
TELEGRAM_BOT_TOKEN=your_private_bot_token
```

Put production values in Render's service settings, not in this file or `render.yaml`. Put local test values in the ignored `.env` file for that adapter. Never send secrets in chat or commit them.

## What exists right now

- `huginn` is the planned Render service for the website. Its live chat and push APIs proxy to the existing WhatsApp service when `HUGINN_API_URL` is configured; this does not enable betting.
- `huginn-bot` is the existing WhatsApp match-alert service.
- `huginn-telegram` is declared in `render.yaml`, but only becomes a Render service after the config is pushed, synced, and deployed.
- The Telegram bot only replies with pilot/status text. Discord, wallet linking, Turnkey signing, betting, settlement, and the chain indexer are not live.

The `render.yaml` file does not prove that any service is running. Check the [Render Dashboard](https://dashboard.render.com) for services named `huginn` and `huginn-bot`, then check their status and URLs. Do not create duplicates. The current Telegram config is local and has not been pushed.

## Your full diagram, mapped to the repo

The chat bots are only the entry points. Your diagram also needs a shared backend, football data, wallet authorization, Solana transactions, and persistence.

| Part in your diagram | Current status | Credential status |
|---|---|---|
| Telegram | Status-reply prototype, not connected to markets | Bot token and webhook secret are enough for a status-only pilot. |
| Discord | Adapter not built | No Discord credentials needed yet. |
| WhatsApp | Existing match-alert bot, separate from betting | Existing alert-service values are listed below. Betting and the safe session setup are not ready. |
| Huginn Core | Shared backend, relayer, settlement worker, and chain indexer are not implemented | No Core credentials to enter yet. |
| TxLINE | Used by the existing WhatsApp alerts, not by the market program | `TXLINE_API_KEY` is only for that existing service today. |
| football-data.org | Independent final-score source in the target design; not integrated | No key name or value is configured yet. We must implement and verify the provider before asking you to create a key. |
| Huginn Solana program | Anchor prototype; localnet is the default and no deployment is confirmed | No RPC, deployer, resolver, or relayer credentials are configured. |
| Wallet and Turnkey | Wallet linking and delegated signing are not implemented | Do not create Turnkey keys yet. Users must never share seed phrases or private keys. |
| Storage | Upstash is used by the existing WhatsApp service; shared user/chat/market storage is not implemented | Upstash values below apply to `huginn-bot`, not a finished Huginn Core. |
| Huginn web | Website and live-chat UI; live data and chat proxy to the existing WhatsApp alert service | Set `HUGINN_API_URL` to that service's public URL on the `huginn` Render service. No wallet or market betting is connected. |

### Build order

1. Fix and confirm the existing Render service. The current `wcbot 2` error is a stale Root Directory setting on that service.
2. Deploy the Telegram status prototype if you want to test the bot. This does not enable betting.
3. Build the shared Core, storage, and data adapters for TxLINE plus the independent final-score source.
4. Connect the Core to the program on devnet. Add wallet approval, Turnkey signing limits, relayer, simulation, and indexing before any chat bet can work.
5. Connect Telegram to that tested flow, then add Discord.
6. Add WhatsApp betting only after its official group support and safe account/session flow are validated. Keep the existing alerts separate.

So, there are more integrations than Telegram and WhatsApp. The variables below are separated by what works now versus what must wait for code.

### If Render says `Root directory "wcbot 2" does not exist`

That is a stale setting on the existing Render service, not a Telegram token problem. Open that service's **Settings > Build & Deploy**, clear **Root Directory** so it uses the repository root, and save. For the WhatsApp Docker service, the Dockerfile path should be `packages/adapters/whatsapp/Dockerfile` and the Docker context should be `.`. The current `render.yaml` already declares those paths.

## 1. Telegram pilot: set these first

These are the only new credentials needed to test the Telegram status bot.

| Variable | Secret? | What it is | How to get it |
|---|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Yes | Lets Huginn call Telegram as your bot | Message [@BotFather](https://t.me/BotFather), send `/newbot`, follow the prompts, and save the token privately. |
| `TELEGRAM_WEBHOOK_SECRET` | Yes | Lets Huginn reject fake webhook requests | On your Mac, run `openssl rand -hex 32`. Keep the output private. |
| `TELEGRAM_WEBHOOK_URL` | No | The public address Telegram sends updates to | After deployment, use the Render service URL plus `/telegram/webhook`. Example shape: `https://your-service.onrender.com/telegram/webhook`. |
| `PORT` | No | Local server port | Local example uses `3001`. Render supplies the production port automatically. |

### Where to enter them

**Production in Render**

1. Push the config to GitHub and sync the Render Blueprint.
2. Deploy `huginn-telegram`.
3. In Render, open **huginn-telegram > Environment > Add Environment Variable**.
4. Enter `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET`, with the values you saved. Do not put their values in `render.yaml`.
5. After deploy, copy the service's HTTPS URL. Confirm `https://your-service.onrender.com/health` responds.

**Local test on your Mac**

1. Copy `packages/adapters/telegram/.env.example` to `packages/adapters/telegram/.env`.
2. Put the token, webhook secret, and full webhook URL in that `.env` file.
3. From the repository root, run:

   ```sh
   npm run set-webhook --workspace=@huginn/telegram-adapter
   ```

That command registers the webhook with Telegram. Run it only after the deployed HTTPS health check works. `/start` can then test the status bot. It cannot place bets.

## 2. Existing WhatsApp alerts: `huginn-bot` only

These values belong under **Render > huginn-bot > Environment**. They support the existing football match-alert service, not WhatsApp betting.

| Variable | Needed? | What it is | How to get it |
|---|---|---|---|
| `TXLINE_API_KEY` | For live fixtures and scores | TxLINE API access | Request or activate an API token with [TxLINE](https://txline.txodds.com). The adapter gets its guest JWT automatically. You do not need `TXLINE_JWT`. |
| `UPSTASH_REDIS_REST_URL` | Required for saved bot state | Redis database address | Create a database at the [Upstash console](https://console.upstash.com), then copy its REST URL. |
| `UPSTASH_REDIS_REST_TOKEN` | Required for saved bot state | Redis database password | Copy the REST token for that Upstash database. Treat it as secret. |
| `GROQ_API_KEY` | Optional | AI football answers and commentary | Create a key at [Groq](https://console.groq.com/keys). |
| `ELEVENLABS_API_KEY` | Optional | Voice notes | Create a key in [ElevenLabs API settings](https://elevenlabs.io/app/settings/api-keys). |
| `VAPID_PUBLIC_KEY` | For web push | Public half of a push-notification key pair | Generate a fresh pair with the command below. |
| `VAPID_PRIVATE_KEY` | For web push | Private half of the same pair | Store only in Render secrets. A key was previously embedded in source, so use a new pair. Existing push subscribers may need to subscribe again. |
| `VAPID_EMAIL` | No | Contact address associated with web push | Current Render config sets this for you. |
| `PUSH_SEND_SECRET` | For protected push-test endpoint | Admin-only password | Generate a unique value with `openssl rand -hex 32`. |
| `RESET_SECRET` | For protected reset endpoint | Admin-only password | Generate a different value with `openssl rand -hex 32`. |
| `WA_AUTH_DATA` | Not ready to set | Baileys linked-device session, not an API key | Do not reconnect yet. The repo has no safe QR-to-secret setup flow. First unlink the old device in WhatsApp under **Settings > Linked devices**. |

Generate the VAPID pair locally. The output contains a private value, so do not paste it into chat:

```sh
npm exec --workspace=@huginn/whatsapp-adapter -- web-push generate-vapid-keys
```

`TXLINE_BASE_URL`, `WA_NUMBER`, `PORT`, and `NODE_ENV` are already declared in the Render config. `TXLINE_JWT` is fetched automatically and is not needed. Enter only the values you actually have in **huginn-bot > Environment**. Optional AI and voice keys can be left blank.

### Connect the website to the existing service

The website's live-chat and push pages use same-origin `/api` requests. On **Render > huginn > Environment**, set `HUGINN_API_URL` to the public HTTPS URL shown for the WhatsApp alert service already running in your dashboard (it may be named `huginnHQ_bot`), without a path (for example, `https://your-service.onrender.com`). Use the existing service URL; do not create a duplicate just to match the YAML name. Save and redeploy `huginn`. This connects the website UI to the existing alert/chat backend; it does not add prediction-market or betting functionality.

## 3. Do not create these keys yet

They are for integrations that have not been implemented. Creating them now will not connect anything.

| Integration | Future variable names | Where the credentials will come from |
|---|---|---|
| Discord | `DISCORD_APPLICATION_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_BOT_TOKEN` | Create an app in the [Discord Developer Portal](https://discord.com/developers/applications). Application ID and Public Key are under **General Information**; bot token is under **Bot**. |
| Turnkey chat signer | `TURNKEY_ORGANIZATION_ID`, `TURNKEY_API_PUBLIC_KEY`, `TURNKEY_API_PRIVATE_KEY` | Create a development organization and API key in the [Turnkey dashboard](https://app.turnkey.com) after the signing integration is built. Keep the private key in Render only. |
| Solana RPC | `SOLANA_RPC_URL` | Create a **devnet** endpoint in the [Helius dashboard](https://dashboard.helius.dev/signup) or another RPC provider after the chain adapter is built. |
| WhatsApp Cloud API | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN` | These names appear in the example file, but the current Baileys adapter does not use them. Do not create them for betting yet. |

Users must never give Huginn a seed phrase or wallet private key. No external prediction-market API key is needed for the current first-party market prototype.

## Safety and rollout

- Do not paste credentials into chat, screenshots, issues, or commits.
- Use Render **Environment** for deployed services and ignored `.env` files only for local testing.
- Do not put secrets in `render.yaml`, `.env.example`, or frontend code.
- The Render service names are configuration, not proof of deployment. Confirm them in the Render Dashboard.
- No new Telegram bot is connected, no Telegram webhook is registered, and no transaction or deployment was performed as part of this setup.

## Official setup links

- [Telegram bot token](https://core.telegram.org/bots/tutorial#obtain-your-bot-token), [webhooks](https://core.telegram.org/bots/api#setwebhook)
- [Discord bot quick start](https://discord.com/developers/docs/getting-started)
- [Turnkey quick start](https://docs.turnkey.com/get-started/quickstart)
- [Helius quick start](https://www.helius.dev/docs/quickstart)
- [Meta WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started)
