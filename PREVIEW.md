# Huginn product preview

Huginn is building a shared chat interface for independent Solana prediction markets. It aims to connect one person's identity and preferences across multiple markets and chat rooms, while keeping each market's identity visible.

## Preview pages

- Home: product overview for users and market teams.
- For markets: proposed connection flow and current integration status.
- Playground: local examples of market context in a chat. Nothing is sent.
- Docs: proposed connector capabilities.
- Markets: the current first-party devnet market interface.
- Wallet: message-signature linking and the separate on-chain vault prototype.
- Setup: local or wallet-linked alert preferences.
- Result evidence: a sample page without a live market result.

## What is not live

The Playground is local only. External market connectors, the connector SDK, and partner onboarding are not implemented. The Anchor program has not been deployed or initialized on devnet, so the wallet transaction prototype cannot access a live market. Telegram and Discord chat links do not make those missing market systems live.

The existing WhatsApp football-alert service remains separate. It has not been replaced by the web preview.
