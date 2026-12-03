import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { breakEvenOther, median3, moveCost, openSlot, payoutOf, phaseOf, preview, priceE6FromSqrt, sqrtFromPriceE6, MAX_FEE_BPS, MIN_STAKE, READ_SLOT } from "./math";

const E = 10n ** 18n;

test("constants equal the contract's", () => {
  const sol = readFileSync(new URL("../../../contracts/src/OddvaPoolHouse.sol", import.meta.url), "utf8");
  assert.match(sol, new RegExp(`MAX_FEE_BPS = ${MAX_FEE_BPS};`));
  assert.match(sol, /MIN_STAKE = 1e14;/);
  assert.equal(MIN_STAKE, 10n ** 14n);
  assert.match(sol, new RegExp(`READ_SLOT = ${READ_SLOT};`));
});

test("the order's example: 990 on YES, 10 on NO, fee 2 %", () => {
  // forge test_orderExample_990_10_fee2pct: 10 * 980 / 990
  const got = payoutOf(10n * E, 990n * E, 10n * E, 200);
  assert.equal(got, (10n * E * 980n) / 990n);
  assert.ok(got < 10n * E, "right and still less than the stake");
  assert.equal(preview(980n * E, 10n * E, 200, 1, 10n * E).ifRight, got);
});

test("forge parity: full flow 3+1 YES vs 6 NO, fee 2 %", () => {
  assert.equal(payoutOf(3n * E, 4n * E, 6n * E, 200), 7_350_000_000_000_000_000n);
});

test("preview: late stakes on your side shrink, on the other side grow, one side voids", () => {
  const base = preview(0n, 10n * E, 200, 1, E).ifRight;
  assert.ok(preview(0n, 10n * E, 200, 1, E, 20n * E, 0n).ifRight < base);
  assert.ok(preview(0n, 10n * E, 200, 1, E, 0n, 20n * E).ifRight > base);
  const v = preview(0n, 10n * E, 200, 2, E);
  assert.equal(v.voidsIfLockedNow, true);
  assert.equal(v.ifRight, E);
  assert.equal(v.ifWrong, 0n);
});

test("break-even: below it, being right pays back less than the stake", () => {
  const W = 990n * E;
  const L = breakEvenOther(W, 200)!;
  assert.ok(payoutOf(E, W, L, 200) >= E);
  assert.ok(payoutOf(E, W, L - 10n ** 15n, 200) < E);
  assert.equal(breakEvenOther(W, 0), null);
});

test("price from the real pool's sqrtPriceX96 (3 Dec 2026) = forge test_priceFromRealSqrt", () => {
  assert.equal(priceE6FromSqrt(633494877326727676903107n), 63_933289n);
  const s = sqrtFromPriceE6(63_933289n);
  assert.ok(priceE6FromSqrt(s) <= 63_933289n && priceE6FromSqrt(s + 1n) >= 63_933289n - 1n);
});

test("move cost: down needs HYPE in, up needs USDC in, zero for no move", () => {
  const s0 = 633494877326727676903107n;
  const L = 107444419490226017n;
  assert.equal(moveCost(L, s0, s0).amount, 0n);
  assert.equal(moveCost(L, s0, s0 - 10n ** 20n).token, "HYPE");
  assert.equal(moveCost(L, s0, s0 + 10n ** 20n).token, "USDC");
});

test("median3 and phases follow the contract", () => {
  assert.equal(median3(3n, 1n, 2n), 2n);
  assert.equal(median3(9n, 1n, 1n), 1n);
  const m = { state: 0, lockTime: 1000, resolveTime: 2000, yesPool: E, noPool: E, readAt: [0, 0, 0] };
  assert.equal(phaseOf(m, 999), "staking");
  assert.equal(phaseOf(m, 1000), "locked");
  assert.equal(phaseOf(m, 2000), "reading");
  assert.equal(phaseOf({ ...m, readAt: [2001, 0, 0] }, 2601), "reading");
  assert.equal(phaseOf({ ...m, readAt: [2001, 0, 0] }, 3200), "settle");
  assert.equal(phaseOf({ ...m, readAt: [1, 1, 1] }, 2500), "settle");
  assert.equal(phaseOf({ ...m, noPool: 0n }, 1000), "settle");
  assert.equal(phaseOf({ ...m, state: 2 }, 0), "void");
  assert.equal(openSlot(2000, 1999), -1);
  assert.equal(openSlot(2000, 2599), 0);
  assert.equal(openSlot(2000, 3800), -1);
});
