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

  private readonly cachedPrices = new Map<string, { HOME: number; AWAY: number }>();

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

    const results: MarketSummary[] = [];
    for (const item of items) {
      if (!item.id || !item.question || !item.outcomePrices) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(item.outcomePrices);
      } catch {
        continue;
      }
      if (!Array.isArray(parsed) || parsed.length < 2) continue;
      const yesPrice = Number(parsed[0]);
      const noPrice = Number(parsed[1]);
      if (!Number.isFinite(yesPrice) || !Number.isFinite(noPrice) || yesPrice <= 0 || noPrice <= 0) {
        continue;
      }
      const volume = Number(item.volumeNum);
      if (!Number.isFinite(volume) || volume <= 0) continue;

      this.cachedPrices.set(String(item.id), { HOME: yesPrice, AWAY: noPrice });
      const kickoffAt = item.endDate
        ? Math.floor(new Date(item.endDate).getTime() / 1000)
        : Math.floor(Date.now() / 1000) + 86_400;

      results.push({
        operatorId: this.id,
        operatorName: this.name,
        marketId: String(item.id),
        fixtureId: Number(item.id) || 0,
        title: item.question,
        kickoffAt,
        status: 'OPEN',
        pools: {
          HOME: Math.round(volume * yesPrice),
          DRAW: 0,
          AWAY: Math.round(volume * noPrice),
        },
      });
    }
    return results;
  }

  async quote(marketId: string, outcome: Outcome, amount: number): Promise<OutcomeQuote> {
    if (amount <= 0) throw new Error('Stake amount must be positive');
    if (outcome === 'DRAW') throw new Error('Polymarket binary markets do not support DRAW');
    const prices = this.cachedPrices.get(marketId);
    if (!prices) throw new Error(`Market ${marketId} price not loaded`);
    const price = prices[outcome];
    const impliedOdds = Number((1 / price).toFixed(2));
    return {
      marketId,
      outcome,
      amount,
      estimatedPayout: Number((amount * impliedOdds).toFixed(2)),
      impliedOdds,
    };
  }

  async buildBetTx(): Promise<BuiltBetTx> {
    throw new Error('Polymarket trading is not enabled; read-only listing');
  }

  async getPositions(): Promise<WalletPosition[]> {
    return [];
  }

  onResult(cb: (event: MarketResultEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}
