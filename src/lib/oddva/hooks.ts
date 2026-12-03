"use client";

import { useEffect, useState } from "react";
import { useJson } from "@/lib/useJson";
import type { PriceView } from "@/lib/server/price";
import type { HouseView, PublicMarket } from "@/lib/server/house";

export type { PriceView, HouseView, PublicMarket };

/** The live HYPE/USDC pool, refreshed every 15 s while the tab is visible. */
export const usePrice = () => useJson<PriceView>("/api/price", 15_000);
/** Every market on the house (or { deployed: false }), refreshed every 20 s. */
export const useMarkets = () => useJson<HouseView>("/api/markets", 20_000);
export const useMarket = (id: number) => useJson<{ deployed: boolean; address: string | null; market: PublicMarket | null; readAt: number }>(`/api/markets?id=${id}`, 15_000);

/**
 * The chain's clock in unix seconds, ticking every second: wall time shifted by (latest block time - time it was read), so
 * phases and countdowns follow block.timestamp, which is what the contract checks. 0 before mount (server and first client
 * render agree). Pass the live price view (it carries the block time); without it this is the wall clock.
 */
export function useNow(price?: PriceView | null) {
  const [wall, setWall] = useState(0);
  useEffect(() => {
    const tick = () => setWall(Date.now() / 1000);
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  if (!wall) return 0;
  const offset = price?.blockTime ? price.blockTime - price.readAt / 1000 : 0;
  return Math.floor(wall + offset);
}
