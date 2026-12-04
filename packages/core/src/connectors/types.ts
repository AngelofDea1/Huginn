export type Outcome = 'HOME' | 'DRAW' | 'AWAY';

export interface MarketSummary {
  operatorId: string;
  operatorName: string;
  marketId: string;
  fixtureId: number;
  title: string;
  kickoffAt: number;
  status: 'OPEN' | 'LOCKED' | 'PROPOSED' | 'FINALIZED' | 'VOID';
  pools: Record<Outcome, number>;
}

export interface OutcomeQuote {
  marketId: string;
  outcome: Outcome;
  amount: number;
  estimatedPayout: number;
  impliedOdds: number;
}

export interface BuiltBetTx {
  operatorId: string;
  marketId: string;
  outcome: Outcome;
  amount: number;
  serializedTxBase64: string;
}

export interface WalletPosition {
  operatorId: string;
  operatorName: string;
  marketId: string;
  title: string;
  stakes: Record<Outcome, number>;
  settled: boolean;
}

export interface MarketResultEvent {
  operatorId: string;
  marketId: string;
  outcome: Outcome;
  finalizedAt: number;
}

export interface MarketConnector {
  readonly id: string;
  readonly name: string;
  listMarkets(): Promise<MarketSummary[]>;
  quote(marketId: string, outcome: Outcome, amount: number): Promise<OutcomeQuote>;
  buildBetTx(wallet: string, marketId: string, outcome: Outcome, amount: number): Promise<BuiltBetTx>;
  getPositions(wallet: string): Promise<WalletPosition[]>;
  onResult(cb: (event: MarketResultEvent) => void): () => void;
}
