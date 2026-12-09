import { BRAND, CHAIN, TOKEN, hasGithub } from "@/config/brand";
import { CONTRACTS, CONTRACT_NAME, houseLive } from "@/config/contracts";
import { POOL_ID, POOL_KEY, POOL_MANAGER, USDC, V4_QUOTER } from "@/config/market";
import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { houseView } from "@/lib/server/house";
import { priceView } from "@/lib/server/price";
import { rpcBatch } from "@/lib/feeds/rpc";
import { ok } from "@/lib/server/respond";
import { expectedRuntime } from "@/lib/oddva/runtime";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/*
 * GET /api/proof — what anyone can check about this deployment in one request: chain id answered by the RPC, latest block,
 * the house's address with whether code is there and equals this build's runtime (immutables filled), its event counts from its own logs, what it holds against what it owes,
 * the pool its markets settle on, the token, the build's commit and the source repository. Linked from llms.txt and the footer.
 */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "proof", 20, 600))) return tooMany();
  let chainId: number | null = null;
  let latest: number | null = null;
  let code: boolean | null = null;
  let matches: boolean | null = null;
  try {
    const r = await rpcBatch<string>([
      { method: "eth_chainId", params: [] },
      { method: "eth_blockNumber", params: [] },
      { method: "eth_getCode", params: [houseLive() ? CONTRACTS.house : POOL_MANAGER, "latest"] },
    ]);
    chainId = typeof r[0] === "string" ? Number(BigInt(r[0])) : null;
    latest = typeof r[1] === "string" ? Number(BigInt(r[1])) : null;
    code = houseLive() ? typeof r[2] === "string" && r[2].length > 2 : null;
    matches = houseLive() && typeof r[2] === "string" ? r[2].toLowerCase() === expectedRuntime() : null;
  } catch {
    // reported as null below
  }
  let events: Record<string, number> | null = null;
  let markets: number | null = null;
  let held: { balance: string; owed: string } | null = null;
  let scanned: unknown = null;
  try {
    const v = await houseView();
    events = v.deployed ? v.counts : null;
    markets = v.deployed ? v.markets.length : null;
    held = v.held;
    scanned = v.scanned;
  } catch {
    // left null
  }
  const m = await priceView().catch(() => null);
  return ok(
    {
      site: BRAND.url,
      chain: { name: CHAIN.name, expectedChainId: CHAIN.id, chainIdFromRpc: chainId, latestBlock: latest, explorer: CHAIN.explorer },
      contracts: {
        [CONTRACT_NAME]: houseLive()
          ? { address: CONTRACTS.house, deployBlock: CONTRACTS.block, deployTx: CONTRACTS.tx || null, hasCode: code, runtimeMatchesThisBuild: matches, explorer: `${CHAIN.explorer}/address/${CONTRACTS.house}`, events: `${CHAIN.explorer}/address/${CONTRACTS.house}?tab=logs` }
          : { address: null, status: "not deployed yet" },
      },
      events,
      markets,
      heldVsOwed: held,
      logScan: scanned,
      priceSource: { pair: "HYPE (native) / USDC", usdc: USDC, poolManager: POOL_MANAGER, quoter: V4_QUOTER, poolId: POOL_ID, poolKey: POOL_KEY, priceE6: m?.pool?.priceE6 ?? null, readAtBlock: m?.block ?? null },
      token: { symbol: BRAND.symbol, address: TOKEN.isLive ? BRAND.ca : null, status: TOKEN.isLive ? "live" : "not published" },
      commit: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_COMMIT ?? null,
      source: { repository: hasGithub ? BRAND.github : null },
      readAt: Date.now(),
    },
    10,
  );
}
