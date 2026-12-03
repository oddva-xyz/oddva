import { isAddress } from "@/config/brand";

/*
 * Oddva's own contract on Elysium (chain 99901).
 *   house  OddvaPoolHouse (+ internal library OddvaPayoutMath, inlined). Constructor (poolManager, poolId) = the Uniswap v4
 *          PoolManager and the HYPE/USDC pool id in src/config/market.ts. Holds the HYPE staked in its markets until each
 *          staker claims; no owner, no admin, no pause, no upgrade, no platform fee.
 * Deployed 3 Dec 2026. `block` is the L2 block of the creation receipt (Elysium is an Arbitrum Orbit chain; block.number
 * inside contracts is the parent chain's block, so log scans use this receipt block). `npm run verify-deployment` compares
 * the on-chain code and the constructor arguments with the shipped artifact.
 */
const DEPLOYED = {
  house: "0xc8e69170f7df190d18f986be70302d596c709ce3",
  /** Block of the deployment transaction (log scans start here). */
  block: 16218976,
  /** Creation transaction. */
  tx: "0xd78125850371e3c7f61922d652b1ced37c0723c663050d990121d898cf339731",
};

/**
 * Local tests only: NEXT_PUBLIC_ODDVA_TEST_CONTRACTS='{"house":"0x…","block":1}' at build time points a second build at a
 * contract on an anvil chain. Never set it on Vercel.
 */
function testOverride(): typeof DEPLOYED | null {
  const raw = process.env.NEXT_PUBLIC_ODDVA_TEST_CONTRACTS;
  if (!raw) return null;
  try {
    const v = { ...DEPLOYED, ...(JSON.parse(raw) as Partial<typeof DEPLOYED>) };
    return isAddress(v.house) ? v : null;
  } catch {
    return null;
  }
}

export const CONTRACTS = testOverride() ?? DEPLOYED;
export const houseLive = () => isAddress(CONTRACTS.house);
export const CONTRACT_NAME = "OddvaPoolHouse" as const;
