import { usdc, utc } from "@/lib/oddva/fmt";

/** The one question every market asks, written from its numbers (nothing else is stored on chain). */
export const questionOf = (strikeE6: string | bigint, resolveTime: number) => `Will HYPE trade at or above ${usdc(strikeE6, 4)} USDC in the Elysium HYPE/USDC pool at ${utc(resolveTime)}?`;

export const PHASE_LABEL: Record<string, string> = {
  staking: "Taking stakes",
  locked: "Locked, waiting for the reading time",
  reading: "Reading the price",
  settle: "Ready to settle",
  resolved: "Resolved",
  void: "Void: every stake refunded",
};
