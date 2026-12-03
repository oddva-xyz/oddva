import { PageHead } from "@/components/site/PageHead";
import { BRAND } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/api-docs",
  title: "API",
  description: "Public read endpoints of Oddva: markets on the house, the live HYPE/USDC pool, payout quotes checked against the contract, proof of deployment and health.",
});

const ROUTES = [
  { m: "GET", p: "/api/markets", d: "Every market on OddvaPoolHouse: creator, fee, state, outcome, void reason, times, strike, cap, pools, fee, readings, stakers and history from the contract's events, plus heldVsOwed and the scanned block range. ?id=<n> for one market." },
  { m: "GET", p: "/api/price", d: "Chain id, head block and time, gas price, the HYPE/USDC v4 pool (price in USDC with 6 decimals, tick, fee, liquidity, sqrtPriceX96) and quoter results for 1, 10, 100 and 1,000 HYPE both ways. Cached 10 s." },
  { m: "GET", p: "/api/quote?yes=&no=&fee=&side=&amount=&addYes=&addNo=", d: `Payout preview in wei from the site's math and from OddvaPoolHouse.quote() by eth_call (${houseLive() ? `against the deployed house at ${CONTRACTS.house}` : "against its compiled bytecode, the house is not deployed yet"}), with agree: true/false.` },
  { m: "GET", p: "/api/proof", d: "Chain id answered by the RPC, latest block, the house's address and whether its bytecode matches this build, event counts, heldVsOwed, the price source, the token status and the build commit." },
  { m: "GET", p: "/api/health", d: "ok + chain id + commit." },
  { m: "GET", p: "/api/chain", d: "Block, gas and pool price for the header (a short form of /api/price)." },
  { m: "POST", p: "/api/rpc", d: "Read-only JSON-RPC relay for this site's pages (eth_call to the house, pool manager, quoter and USDC; receipts; balances; gas estimates). It never sends a transaction. Budgeted per network." },
];

export default function ApiDocs() {
  return (
    <>
      <PageHead index="07 / API" title="Read it" accent="without the site." lead={<p>Every endpoint is public, read-only and rate limited. Nothing here holds a key or signs for anyone. Base URL {BRAND.url}.</p>} />
      <div className="lane grid gap-6 pb-16">
        <section className="panel" data-reveal="">
          <table className="mtable stack">
            <thead>
              <tr>
                <th>Method</th>
                <th>Path</th>
                <th>Returns</th>
              </tr>
            </thead>
            <tbody>
              {ROUTES.map((r) => (
                <tr key={r.p}>
                  <td data-l="Method" className="mono">
                    {r.m}
                  </td>
                  <td data-l="Path" className="mono break">
                    {r.m === "GET" && !r.p.includes("?") ? (
                      <a className="link" href={r.p}>
                        {r.p}
                      </a>
                    ) : (
                      r.p
                    )}
                  </td>
                  <td data-l="Returns">{r.d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel" data-reveal="">
          <h2 className="h3">A keeper script, outside the browser</h2>
          <p className="body mt-3">
            <code className="mono">examples/keeper.mjs</code> in the repository watches the house, records a reading in every open slot that has none, and calls settle() when a market is ready, signing with a key you give it on your own machine. Without <code className="mono">--yes</code> it only prints what it would send, with the calldata.
          </p>
          <code className="code">{`RPC_URL=https://rpc.elysium.kinetiq.xyz HOUSE=0x… KEEPER_KEY=0x… node examples/keeper.mjs          # dry run
RPC_URL=https://rpc.elysium.kinetiq.xyz HOUSE=0x… KEEPER_KEY=0x… node examples/keeper.mjs --yes    # sends`}</code>
        </section>
      </div>
    </>
  );
}
