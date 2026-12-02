# Discord adapter

The adapter verifies Discord Ed25519 interaction signatures, answers slash commands, and registers the commands when it starts. Wallet linking and profile responses are private. `/bet` opens the web flow for a wallet-confirmed action; it does not sign or submit a bet from Discord. Market connector support and a deployed on-chain market are not available yet.

`/live` and `/schedule` read fixture data from `HUGINN_API_URL`. Wallet profiles use `HUGINN_PROFILE_API_URL` and the shared `HUGINN_INTERNAL_API_TOKEN`.

See the root [integration setup guide](../../../INTEGRATION_SETUP.md) for Discord app creation, deployment configuration, and current limits.

## Local setup

Copy `.env.example` to `.env` and set `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `HUGINN_API_URL`, `HUGINN_PROFILE_API_URL`, and `HUGINN_INTERNAL_API_TOKEN`. Do not commit `.env` or paste credentials into chat.

Run the service:

```sh
npm run dev --workspace=@huginn/discord-adapter
```

Set the Discord application's Interactions Endpoint URL to the deployed service's `/discord/interactions` URL. The HTTPS endpoint must be reachable before Discord can verify it.

Run adapter tests with:

```sh
npm run test:discord
```
