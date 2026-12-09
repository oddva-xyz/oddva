import Link from "next/link";
import { HeroTerminal, LatestMarket, PreviewCtaLink, StatsStrip } from "@/components/home/Live";
import { BRAND, CHAIN } from "@/config/brand";
import { houseLive } from "@/config/contracts";
import { JsonLd } from "@/components/JsonLd";
import { appLd } from "@/lib/seo";

const STEPS = [
  { k: "01", t: "Create", d: "Strike, lock time, reading time, fee (max 5 %) and an optional cap. Fixed forever once sent." },
  { k: "02", t: "Stake", d: "HYPE on YES or NO until the lock. No unstake, no cancel, by anyone." },
  { k: "03", t: "Lock", d: "Pools freeze. A side still empty means the market voids and refunds." },
  { k: "04", t: "Read ×3", d: "Three 10-minute slots. Any plain wallet records the pool price once per slot." },
  { k: "05", t: "Settle + claim", d: "Median of the three vs strike. Winners claim; a missed slot voids and refunds." },
];

const SYSTEMS = [
  { href: "/markets", t: "Markets", s: "Pools, phases and history read from the house's events." },
  { href: "/preview", t: "Payout preview", s: "Right, wrong, void and late stakes, checked against the contract's code." },
  { href: "/create", t: "Create a market", s: "Every field validated like the contract, with a dry run before your wallet opens." },
  { href: "/price", t: "Price source", s: "The pool slot the readings use, its liquidity and what moving it costs." },
  { href: "/mine", t: "My stakes", s: "Your stakes in every market and what each can claim right now." },
  { href: "/rules", t: "Rules and powers", s: "What the creator, a staker, a reader and we can and cannot do." },
  { href: "/api-docs", t: "API", s: "JSON routes for markets, price, quotes, proof and health." },
  { href: "/token", t: BRAND.symbol, s: "The project token. Its features are a Concept; everything here works without it." },
];

export default function Home() {
  return (
    <>
      <JsonLd data={appLd} />
      <section className="hero lane" aria-label={BRAND.name}>
        <span className="vword" aria-hidden="true">
          Stake · Lock · Read · Settle
        </span>
        <div className="split">
          <div className="min-w-0">
            <span className="pill" data-reveal="">
              <i className="dot pulse" />
              <b>{houseLive() ? "House deployed" : "Contract ready · not deployed"}</b>
              <span>{CHAIN.name} {CHAIN.id}</span>
            </span>
            <h1 className="h1 mt-8" data-reveal="">
              A YES/NO pool
              <br />
              <span className="shimmer">for {CHAIN.name}.</span>
            </h1>
            <p className="lines" data-reveal="">
              Stake HYPE <span>/</span> fee fixed at creation <span>/</span> settled from the pool
            </p>
            <p className="state mt-6 max-w-[600px]" data-reveal="">
              See how fees and late stakes change <b>your payout</b> before the market locks.
            </p>
            <div className="mt-9 flex flex-wrap gap-3" data-reveal="">
              <Link href="/preview" className="btn primary breath" data-testid="hero-preview">
                Preview a payout <span className="arr">→</span>
              </Link>
              <Link href="/markets" className="btn" data-testid="hero-markets">
                See markets
              </Link>
            </div>
          </div>
          <div className="min-w-0" data-reveal="" style={{ "--delay": "150ms" } as React.CSSProperties}>
            <HeroTerminal />
          </div>
        </div>
      </section>

      <section className="band" aria-label="Live numbers">
        <div className="lane">
          <StatsStrip />
        </div>
      </section>

      <section className="sec tight lane" aria-label="Latest market" data-testid="latest">
        <p className="index m-0">Latest market</p>
        <div className="mt-4">
          <LatestMarket />
        </div>
      </section>

      <section className="sec lane" aria-label="Right is not always ahead">
        <div className="sec-head">
          <div>
            <p className="index m-0" data-reveal="">
              01 / The question that gets skipped
            </p>
            <h2 className="sec-h mt-4" data-reveal="">
              Right, and still <span className="accent">behind.</span>
            </h2>
            <span className="underbar" aria-hidden="true" />
          </div>
          <div className="codechip" data-reveal="">
            <span className="kw">payout</span> = stake × (pool − fee) / winning side
          </div>
        </div>
        <div className="card accent hover" data-reveal="" data-testid="example">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <p className="eyebrow m-0">Worked example · fee 2 %</p>
              <p className="h3 mt-4">990 HYPE on YES, 10 on NO.</p>
              <div className="mt-5">
                <div className="mb-2 flex justify-between font-mono text-[12px]">
                  <span className="mint">YES 990</span>
                  <span className="no">NO 10</span>
                </div>
                <div className="bar" aria-hidden="true">
                  <span className="y" style={{ width: "99%" }} />
                  <span className="n" style={{ width: "1%" }} />
                </div>
              </div>
              <p className="body mt-5 mb-0">
                You put 10 of the 990 on YES and YES wins. The pool is 1,000 HYPE, the creator&apos;s 2 % fee is 20, so 980 is shared by the YES side in proportion to stake. You get back
                10 × 980 / 990 = <b>9.8989 HYPE</b>: you were right and still end about <b>0.101 HYPE short</b>.
              </p>
            </div>
            <ol className="numlist min-w-0">
              <li>
                <b>01</b>
                <span>Total pool = 990 + 10 = 1,000 HYPE.</span>
              </li>
              <li>
                <b>02</b>
                <span>Fee = 1,000 × 200 / 10,000 = 20 HYPE, to the creator.</span>
              </li>
              <li>
                <b>03</b>
                <span>Shared = 1,000 − 20 = 980 HYPE, all to the winning side.</span>
              </li>
              <li>
                <b>04</b>
                <span>Your share = 10 / 990 of it = 9.8989 HYPE (rounded down).</span>
              </li>
              <li>
                <b>05</b>
                <span>Break-even for this YES side needs about 20.21 HYPE or more on NO.</span>
              </li>
            </ol>
          </div>
          <div className="mt-8 flex flex-wrap gap-4">
            <PreviewCtaLink />
          </div>
        </div>
      </section>

      <section className="sec tight lane" aria-label="How a market runs">
        <p className="index m-0" data-reveal="">
          02 / One market, five steps
        </p>
        <h2 className="sec-h mt-4" data-reveal="">
          No resolver. <span className="accent">The pool answers.</span>
        </h2>
        <span className="underbar" aria-hidden="true" />
        <div className="steps mt-12" data-rows="">
          {STEPS.map((s) => (
            <div key={s.k} className="step">
              <div className="card hover h-full">
                <span className="index">{s.k}</span>
                <p className="h4 mt-3">{s.t}</p>
                <p className="body mt-2 mb-0 text-[14px]">{s.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="sec lane" aria-label="The code">
        <div className="split">
          <div className="min-w-0">
            <p className="index m-0" data-reveal="">
              03 / Same code, twice
            </p>
            <h2 className="sec-h mt-4" data-reveal="">
              The preview runs <span className="accent">the contract&apos;s math.</span>
            </h2>
            <span className="underbar" aria-hidden="true" />
            <p className="body mt-6" data-reveal="">
              The payout function is a pure library inside OddvaPoolHouse. The site computes it in its own code and can ask the contract the same question by eth_call, then shows
              whether both agree. Before the house is deployed the call runs against its compiled bytecode placed at a scratch address for that one call.
            </p>
            <Link href="/rules" className="go mt-4" data-reveal="">
              Read the rules <span className="arr">→</span>
            </Link>
          </div>
          <div className="term min-w-0" data-reveal="">
            <div className="term-bar">
              <span className="lights" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="title">OddvaPayoutMath.sol</span>
            </div>
            <pre className="term-body m-0 whitespace-pre-wrap">{`function payoutOf(stake, winPool, losePool, feeBps)
  if (winPool == 0) return 0;          // that market voids
  total = winPool + losePool;
  dist  = total - total * feeBps / 10_000;
  return stake * dist / winPool;        // rounds down

// void: one side empty at lock, or a reading slot
// missed  ->  every stake back, no fee`}</pre>
          </div>
        </div>
      </section>

      <section className="sec tight lane" aria-label="Everything on the site">
        <p className="index m-0" data-reveal="">
          04 / Systems
        </p>
        <h2 className="sec-h mt-4" data-reveal="">
          Everything <span className="accent">here.</span>
        </h2>
        <span className="underbar" aria-hidden="true" />
        <div className="grid4 mt-12" data-rows="">
          {SYSTEMS.map((s, i) => (
            <Link key={s.href} href={s.href} className="sys">
              <span className="idx">{String(i + 1).padStart(2, "0")}</span>
              <span className="go-ar" aria-hidden="true">
                ↗
              </span>
              <span className="h4">{s.t}</span>
              <span className="sub">{s.s}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
