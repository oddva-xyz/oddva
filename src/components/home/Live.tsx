"use client";

import Link from "next/link";
import { CountUp } from "@/components/site/CountUp";
import { CHAIN } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { hype, usdc } from "@/lib/oddva/fmt";
import { latestMarkets, previewCta, stakingCount } from "@/lib/oddva/copy";
import { useMarkets, useNow, usePrice } from "@/lib/oddva/hooks";

/* Live pieces of the home page. Every number is read from Elysium through this site's API routes; nothing is invented. */

/** The hero terminal: it "types" two real requests and prints their answers (the answers are live; the typing is motion). */
export function HeroTerminal() {
  const { data: p, error } = usePrice();
  const { data: h } = useMarkets();
  const price = p?.pool ? `${usdc(p.pool.priceE6, 4)} USDC` : error ? "unavailable" : "reading…";
  const lines = [
    { cmd: "curl oddva.xyz/api/price", out: [`chain   ${p?.chainId ?? "…"} (${CHAIN.name})`, `block   ${p?.block?.toLocaleString("en-US") ?? "…"}`, `HYPE    ${price}`, `source  Uniswap v4 HYPE/USDC, fee 0.30 %`] },
    {
      cmd: "curl oddva.xyz/api/markets",
      out: houseLive()
        ? [`house    ${CONTRACTS.house.slice(0, 10)}…`, `markets  ${h ? h.markets.length : "…"}`, `held     ${h?.held ? `${hype(h.held.balance, 4)} HYPE` : "…"}`]
        : ["house    not deployed yet", "markets  0 (nothing to read until it is)"],
    },
    { cmd: "payout 10 YES --pools 990/10 --fee 200", out: ["pool 1,000 · fee 20 · shared 980", "10 × 980 / 990 = 9.8989 HYPE back", "right, and still about 0.101 HYPE short"] },
  ];
  let d = 0.3;
  return (
    <div className="term" data-testid="hero-term">
      <div className="term-bar">
        <span className="lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="title">oddva@elysium:~</span>
        <span className="live">
          <i className="dot pulse" /> READ
        </span>
      </div>
      <div className="term-body typed">
        {lines.map((l) => {
          const start = d;
          d += l.cmd.length * 0.04 + 0.5;
          return (
            <span key={l.cmd} className="ln" style={{ "--d": `${start}s` } as React.CSSProperties}>
              <span className="p">$ </span>
              <span className="cmd" style={{ "--n": l.cmd.length, "--d": `${start}s` } as React.CSSProperties}>
                {l.cmd}
              </span>
              <span className="out ln" style={{ "--d": `${d - 0.2}s` } as React.CSSProperties}>
                {l.out.map((o) => (
                  <span key={o} className="block">
                    {o}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
        <span className="p">$ </span>
        <span className="cur" aria-hidden="true" />
      </div>
    </div>
  );
}

/** The stats strip: live price, head block, markets on the house, the fee cap. */
export function StatsStrip() {
  const { data: p } = usePrice();
  const { data: h } = useMarkets();
  const priceN = p?.pool ? Number(BigInt(p.pool.priceE6)) / 1e6 : null;
  return (
    <div className="stats" data-testid="stats">
      <div>
        <span className="n mint">{priceN !== null ? <CountUp value={priceN} digits={3} /> : "…"}</span>
        <span className="c">HYPE in USDC · live pool</span>
      </div>
      <div>
        <span className="n">{p?.block ? <CountUp value={p.block} /> : "…"}</span>
        <span className="c">{CHAIN.name} block</span>
      </div>
      <div>
        <span className="n" data-testid="stat-markets">
          {houseLive() ? (h ? <CountUp value={h.markets.length} /> : "…") : "Not deployed"}
        </span>
        <span className="c">
          Markets on the house
          {houseLive() && h?.counts ? ` · ${Object.values(h.counts).reduce((a, b) => a + b, 0)} events (${h.counts.Staked ?? 0} stakes, ${h.counts.PriceRead ?? 0} readings)` : ""}
        </span>
      </div>
      <div>
        <span className="n">5 %</span>
        <span className="c">Creator fee cap, fixed per market</span>
      </div>
    </div>
  );
}

/** The CTA under the worked example: "live pools" only while at least one market is taking stakes (read from /api/markets). */
export function PreviewCtaLink() {
  const { data: p } = usePrice();
  const { data: h } = useMarkets();
  const now = useNow(p);
  const label = previewCta(stakingCount(h?.markets ?? [], now));
  return (
    <Link href="/preview" className="go" data-testid="preview-cta">
      {label} <span className="arr">→</span>
    </Link>
  );
}

/**
 * Latest markets on the house, from /api/markets: the newest settled one and the newest one taking stakes. With no market
 * at all it says so in one line; until the data arrives it renders nothing.
 */
export function LatestMarket() {
  const { data: p } = usePrice();
  const { data: h } = useMarkets();
  const now = useNow(p);
  if (!h || !now) return null;
  if (!h.deployed || h.markets.length === 0)
    return (
      <p className="body m-0" data-testid="latest-none">
        No market has been opened yet.
      </p>
    );
  const { settled, open } = latestMarkets(h.markets, now);
  if (!settled && !open)
    return (
      <p className="body m-0" data-testid="latest-none">
        No market is taking stakes right now, and none has settled yet. <Link className="link" href="/markets">See every market</Link>.
      </p>
    );
  return (
    <div className="grid gap-4 md:grid-cols-2" data-testid="latest-markets">
      {settled ? (
        <Link href={`/markets/${settled.id}`} className="sys">
          <span className="idx">Settled</span>
          <span className="h4">Market #{settled.id}</span>
          <span className="sub">
            HYPE ≥ {usdc(settled.strikeE6, 2)} USDC · median of 3 readings {usdc(settled.settlePriceE6, 4)} · outcome {settled.outcome === 1 ? "YES" : "NO"} · readings, transactions and payouts
          </span>
        </Link>
      ) : null}
      {open ? (
        <Link href={`/markets/${open.id}`} className="sys">
          <span className="idx">Taking stakes</span>
          <span className="h4">Market #{open.id}</span>
          <span className="sub">
            HYPE ≥ {usdc(open.strikeE6, 2)} USDC · YES {hype(open.yesPool, 4)} / NO {hype(open.noPool, 4)} HYPE · stake dry run, no wallet
          </span>
        </Link>
      ) : null}
    </div>
  );
}
