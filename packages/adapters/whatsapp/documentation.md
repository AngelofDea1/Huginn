# WhatsApp adapter notes

This package is the existing WhatsApp delivery adapter retained during Huginn's migration to a chat-first Solana prediction market.

## Existing capabilities

- Baileys connection and message routing in `src/services/whatsapp.js` and `src/handlers/webhook.js`.
- Match telemetry and fixture access in `src/services/txline.js`, `src/services/sse.js`, and `src/services/matchPoller.js`.
- AI commentary and optional voice notes in `src/services/ai.js` and `src/services/tts.js`.
- Match follows and alert preferences in `src/utils/store.js` and `src/utils/subscriptionStore.js`.

The old `/predict` command is a free team-pick feature, not a financial position. It must not be used as a substitute for the on-chain market program.

## Migration boundaries

The adapter should translate chat commands and confirmation callbacks into core API requests. It must not keep balances, authorize withdrawals, or decide match outcomes. Private balances, link steps, and claim/withdraw links must never be posted into group chats.

WhatsApp Cloud API group availability and messaging policies must be checked before using it as a production betting channel. Baileys is retained as a development fallback, not a production guarantee.
