import type { Metadata } from "next";
import { PageHead } from "@/components/site/PageHead";
import { CaBox } from "@/components/site/CaCopy";
import { BRAND, CHAIN, LAUNCHPAD, TOKEN, buyUrl, chartUrl } from "@/config/brand";
import { pageMeta } from "@/lib/seo";
import { houseLive } from "@/config/contracts";
import { TILE_V } from "@/components/site/Mark";

export const metadata: Metadata = pageMeta({
  path: "/token",
  title: `${BRAND.symbol} | ${BRAND.name}`,
  description: `${BRAND.symbol} is the ${BRAND.name} token on ${CHAIN.name}. Creating markets, staking, settling and the payout preview work without it; token features are a Concept.`,
});

export default function TokenPage() {
  const chart = chartUrl(BRAND.ca);
  const buy = buyUrl();
  return (
    <>
      <PageHead index="08 / Token" title={`${BRAND.symbol},`} accent="the project token." lead={`Token name ${BRAND.tokenName}, ticker ${BRAND.symbol}, on ${CHAIN.name} (gas ${CHAIN.nativeSymbol}). ${TOKEN.isLive ? (LAUNCHPAD.name ? `Launchpad: ${LAUNCHPAD.name}.` : "Address published; details below.") : "Address not published yet."}`} />
      <div className="lane pb-24 grid gap-6 max-w-[1000px]">
        <section className="panel grid gap-4">
          <div className="flex items-center gap-4">
            <img src={`/brand/mark-tile.webp?v=${TILE_V}`} alt={`${BRAND.symbol} token logo`} width={56} height={56} data-testid="token-logo" />
            <div>
              <p className="m-0 font-semibold">{BRAND.tokenName}</p>
              <p className="muted m-0">{BRAND.symbol}</p>
            </div>
          </div>
          <p className="index m-0">Contract address</p>
          <CaBox testid="token-ca" />
          <p className="body m-0">
            {TOKEN.isLive ? "This is the only address of the token. Anything else using the name is not it." : "Not published yet. Until it is, any address claiming to be the token is not it."} {BRAND.name} never sends direct messages first.
          </p>
          <div className="flex flex-wrap gap-3">
            {buy ? (
              <a className="btn mint" href={buy} target="_blank" rel="noreferrer">
                Chart
              </a>
            ) : (
              <span className="btn" aria-disabled="true">
                Chart once the address is published
              </span>
            )}
            {TOKEN.explorerUrl ? (
              <a className="btn" href={TOKEN.explorerUrl} target="_blank" rel="noreferrer">
                Token on the {CHAIN.name} explorer
              </a>
            ) : null}
            {chart ? null : <span className="index self-center">Chart and trading links appear here once the address is published.</span>}
          </div>
        </section>
        <section className="panel">
          <h2 className="h3">What works without the token</h2>
          <p className="body mt-3 mb-0">
            Everything that exists today: creating markets, staking HYPE, recording readings, settling and claiming {houseLive() ? "on the deployed house" : "once the house is deployed"}, the live price source, and the payout preview for one market at a time. The one-market preview stays free.
          </p>
        </section>
        <section className="panel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="h3">Token features</h2>
            <span className="tag concept">Concept</span>
          </div>
          <p className="body mt-3 mb-0">
            Paying in {BRAND.symbol} to run many fee and pool-composition scenarios at once, for market creators who compare fee levels, caps and crowded sides before they open a market. It is not built yet. Holding {BRAND.symbol} gives no share of fees, no claim on any market and no say in outcomes.
          </p>
        </section>
      </div>
    </>
  );
}
