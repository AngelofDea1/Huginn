# Huginn environment variables

An environment variable is a named setting a service reads when it starts. Example:

```text
TELEGRAM_BOT_TOKEN=your_private_bot_token
```

Put production values in Render's service settings, not in this file or `render.yaml`. Put local test values in the ignored `.env` file for that adapter. Never send secrets in chat or commit them.

## What exists right now

- `huginn` is the website and API service. It supports signed wallet linking, Redis-backed profiles, devnet market discovery, vault controls, and wallet-confirmed bets.
- `huginn-bot` is the existing WhatsApp match-alert service. WhatsApp betting and wallet linking are not implemented.
- `huginn-telegram` and `huginn-discord` support private wallet linking and profile commands. Their `/bet` command opens the website; users confirm transactions in their wallet.
- The Anchor program has not been deployed or initialized on devnet. The web flow is a prototype and cannot place a real bet until the program, USDC configuration, and markets exist on the selected cluster.
- Turnkey delegated signing, automated chat betting, settlement operations, and a production market indexer are not implemented.

The `render.yaml` file does not prove that any service is running. Check the [Render Dashboard](https://dashboard.render.com) for the existing WhatsApp service, then check its status and URL. The current dashboard service may be named `huginnHQ_bot`, while the blueprint calls it `huginn-bot`; do not sync a change that creates a duplicate WhatsApp service.

## Your full diagram, mapped to the repo

The chat bots are only the entry points. Your diagram also needs a shared backend, football data, wallet authorization, Solana transactions, and persistence.

| Part in your diagram | Current status | Credential status |
|---|---|---|
| Telegram | Private `/link` and `/profile`; `/bet` opens the website | Bot token, webhook secret, fixture API URL, profile API URL, and shared internal token. |
| Discord | Private `/link` and `/profile`; `/bet` opens the website | Application ID, bot token, public key, fixture API URL, profile API URL, and shared internal token. |
| WhatsApp | Existing match-alert bot, separate from betting | Alert-service values only. WhatsApp wallet linking and betting are not implemented. |
| Huginn web | Wallet links, persistent profiles, devnet market reads, and wallet-confirmed transactions | Web origin, session secret, internal token, Upstash Redis, fixture API URL, and optional devnet RPC. |
| Huginn Core | No separate relayer, settlement worker, or production indexer | Not implemented. Direct wallet signing is used by the web prototype. |
| TxLINE | Used by the existing WhatsApp alerts, not by the market program | `TXLINE_API_KEY` is only for that existing service today. |
| football-data.org | Independent final-score source in the target design; not integrated | No key name or value is configured yet. We must implement and verify the provider before asking you to create a key. |
| Huginn Solana program | Anchor prototype; localnet is the default and devnet deployment is not confirmed | Optional devnet RPC URLs. Do not configure a mainnet endpoint. |
| Wallet linking | One-time signed message links a Telegram or Discord identity to a wallet | No wallet key is needed by Huginn. Users sign in their wallet. |
| Personalization | Preferences persist in the web profile when linked; local storage is a fallback | Upstash Redis credentials are required by the web service. |
| Turnkey | Delegated chat signing is not implemented | Do not create Turnkey keys yet. Users must never share seed phrases or private keys. |

### Deployment order

1. Keep the existing WhatsApp service settings intact; do not create a duplicate.
2. Deploy `huginn` and configure the web, Redis, and profile secrets in section 3.
3. Configure the Telegram and Discord services with the website profile URL and the same internal token.
4. Register Telegram's webhook and set Discord's Interactions Endpoint URL.
5. Before testing a bet, separately deploy and initialize the Anchor program on devnet, configure its USDC mint, and create markets. This is not done by the Render deployment.
6. Keep chat betting wallet-confirmed. Turnkey signing, automated settlement, market resolution, and WhatsApp betting need separate implementation and review.

So, there are more integrations than Telegram and WhatsApp. The variables below are separated by what works now versus what must wait for code.

### If Render says `Root directory "wcbot 2" does not exist`

That is a stale setting on the existing Render service, not a Telegram token problem. Open that service's **Settings > Build & Deploy**, clear **Root Directory** so it uses the repository root, and save. For the WhatsApp Docker service, the Dockerfile path should be `packages/adapters/whatsapp/Dockerfile` and the Docker context should be `.`. The current `render.yaml` already declares those paths.

## 1. Telegram read-only pilot

These values enable Telegram commands and live fixture lookup. The bot does not submit transactions; `/bet` sends users to the wallet-confirmed website flow.

| Variable | Secret? | What it is | How to get it |
|---|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Yes | Lets Huginn call Telegram as your bot | Message [@BotFather](https://t.me/BotFather), send `/newbot`, follow the prompts, and save the token privately. |
| `TELEGRAM_WEBHOOK_SECRET` | Yes | Lets Huginn reject fake webhook requests | On your Mac, run `openssl rand -hex 32`. Keep the output private. |
| `TELEGRAM_WEBHOOK_URL` | No | Used only by the local webhook-registration command | After deployment, use the Render service URL plus `/telegram/webhook`. It is not required in Render's environment. |
| `HUGINN_API_URL` | No | Existing live-fixture API base URL | Copy the public HTTPS URL for the existing WhatsApp service. Do not add a path. |
| `PORT` | No | Local server port | Local example uses `3001`. Render supplies the production port automatically. |

### Where to enter them

**Production in Render**

1. Push the config to GitHub and sync the Render Blueprint.
2. Deploy `huginn-telegram`.
3. In Render, open **huginn-telegram > Environment > Add Environment Variable**.
4. Enter the Telegram token and webhook secret, plus `HUGINN_API_URL`, `HUGINN_PROFILE_API_URL`, and `HUGINN_INTERNAL_API_TOKEN` as described in section 3. Do not put secret values in `render.yaml`.
5. After deploy, copy the service's HTTPS URL. Confirm `https://your-service.onrender.com/health` responds.

**Local test on your Mac**

1. Copy `packages/adapters/telegram/.env.example` to `packages/adapters/telegram/.env`.
2. Put the token, webhook secret, and full webhook URL in that `.env` file.
3. From the repository root, run:

   ```sh
   npm run set-webhook --workspace=@huginn/telegram-adapter
   ```

That command registers the webhook with Telegram. Run it only after the deployed HTTPS health check works. `/live` and `/schedule` read fixtures from the existing service; `/markets` previews fixture information. `/link` and `/profile` are private. `/bet` opens the Huginn website, where the user reviews and signs with their own wallet.

## 2. Discord read-only pilot

The adapter verifies Discord's signed interactions, registers slash commands when it starts, and uses the existing fixture API. It does not need a Discord gateway connection or administrator permissions.

| Variable | Secret? | What it is | Where to get it |
|---|---|---|---|
| `DISCORD_APPLICATION_ID` | No | Identifies your Discord application | Developer Portal > **General Information**. |
| `DISCORD_BOT_TOKEN` | Yes | Lets the adapter register slash commands on startup | Developer Portal > **Bot** > Reset Token. Keep it private. |
| `DISCORD_PUBLIC_KEY` | No | Verifies that interaction requests came from Discord | Developer Portal > **General Information**. |
| `HUGINN_API_URL` | No | Existing live-fixture API base URL | Use the same WhatsApp service URL set on the website and Telegram. |

### Set it up

1. Create a Discord application in the [Discord Developer Portal](https://discord.com/developers/applications).
2. Under **General Information**, copy the Application ID and Public Key.
3. Under **Bot**, create the bot and copy its token. Do not give it Administrator permission.
4. In the installation settings, enable guild and user installs. Use the `bot` and `applications.commands` scopes when adding it to your test server.
5. In Render, deploy `huginn-discord` and add the four Discord values above, plus `HUGINN_PROFILE_API_URL` and `HUGINN_INTERNAL_API_TOKEN` from section 3.
6. In the Discord application settings, set **Interactions Endpoint URL** to `https://your-discord-service.onrender.com/discord/interactions`. Discord verifies the endpoint during setup.
7. Check `https://your-discord-service.onrender.com/health`, then try `/live`, `/schedule`, and `/markets`.

The bot token is used only to register commands at service startup. `/markets` is a fixture preview, not a live prediction market. `/link` and `/profile` reply privately; `/bet` opens the website for wallet confirmation.

## 3. Huginn web, profiles, and wallet flow

These settings enable persistent profiles and the web wallet flow. They do not deploy the Anchor program or make markets available.

| Variable | Service | What to enter |
|---|---|---|
| `HUGINN_WEB_URL` | `huginn` | The website's public HTTPS origin, with no path or trailing route. |
| `HUGINN_API_URL` | `huginn`, `huginn-telegram`, `huginn-discord` | The existing WhatsApp fixture service's public HTTPS origin. |
| `HUGINN_SESSION_SECRET` | `huginn` | A new random value of at least 32 characters. Keep it private. |
| `HUGINN_INTERNAL_API_TOKEN` | `huginn`, `huginn-telegram`, `huginn-discord` | One shared random value, at least 32 characters. Use exactly the same value on all three services. |
| `UPSTASH_REDIS_REST_URL` | `huginn` | Upstash REST URL. |
| `UPSTASH_REDIS_REST_TOKEN` | `huginn` | Secret REST token for that Upstash database. |
| `HUGINN_PROFILE_API_URL` | `huginn-telegram`, `huginn-discord` | The same public website origin entered as `HUGINN_WEB_URL`. |
| `HUGINN_SOLANA_RPC_URL` | `huginn` | Optional server-side devnet RPC URL. If omitted, the app uses the configured public RPC fallback. |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | `huginn` | Optional browser-side devnet RPC URL. This value is visible in the website bundle; only use an endpoint intended for public client use. |

Generate two different secrets locally, then enter them directly in Render. Do not paste them into chat:

```sh
openssl rand -hex 32
openssl rand -hex 32
```

In Render, open each named service's **Environment** settings and add the values. The web profile service needs Redis credentials and the session secret; the existing `huginn-bot` also uses Redis for its own state. You may use the same Upstash database or a separate one. Copy the internal token to the web, Telegram, and Discord services. Set `HUGINN_PROFILE_API_URL` on Telegram and Discord to the web service URL; keep `HUGINN_API_URL` pointed at the existing fixture service. Redeploy after changing variables. If you set `NEXT_PUBLIC_SOLANA_RPC_URL`, rebuild the web service so the browser bundle receives it.

For local development, copy `apps/web/.env.example` to `apps/web/.env.local`. The adapter examples are `packages/adapters/telegram/.env.example` and `packages/adapters/discord/.env.example`. Use different random values from production.

Wallet linking asks the user's wallet to sign a one-time message; Huginn never receives the wallet's private key. Preferences are stored against the linked wallet in Redis. The web bet flow is wallet-confirmed, not automatic. The Solana client defaults to devnet. The program has not been deployed or initialized there, so live betting will remain unavailable until the program, USDC configuration, and markets are separately deployed and verified.

## 4. Existing WhatsApp alerts: existing service only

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

### Connect the website and chat pilots to the existing service

The website's live-chat and push pages use same-origin `/api` requests. The Telegram and Discord adapters also use `/api/live`. Set `HUGINN_API_URL` on **huginn**, **huginn-telegram**, and **huginn-discord** to the public HTTPS URL of the WhatsApp alert service already in your dashboard (it may be named `huginnHQ_bot`), without a path. Use the existing service URL; do not create a duplicate just to match the YAML name. Save and redeploy those services. This connects them to existing fixture/chat data; it does not add prediction-market or betting functionality.

## 5. Do not create these keys yet

They are for integrations that have not been implemented. Creating them now will not connect anything.

| Integration | Future variable names | Where the credentials will come from |
|---|---|---|
| Turnkey chat signer | `TURNKEY_ORGANIZATION_ID`, `TURNKEY_API_PUBLIC_KEY`, `TURNKEY_API_PRIVATE_KEY` | Create a development organization and API key in the [Turnkey dashboard](https://app.turnkey.com) after the signing integration is built. Keep the private key in Render only. |
| WhatsApp Cloud API | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN` | These names appear in the example file, but the current Baileys adapter does not use them. Do not create them for betting yet. |

Users must never give Huginn a seed phrase or wallet private key. No external prediction-market API key is needed for the current first-party market prototype.

## Safety and rollout

- Do not paste credentials into chat, screenshots, issues, or commits.
- Use Render **Environment** for deployed services and ignored `.env` files only for local testing.
- Do not put secrets in `render.yaml`, `.env.example`, or frontend code.
- The Render service names are configuration, not proof of deployment. Confirm them in the Render Dashboard.
- This work did not register a Telegram webhook, configure a Discord application, send a transaction, or deploy the program.

## Official setup links

- [Telegram bot token](https://core.telegram.org/bots/tutorial#obtain-your-bot-token), [webhooks](https://core.telegram.org/bots/api#setwebhook)
- [Discord bot quick start](https://discord.com/developers/docs/getting-started)
- [Turnkey quick start](https://docs.turnkey.com/get-started/quickstart)
- [Helius quick start](https://www.helius.dev/docs/quickstart)
- [Meta WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started)
