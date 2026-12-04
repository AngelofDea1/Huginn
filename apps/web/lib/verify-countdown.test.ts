import test from "node:test";
import assert from "node:assert/strict";

function formatCountdown(remainingSeconds: number): string {
  if (remainingSeconds <= 0) return "Dispute window ended";
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s remaining`;
}

test("formatCountdown formats remaining minutes and seconds", () => {
  assert.equal(formatCountdown(125), "2m 05s remaining");
  assert.equal(formatCountdown(0), "Dispute window ended");
  assert.equal(formatCountdown(-5), "Dispute window ended");
});
