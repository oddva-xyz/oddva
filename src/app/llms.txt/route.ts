import { BRAND, CHAIN, TOKEN, hasGithub } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { POOL_ID, POOL_MANAGER, USDC, V4_QUOTER } from "@/config/market";

export const dynamic = "force-static";

export function GET() {
  const lines = [
    `# ${BRAND.name}`,
    "",
    `> ${BRAND.slogan} ${BRAND.tagline} Each market asks whether HYPE will be at or above a strike (USDC) in the public Uniswap v4 HYPE/USDC pool on ${CHAIN.name} at a set time. Stakes are native HYPE on YES or NO until the lock; they are final. The creator fee (0 to 5 %, fixed at creation) is paid to the creator only when the market resolves. After the reading time, any plain wallet records the pool price once in each of three 10-minute slots; settle() takes the median: YES if it is at or above the strike. Each winning stake gets stake x (pool - fee) / winning side. A market is void, with every stake refunded and no fee, when one side is empty at lock or a reading slot passes with no reading. Payments are pulled with claim(). OddvaPoolHouse has no owner, no admin key, no platform fee, no pause and no upgrade. The $${BRAND.ticker} token is not needed for any of this; paying in $${BRAND.ticker} for many-scenario runs is a Concept.`,
    "",
    `Network: ${CHAIN.name} (chain ${CHAIN.id}), gas ${CHAIN.nativeSymbol}, explorer ${CHAIN.explorer}`,
    `OddvaPoolHouse: ${houseLive() ? `${CONTRACTS.house} (events: ${CHAIN.explorer}/address/${CONTRACTS.house}?tab=logs)` : "not deployed yet"}`,
    `${BRAND.symbol} token: ${TOKEN.isLive ? `${BRAND.ca} (${TOKEN.explorerUrl}), the only address of the token` : "address not published yet"}`,
    `Price source: pool ${POOL_ID} (native HYPE / USDC ${USDC.address}, fee 0.30 %) on PoolManager ${POOL_MANAGER}; quoter ${V4_QUOTER}`,
    `Markets: ${BRAND.url}/markets (JSON: ${BRAND.url}/api/markets, one market: /api/markets?id=<n>)`,
    `Payout preview (free, no wallet): ${BRAND.url}/preview (JSON: ${BRAND.url}/api/quote?yes=<wei>&no=<wei>&fee=<bps>&side=1|2&amount=<wei>&addYes=<wei>&addNo=<wei>)`,
    `Create a market: ${BRAND.url}/create · price source and cost to move it: ${BRAND.url}/price (JSON: ${BRAND.url}/api/price)`,
    `Proof of deployment: ${BRAND.url}/api/proof · health: ${BRAND.url}/api/health`,
    `Rules and powers: ${BRAND.url}/rules · API notes: ${BRAND.url}/api-docs`,
    ...(hasGithub ? [`Source: ${BRAND.github}`] : []),
    ...(BRAND.hasX ? [`X: ${BRAND.x}`] : []),
  ];
  return new Response(lines.join("\n") + "\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
}
