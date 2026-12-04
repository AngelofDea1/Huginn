import test from "node:test";
import assert from "node:assert/strict";
import {
  createGroupPrediction,
  placeGroupBet,
  resolveBetEligibility,
  resolveGroupPrediction,
} from "../src/group-predictions.ts";

test("createGroupPrediction validates question, options, and close time", () => {
  const now = 1_700_000_000_000;
  const market = createGroupPrediction({
    id: "gp_1",
    question: "Will Arsenal win on Sunday?",
    options: ["Yes", "No"],
    platform: "discord",
    groupId: "guild_123",
    creatorId: "user_1",
    closesAt: now + 3_600_000,
    now,
  });

  assert.equal(market.status, "open");
  assert.deepEqual(market.pools, [0, 0]);

  assert.throws(() =>
    createGroupPrediction({
      id: "gp_2",
      question: "Short",
      options: ["Yes", "Yes"],
      platform: "telegram",
      groupId: "chat_1",
      creatorId: "user_1",
      closesAt: now + 3_600_000,
      now,
    }),
  );
});

test("resolveBetEligibility directs unlinked users to /link", () => {
  const unlinked = resolveBetEligibility(false, "https://huginn.markets/link?token=abc");
  assert.equal(unlinked.eligible, false);
  if (!unlinked.eligible) {
    assert.equal(unlinked.action, "redirect_to_link");
    assert.match(unlinked.linkUrl, /\/link\?token=abc/);
  }

  const linked = resolveBetEligibility(true, "https://huginn.markets/link?token=abc");
  assert.equal(linked.eligible, true);
});

test("placeGroupBet and resolveGroupPrediction enforce state and creator auth", () => {
  const now = 1_700_000_000_000;
  let market = createGroupPrediction({
    id: "gp_3",
    question: "Who wins the match?",
    options: ["Home", "Draw", "Away"],
    platform: "telegram",
    groupId: "chat_99",
    creatorId: "creator_1",
    closesAt: now + 3_600_000,
    now,
  });

  market = placeGroupBet(market, 0, 25, now + 1_000);
  assert.deepEqual(market.pools, [25, 0, 0]);

  assert.throws(() => resolveGroupPrediction(market, 0, "not_creator"));

  const resolved = resolveGroupPrediction(market, 0, "creator_1");
  assert.equal(resolved.status, "resolved");
  assert.equal(resolved.winningOptionIndex, 0);
});
