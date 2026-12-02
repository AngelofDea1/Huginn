import type {
  BuiltBetTx,
  MarketConnector,
  MarketResultEvent,
  MarketSummary,
  Outcome,
  OutcomeQuote,
  WalletPosition,
} from './types.ts';

/** Mock external prediction market connector with a distinct external shape. */
export class MockExternalConnector implements MarketConnector {
  readonly id = 'mock-external';
  readonly name = 'Mock External Market';
  private readonly listeners = new Set<(event: MarketResultEvent) => void>();

  async listMarkets(): Promise<MarketSummary[]> {
    return [
      {
        operatorId: this.id,
        operatorName: this.name,
        marketId: 'ext-1',
        fixtureId: 9001,
        title: 'Mock: Spain vs Germany',
        kickoffAt: Math.floor(Date.now() / 1000) + 7200,
        status: 'OPEN',
        pools: { HOME: 400, DRAW: 200, AWAY: 400 },
      },
    ];
  }

  async quote(marketId: string, outcome: Outcome, amount: number): Promise<OutcomeQuote> {
    if (amount <= 0) throw new Error('Stake amount must be positive');
    return {
      marketId,
      outcome,
      amount,
      estimatedPayout: Number((amount * 1.9).toFixed(2)),
      impliedOdds: 1.9,
    };
  }

  async buildBetTx(
    wallet: string,
    marketId: string,
    outcome: Outcome,
    amount: number
  ): Promise<BuiltBetTx> {
    const payload = JSON.stringify({ external: true, wallet, marketId, outcome, amount });
    return {
      operatorId: this.id,
      marketId,
      outcome,
      amount,
      serializedTxBase64: Buffer.from(payload).toString('base64'),
    };
  }

  async getPositions(): Promise<WalletPosition[]> {
    return [];
  }

  onResult(cb: (event: MarketResultEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}
