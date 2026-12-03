/*
 * The payout arithmetic of OddvaPoolHouse / OddvaPayoutMath, line for line in bigint, so the browser can preview without a
 * round trip. Parity with the contract is tested (math.test.ts) and cross-checked live through /api/quote, which runs the
 * contract's own quote() by eth_call.
 */

export const BPS = 10_000n;
export const MAX_FEE_BPS = 500;
export const MIN_STAKE = 100_000_000_000_000n; // 0.0001 HYPE
export const READ_SLOT = 600; // seconds
export const READS = 3;
export const MIN_LOCK_LEAD = 300;
export const MAX_LOCK_LEAD = 90 * 86_400;
export const MAX_RESOLVE_GAP = 30 * 86_400;
export const MAX_STRIKE_E6 = 1_000_000_000_000_000n;

export type Side = 1 | 2; // 1 YES, 2 NO
export const sideName = (s: number) => (s === 1 ? "YES" : s === 2 ? "NO" : "—");

export const feeOf = (total: bigint, feeBps: number) => (total * BigInt(feeBps)) / BPS;

export function payoutOf(stake: bigint, winPool: bigint, losePool: bigint, feeBps: number): bigint {
  if (winPool === 0n) return 0n;
  const total = winPool + losePool;
  return (stake * (total - feeOf(total, feeBps))) / winPool;
}

export type Preview = { ifRight: bigint; ifWrong: bigint; ifVoid: bigint; voidsIfLockedNow: boolean };

export function preview(yesPool: bigint, noPool: bigint, feeBps: number, side: Side, amount: bigint, addYes = 0n, addNo = 0n): Preview {
  const y = yesPool + addYes + (side === 1 ? amount : 0n);
  const n = noPool + addNo + (side === 2 ? amount : 0n);
  const voids = y === 0n || n === 0n;
  if (voids) return { ifRight: amount, ifWrong: 0n, ifVoid: amount, voidsIfLockedNow: true };
  return { ifRight: side === 1 ? payoutOf(amount, y, n, feeBps) : payoutOf(amount, n, y, feeBps), ifWrong: 0n, ifVoid: amount, voidsIfLockedNow: false };
}

/**
 * The other side's share below which being right still pays back less than the stake:
 * payout/stake = (W+L)(1-f)/W >= 1  <=>  L >= f*W/(1-f). Returns the smallest losing pool L (wei) that breaks even for a
 * winning pool W, or null when the fee is 0 (any L > 0 breaks even).
 */
export function breakEvenOther(winPool: bigint, feeBps: number): bigint | null {
  if (feeBps === 0) return null;
  const f = BigInt(feeBps);
  return (winPool * f + (BPS - f) - 1n) / (BPS - f); // ceil(W f / (BPS - f))
}

export function median3(a: bigint, b: bigint, c: bigint): bigint {
  const s = [a, b, c].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  return s[1];
}

/** USDC (6 decimals) per 1 HYPE from sqrtPriceX96, rounded down twice exactly like the contract. */
export function priceE6FromSqrt(sqrt: bigint): bigint {
  const p = (sqrt * sqrt) / (1n << 64n);
  return (p * 10n ** 18n) / (1n << 128n);
}

/** The sqrtPriceX96 that corresponds to a USDC price (6 decimals) per HYPE, for the "move to strike" estimate. */
export function sqrtFromPriceE6(priceE6: bigint): bigint {
  // sqrt = sqrt(price * 2^192 / 1e18)
  const v = (priceE6 << 192n) / 10n ** 18n;
  if (v < 2n) return v;
  let x = v;
  let y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + v / x) / 2n;
  }
  return x;
}

/**
 * HYPE that must go into (price down) or USDC into (price up) the pool to move it from sqrt0 to sqrt1 with the CURRENT
 * active liquidity, before the 0.30 % fee. An estimate: liquidity can change when the price crosses initialised ticks.
 *   token0 (HYPE) in:  dx = L * (sqrt0 - sqrt1) * 2^96 / (sqrt0 * sqrt1)
 *   token1 (USDC) in:  dy = L * (sqrt1 - sqrt0) / 2^96
 */
export function moveCost(liquidity: bigint, sqrt0: bigint, sqrt1: bigint): { token: "HYPE" | "USDC"; amount: bigint } {
  const Q96 = 1n << 96n;
  if (sqrt1 < sqrt0) return { token: "HYPE", amount: (liquidity * (sqrt0 - sqrt1) * Q96) / (sqrt0 * sqrt1) };
  return { token: "USDC", amount: (liquidity * (sqrt1 - sqrt0)) / Q96 };
}

/** Phase of a market, same rules as OddvaPoolHouse.phase(). */
export type Phase = "staking" | "locked" | "reading" | "settle" | "resolved" | "void";

export type MarketLike = {
  state: number;
  lockTime: number;
  resolveTime: number;
  yesPool: bigint;
  noPool: bigint;
  readAt: number[]; // 3 entries, 0 = empty
};

export function phaseOf(m: MarketLike, now: number): Phase {
  if (m.state === 1) return "resolved";
  if (m.state === 2) return "void";
  if (now < m.lockTime) return "staking";
  if (m.yesPool === 0n || m.noPool === 0n) return "settle";
  if (now < m.resolveTime) return "locked";
  if (m.readAt.every((t) => t !== 0)) return "settle";
  for (let k = 0; k < READS; k++) if (m.readAt[k] === 0 && now >= m.resolveTime + READ_SLOT * (k + 1)) return "settle";
  return "reading";
}

/** Index of the reading slot open at `now`, or -1. */
export function openSlot(resolveTime: number, now: number): number {
  if (now < resolveTime) return -1;
  const k = Math.floor((now - resolveTime) / READ_SLOT);
  return k < READS ? k : -1;
}

/** Returns per unit of stake, 4 decimals, as a number for display only. */
export const multiple = (out: bigint, stake: bigint) => (stake === 0n ? 0 : Number((out * 10_000n) / stake) / 10_000);
