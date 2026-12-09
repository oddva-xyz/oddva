import { test } from "node:test";
import assert from "node:assert/strict";
import { latestMarkets, previewCta, stakingCount, type MarketPhaseInput } from "./copy";

const NOW = 1_800_000_000;
const market = (id: number, over: Partial<MarketPhaseInput> = {}): MarketPhaseInput => ({
  id,
  state: 0,
  lockTime: NOW + 3600,
  resolveTime: NOW + 7200,
  yesPool: "0",
  noPool: "0",
  readings: [{ at: 0 }, { at: 0 }, { at: 0 }],
  ...over,
});

test("no live pools are promised while no market is taking stakes", () => {
  assert.equal(previewCta(0), "Try it with your own numbers");
  assert.doesNotMatch(previewCta(0), /live/i);
  assert.equal(stakingCount([], NOW), 0);
  // a deployed house whose only market is locked, settled or void still has nothing to stake in
  const closed = [market(1, { lockTime: NOW - 10 }), market(2, { state: 1 }), market(3, { state: 2 })];
  assert.equal(stakingCount(closed, NOW), 0);
  assert.equal(previewCta(stakingCount(closed, NOW)), "Try it with your own numbers");
});

test("live wording only with a market in its staking phase", () => {
  const ms = [market(1, { state: 1 }), market(2)];
  assert.equal(stakingCount(ms, NOW), 1);
  assert.equal(previewCta(stakingCount(ms, NOW)), "Run it with live pools");
});

test("chain time not known yet counts as nothing open", () => {
  assert.equal(stakingCount([market(1)], 0), 0);
  assert.equal(latestMarkets([market(1)], 0).open, null);
});

test("latest markets: newest settled and newest open, none when the house is empty", () => {
  assert.deepEqual(latestMarkets([], NOW), { settled: null, open: null });
  const ms = [market(1, { state: 1 }), market(2, { state: 2 }), market(3, { state: 1 }), market(4), market(5)];
  const { settled, open } = latestMarkets(ms, NOW);
  assert.equal(settled?.id, 3); // void markets are not "settled" here
  assert.equal(open?.id, 5);
});
