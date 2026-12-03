import http from 'node:http';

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
  const port = Number(process.env.PORT || 3002);
  http
    .createServer((req, res) => {
      if (req.url === '/health') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      res.writeHead(404);
      res.end();
    })
    .listen(port, '0.0.0.0', () => {
      console.log(`Huginn resolver listening on port ${port} (60s poll interval).`);
    });
  setInterval(() => {
    // Poll loop for finished fixtures and dispute-window finalization
  }, 60_000);
}
