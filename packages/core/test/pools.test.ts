import assert from "node:assert/strict";
import test from "node:test";
import { calculateParimutuelPayout, outcomeFromScore } from "../src/pools.ts";

test("payout shares the pool proportionally and charges fees only on profit", () => {
  assert.deepEqual(
    calculateParimutuelPayout(500n, 2_500n, 10_000n, 1_000),
    { gross: 2_000n, profit: 1_500n, fee: 150n, payout: 1_850n },
  );
});

test("payout rounds down and never returns more than the gross share", () => {
  const payout = calculateParimutuelPayout(1n, 3n, 5n, 1_000);

  assert.deepEqual(payout, { gross: 1n, profit: 0n, fee: 0n, payout: 1n });
});

test("payout rejects invalid stake, pool, and fee inputs", () => {
  assert.throws(() => calculateParimutuelPayout(0n, 10n, 100n, 100), RangeError);
  assert.throws(() => calculateParimutuelPayout(11n, 10n, 100n, 100), RangeError);
  assert.throws(() => calculateParimutuelPayout(1n, 10n, 9n, 100), RangeError);
  assert.throws(() => calculateParimutuelPayout(1n, 10n, 100n, 1_001), RangeError);
});

test("score outcome maps home, draw, and away consistently", () => {
  assert.equal(outcomeFromScore(2, 1), 0);
  assert.equal(outcomeFromScore(1, 1), 1);
  assert.equal(outcomeFromScore(0, 3), 2);
  assert.throws(() => outcomeFromScore(-1, 0), RangeError);
});
