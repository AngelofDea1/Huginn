export type Payout = {
  gross: bigint;
  profit: bigint;
  fee: bigint;
  payout: bigint;
};

const BASIS_POINTS = 10_000n;
const MAX_FEE_BPS = 1_000;

export function calculateParimutuelPayout(
  stake: bigint,
  winningStake: bigint,
  totalPool: bigint,
  feeBps: number,
): Payout {
  if (stake <= 0n || winningStake <= 0n || totalPool < winningStake || stake > winningStake) {
    throw new RangeError("Invalid pari-mutuel pool amounts");
  }
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > MAX_FEE_BPS) {
    throw new RangeError(`feeBps must be an integer between 0 and ${MAX_FEE_BPS}`);
  }

  const gross = (stake * totalPool) / winningStake;
  const profit = gross > stake ? gross - stake : 0n;
  const fee = (profit * BigInt(feeBps)) / BASIS_POINTS;

  return { gross, profit, fee, payout: gross - fee };
}

export function outcomeFromScore(home: number, away: number): 0 | 1 | 2 {
  if (!Number.isSafeInteger(home) || !Number.isSafeInteger(away) || home < 0 || away < 0) {
    throw new RangeError("Scores must be non-negative safe integers");
  }
  if (home > away) return 0;
  if (home === away) return 1;
  return 2;
}
