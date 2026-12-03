import Link from "next/link";
import { BRAND, CHAIN, explorerAddress, hasGithub } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { POOL_MANAGER } from "@/config/market";
import { NAV, NAV_MORE } from "@/config/nav";
import { CaBox } from "@/components/site/CaCopy";
import { Wordmark } from "@/components/site/Mark";

/* The reference's footer: a centred call to action with pulsing chevrons, four channel cards, then mono link columns. */
export function SiteFooter() {
  const channels = [
    { k: "// open data", t: "Proof JSON ↗", href: "/api/proof" },
    { k: "// for agents", t: "llms.txt →", href: "/llms.txt" },
    { k: "// contract", t: houseLive() ? "Explorer ↗" : "Not deployed yet", href: houseLive() ? `${CHAIN.explorer}/address/${CONTRACTS.house}?tab=logs` : "/rules#contract" },
    BRAND.hasX ? { k: "// updates", t: "X ↗", href: BRAND.x } : hasGithub ? { k: "// source", t: "GitHub ↗", href: BRAND.github } : { k: "// liveness", t: "Health JSON ↗", href: "/api/health" },
  ];
  return (
    <footer className="foot">
      <section className="foot-cta wrap" aria-label="Preview a payout">
        <p className="eyebrow m-0" data-reveal="">
          Before the lock
        </p>
        <h2 className="h2 mt-4" data-reveal="">
          Pick a side <span className="accent">with the numbers in front of you.</span>
        </h2>
        <p className="body mx-auto mt-4 max-w-[620px]" data-reveal="">
          The preview runs the house&apos;s own payout code. It shows the fee, the late-stake effect and the void refund before you sign anything.
        </p>
        <div className="mt-8 flex justify-center" data-reveal="">
          <Link href="/preview" className="btn white" data-testid="footer-cta">
            <span className="chev" aria-hidden="true">
              <span>&gt;</span>
              <span>&gt;</span>
              <span>&gt;</span>
            </span>
            Preview a payout
            <span className="chev" aria-hidden="true">
              <span>&lt;</span>
              <span>&lt;</span>
              <span>&lt;</span>
            </span>
          </Link>
        </div>
        <div className="channels">
          {channels.map((c) => (
            <a key={c.k} className="ch" href={c.href} {...(c.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
              <span className="k">{c.k}</span>
              <span className="t">{c.t}</span>
            </a>
          ))}
        </div>
      </section>
      <div className="wrap">
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] py-8">
          <Wordmark />
          <span className="mono text-[12px] text-[var(--faint)]">
            {BRAND.slogan} · {CHAIN.name} {CHAIN.id} · gas {CHAIN.nativeSymbol}
          </span>
        </div>
        <div className="foot-grid">
          <div>
            <h3>{"// Markets"}</h3>
            <ul>
              {NAV.map((n) => (
                <li key={n.href}>
                  <Link href={n.href}>{n.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>{"// Read"}</h3>
            <ul>
              {NAV_MORE.map((n) => (
                <li key={n.href}>
                  <Link href={n.href}>{n.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>{"// Check"}</h3>
            <ul>
              <li>
                <a href="/api/proof">/api/proof</a>
              </li>
              <li>
                <a href="/api/health">/api/health</a>
              </li>
              <li>
                <a href="/llms.txt">llms.txt</a>
              </li>
              <li>
                <a href={explorerAddress(POOL_MANAGER)} target="_blank" rel="noreferrer">
                  Pool manager ↗
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h3>{"// Elsewhere"}</h3>
            <ul>
              {BRAND.hasX ? (
                <li>
                  <a href={BRAND.x} target="_blank" rel="noreferrer">
                    X {BRAND.xHandle}
                  </a>
                </li>
              ) : (
                <li>X: not set yet</li>
              )}
              {hasGithub ? (
                <li>
                  <a href={BRAND.github} target="_blank" rel="noreferrer">
                    GitHub
                  </a>
                </li>
              ) : (
                <li>Source: published later</li>
              )}
              <li>
                <a href={CHAIN.explorer} target="_blank" rel="noreferrer">
                  {CHAIN.name} explorer
                </a>
              </li>
            </ul>
          </div>
          <div className="grid content-start gap-3">
            <h3 className="m-0">{"// Token"}</h3>
            <CaBox testid="footer-ca" />
          </div>
        </div>
        <div className="foot-bottom">
          <span>© 2026 {BRAND.name}</span>
          <span>No price advice. Stakes can be lost. Set in Space Grotesk &amp; JetBrains Mono.</span>
        </div>
      </div>
    </footer>
  );
}
