"use client";

import { CountUp } from "@/components/site/CountUp";
import { CHAIN } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { hype, usdc } from "@/lib/oddva/fmt";
import { useMarkets, usePrice } from "@/lib/oddva/hooks";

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
        <span className="c">Markets on the house</span>
      </div>
      <div>
        <span className="n">5 %</span>
        <span className="c">Creator fee cap, fixed per market</span>
      </div>
    </div>
  );
}
