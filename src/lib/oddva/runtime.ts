import { encodeAbiParameters, keccak256, type Hex } from "viem";
import artifacts from "@/lib/contracts/artifacts.json";
import { POOL_ID, POOL_MANAGER } from "@/config/market";

/* This build's OddvaPoolHouse runtime with its immutables filled for the PoolManager and pool id in config/market.ts: what
   eth_getCode must return for a true deployment (same rule as scripts/verify-lib.mjs). */

const word = (v: string) => v.toLowerCase().replace(/^0x/, "").padStart(64, "0");

export function expectedRuntime(): Hex {
  const c = artifacts.contracts.OddvaPoolHouse as { runtime: string; immutables: { name: string; start: number; length: number }[] };
  const slot = keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }], [POOL_ID as Hex, 6n]));
  const values: Record<string, string> = { poolManager: word(POOL_MANAGER), poolId: word(POOL_ID), poolStateSlot: word(slot) };
  let hex = c.runtime.toLowerCase().replace(/^0x/, "");
  for (const im of c.immutables) {
    const v = values[im.name];
    if (!v) throw new Error(`unknown immutable ${im.name}`);
    hex = hex.slice(0, im.start * 2) + v.slice(64 - im.length * 2) + hex.slice((im.start + im.length) * 2);
  }
  return `0x${hex}`;
}
