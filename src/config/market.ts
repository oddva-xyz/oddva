/*
 * The price source every Oddva market settles on: one Uniswap v4 pool on Elysium (chain 99901).
 * Checked on chain 3 Dec 2026 (rpc.elysium.kinetiq.xyz):
 *   USDC         symbol USDC, 6 decimals, behind an upgradeable proxy controlled by its issuer.
 *   PoolManager  emitter of Initialize / Swap for every v4 pool on Elysium; the v4 quoter's poolManager() returns it.
 *   Quoter       v4 quoter; quoteExactInputSingle answers by eth_call (used for the "cost to move the price" ladder).
 *   Pool         HYPE (native) / USDC, fee 0.30 %, tick spacing 60, no hooks, pool id 0xb3032695…65cc. On 3 Dec:
 *                sqrtPriceX96 633494877326727676903107 = 63.933289 USDC per HYPE, active liquidity 1.07e17;
 *                selling 100 HYPE returned 6,326.60 USDC, 1,000 HYPE returned 26,302.44 USDC (a thin pool).
 * Elysium has no Chainlink, no Pyth and no HyperCore read precompiles (0x…0806/0807/0808 have no code there; probed 3 Dec),
 * so this pool is the on-chain HYPE price that exists.
 */

export const USDC = { address: "0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65", symbol: "USDC", decimals: 6 } as const;
export const NATIVE = "0x0000000000000000000000000000000000000000";

export const POOL_MANAGER = "0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1";
export const V4_QUOTER = "0x379F556c5a748BD7Cc9baF0F7A344094Ac1814f5";

/** PoolKey of the HYPE/USDC pool markets settle on (currency0 < currency1; native = address(0)). */
export const POOL_KEY = {
  currency0: NATIVE,
  currency1: USDC.address,
  fee: 3000,
  tickSpacing: 60,
  hooks: NATIVE,
} as const;
export const POOL_ID = "0xb3032695ffb0a66e6342876dd2386835471466cb2bb70f341947d98a69e265cc";
/** Storage slot index of PoolManager._pools (read with extsload): keccak256(abi.encode(poolId, 6)). */
export const POOLS_SLOT = 6n;

export const PAIR = { label: "HYPE/USDC", base: "HYPE", quote: "USDC" } as const;

/** HYPE sizes the "cost to move the price" ladder quotes on the pool. */
export const LADDER = ["1", "10", "100", "1000"] as const;
