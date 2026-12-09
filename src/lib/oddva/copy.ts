import { phaseOf } from "./math";

/*
 * Copy that depends on what is on the house right now (the same data /api/markets serves), not on whether the contract is
 * deployed: a deployed house with no market taking stakes has no live pools to offer, so the home page must not promise them.
 */

/** The fields of a market (as /api/markets returns them) that decide its phase. */
export type MarketPhaseInput = {
  id: number;
  state: number;
  lockTime: number;
  resolveTime: number;
  yesPool: string;
  noPool: string;
  readings: { at: number }[];
};

/** Phase of an /api/markets entry at chain time `now`, by the same rules as the contract. */
export function marketPhase(m: MarketPhaseInput, now: number) {
  return phaseOf({ state: m.state, lockTime: m.lockTime, resolveTime: m.resolveTime, yesPool: BigInt(m.yesPool), noPool: BigInt(m.noPool), readAt: m.readings.map((r) => r.at) }, now);
}

/** How many markets are still taking stakes at `now`. 0 while `now` is unknown (0) or no market exists. */
export function stakingCount(markets: readonly MarketPhaseInput[], now: number): number {
  if (!now) return 0;
  return markets.filter((m) => marketPhase(m, now) === "staking").length;
}

/** Label of the home CTA that opens /preview: live pools only when at least one market is taking stakes. */
export function previewCta(stakingMarkets: number): string {
  return stakingMarkets > 0 ? "Run it with live pools" : "Try it with your own numbers";
}

/**
 * The markets the home page links: the newest settled one (resolved, not void) and the newest one still taking stakes.
 * Either is null when there is none; both null when the house has no market.
 */
export function latestMarkets<T extends MarketPhaseInput>(markets: readonly T[], now: number): { settled: T | null; open: T | null } {
  const newest = [...markets].sort((a, b) => b.id - a.id);
  const settled = newest.find((m) => m.state === 1) ?? null;
  const open = now ? (newest.find((m) => marketPhase(m, now) === "staking") ?? null) : null;
  return { settled, open };
}
