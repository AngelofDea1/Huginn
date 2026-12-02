# Huginn MarketConnector Specification

Every prediction market operator integrates with Huginn by implementing `MarketConnector` (`packages/core/src/connectors/types.ts`).

## Interface

- `id`: Unique operator identifier (e.g. `huginn-anchor`).
- `name`: Human-readable operator name shown in all bot replies and `/portfolio` groupings.
- `listMarkets()`: Returns open/active `MarketSummary[]` for this operator.
- `quote(marketId, outcome, amount)`: Computes estimated payout and implied odds for a given stake.
- `buildBetTx(wallet, marketId, outcome, amount)`: Returns a base64-encoded unsigned transaction for the user or relayer.
- `getPositions(wallet)`: Returns all `WalletPosition[]` held by `wallet` on this operator.
- `onResult(cb)`: Subscribes to finalized `MarketResultEvent` updates and returns an unsubscribe function.
