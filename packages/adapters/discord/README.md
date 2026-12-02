# Discord adapter

The adapter verifies Discord Ed25519 interaction signatures, answers slash commands, and registers the commands when it starts. `/live` and `/schedule` read fixture data from `HUGINN_API_URL`; `/markets` is a fixture preview only. Wallet linking and betting are disabled.

See the root [integration setup guide](../../../INTEGRATION_SETUP.md) for Discord app creation, Render configuration, and the current integration limits.

## Local setup

Copy `.env.example` to `.env` and set `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, and `HUGINN_API_URL`. Do not commit `.env` or paste credentials into chat.

Run the service:

```sh
npm run dev --workspace=@huginn/discord-adapter
```

The adapter registers its global slash commands on startup. Set the Discord application's Interactions Endpoint URL to the deployed service's `/discord/interactions` URL. The HTTPS endpoint must be reachable before Discord can verify it.

Run adapter tests with:

```sh
npm run test:discord
```
