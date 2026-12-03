"use client";

import { decodeFunctionResult, encodeFunctionData, type Hex } from "viem";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { HOUSE_ABI } from "@/lib/abi";
import { ChainError, rpcCall } from "@/lib/client";
import { readPool, type EthCall } from "@/lib/pool";

/* Browser reads through the site relay (then the public RPC): the pool price and the house's views. */

export const ethCall: EthCall = (to, data) => rpcCall<Hex>("eth_call", [{ to, data }, "latest"]);

export const poolNow = () => readPool(ethCall);

export async function houseRead<T>(fn: string, args: readonly unknown[] = []): Promise<T | null> {
  if (!houseLive()) return null;
  const raw = await ethCall(CONTRACTS.house, encodeFunctionData({ abi: HOUSE_ABI, functionName: fn, args } as never));
  return decodeFunctionResult({ abi: HOUSE_ABI, functionName: fn, data: raw } as never) as T;
}

/** eth_call of a write from `from` (with the HYPE it would carry): the exact answer, or the contract's refusal. */
export async function dryRun(from: string, to: string, data: Hex, value?: bigint): Promise<{ ok: true; result: Hex } | { ok: false; error: unknown }> {
  try {
    const result = await rpcCall<Hex>("eth_call", [{ from, to, data, ...(value ? { value: `0x${value.toString(16)}` } : {}) }, "latest"]);
    return { ok: true, result };
  } catch (e) {
    if (e instanceof ChainError && e.final) return { ok: false, error: e };
    throw e;
  }
}
