import type {
  BuiltBetTx,
  MarketConnector,
  MarketResultEvent,
  MarketSummary,
  Outcome,
  OutcomeQuote,
  WalletPosition,
} from './types.ts';

export class HuginnAnchorConnector implements MarketConnector {
  readonly id = 'huginn-anchor';
  readonly name = 'Huginn';
  private readonly markets: MarketSummary[];
  private readonly positions = new Map<string, WalletPosition[]>();
  private readonly listeners = new Set<(event: MarketResultEvent) => void>();

  constructor(initialMarkets: MarketSummary[] = []) {
    this.markets = initialMarkets;
  }

  async listMarkets(): Promise<MarketSummary[]> {
    return this.markets.filter((m) => m.status === 'OPEN');
  }

  async quote(marketId: string, outcome: Outcome, amount: number): Promise<OutcomeQuote> {
    if (amount <= 0) throw new Error('Stake amount must be positive');
    const market = this.markets.find((m) => m.marketId === marketId);
    if (!market) throw new Error(`Market ${marketId} not found on ${this.name}`);

    const totalPool = market.pools.HOME + market.pools.DRAW + market.pools.AWAY + amount;
    const outcomePool = market.pools[outcome] + amount;
    const impliedOdds = Number((totalPool / outcomePool).toFixed(2));
    return {
      marketId,
      outcome,
      amount,
      estimatedPayout: Number((amount * impliedOdds).toFixed(2)),
      impliedOdds,
    };
  }

  async buildBetTx(
    wallet: string,
    marketId: string,
    outcome: Outcome,
    amount: number
  ): Promise<BuiltBetTx> {
    await this.quote(marketId, outcome, amount);
    const payload = JSON.stringify({ operatorId: this.id, wallet, marketId, outcome, amount });
    return {
      operatorId: this.id,
      marketId,
      outcome,
      amount,
      serializedTxBase64: Buffer.from(payload).toString('base64'),
    };
  }

  async getPositions(wallet: string): Promise<WalletPosition[]> {
    return this.positions.get(wallet) ?? [];
  }

  onResult(cb: (event: MarketResultEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}
