export type MatchOutcome = 'HOME' | 'DRAW' | 'AWAY';

export interface SourceScore {
  source: 'api-football' | 'football-data';
  homeScore: number;
  awayScore: number;
  finished: boolean;
  fetchedAt: number;
}

export interface ResolutionEvidence {
  marketId: string;
  fixtureId: number;
  agreed: boolean;
  outcome: MatchOutcome | null;
  sources: [SourceScore, SourceScore];
  txSignature?: string;
}

export function scoreToOutcome(homeScore: number, awayScore: number): MatchOutcome {
  if (homeScore > awayScore) return 'HOME';
  if (awayScore > homeScore) return 'AWAY';
  return 'DRAW';
}

export function evaluateResolution(
  marketId: string,
  fixtureId: number,
  primary: SourceScore,
  secondary: SourceScore
): ResolutionEvidence {
  const bothFinished = primary.finished && secondary.finished;
  const scoresMatch =
    primary.homeScore === secondary.homeScore &&
    primary.awayScore === secondary.awayScore;

  const agreed = bothFinished && scoresMatch;
  return {
    marketId,
    fixtureId,
    agreed,
    outcome: agreed ? scoreToOutcome(primary.homeScore, primary.awayScore) : null,
    sources: [primary, secondary],
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Huginn resolver worker started (60s poll interval).');
  setInterval(() => {
    // Poll loop for finished fixtures and dispute-window finalization
  }, 60_000);
}
