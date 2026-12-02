import type {
  BuiltBetTx,
  MarketConnector,
  MarketResultEvent,
  MarketSummary,
  Outcome,
  OutcomeQuote,
  WalletPosition,
} from './types.ts';

const GAMMA_API_URL =
  'https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=15';

interface GammaMarket {
  id: string;
  question?: string;
  endDate?: string;
  outcomePrices?: string;
  volumeNum?: number;
}

export class PolymarketConnector implements MarketConnector {
  readonly id = 'polymarket-gamma';
  readonly name = 'Polymarket';
  private readonly fetchImpl: typeof fetch;
  private readonly listeners = new Set<(event: MarketResultEvent) => void>();

  constructor(fetchImpl: typeof fetch = fetch) {
    this.fetchImpl = fetchImpl;
  }

  async listMarkets(): Promise<MarketSummary[]> {
    const res = await this.fetchImpl(GAMMA_API_URL, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      throw new Error(`Polymarket Gamma API returned HTTP ${res.status}`);
    }
    const items = (await res.json()) as GammaMarket[];
    if (!Array.isArray(items)) return [];

    return items
      .filter((item) => item.id && item.question)
      .map((item) => {
        let yesPrice = 0.5;
        let noPrice = 0.5;
        try {
          const parsed = JSON.parse(item.outcomePrices || '[]');
          if (Array.isArray(parsed) && parsed.length >= 2) {
            yesPrice = Number(parsed[0]) || 0.5;
            noPrice = Number(parsed[1]) || 0.5;
          }
        } catch {
          // keep default 50/50
        }
        const volume = Number(item.volumeNum) || 1000;
        const kickoffAt = item.endDate
          ? Math.floor(new Date(item.endDate).getTime() / 1000)
          : Math.floor(Date.now() / 1000) + 86_400;

        return {
          operatorId: this.id,
          operatorName: this.name,
          marketId: String(item.id),
          fixtureId: Number(item.id) || 0,
          title: item.question!,
          kickoffAt,
          status: 'OPEN',
          pools: {
            HOME: Math.round(volume * yesPrice),
            DRAW: 0,
            AWAY: Math.round(volume * noPrice),
          },
        };
      });
  }

  async quote(marketId: string, outcome: Outcome, amount: number): Promise<OutcomeQuote> {
    if (amount <= 0) throw new Error('Stake amount must be positive');
    return {
      marketId,
      outcome,
      amount,
      estimatedPayout: Number((amount * 1.95).toFixed(2)),
      impliedOdds: 1.95,
    };
  }

  async buildBetTx(
    wallet: string,
    marketId: string,
    outcome: Outcome,
    amount: number
  ): Promise<BuiltBetTx> {
    const payload = JSON.stringify({ operatorId: this.id, wallet, marketId, outcome, amount });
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
