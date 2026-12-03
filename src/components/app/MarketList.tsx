"use client";

import Link from "next/link";
import { CHAIN, explorerAddress } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { countdown, hype, share, usdc, utc } from "@/lib/oddva/fmt";
import { phaseOf } from "@/lib/oddva/math";
import { useMarkets, useNow, usePrice } from "@/lib/oddva/hooks";
import { PHASE_LABEL } from "@/components/app/question";

export function MarketList() {
  const { data, error } = useMarkets();
  const { data: price } = usePrice();
  const now = useNow(price);
  if (!houseLive())
    return (
      <div className="note warn" data-testid="markets-undeployed">
        OddvaPoolHouse is written and tested but not deployed on {CHAIN.name} yet, so there are no markets to list. Creating and staking open the moment it is. Until then the{" "}
        <Link className="link" href="/preview">
          payout preview
        </Link>{" "}
        runs the contract&apos;s compiled code against your numbers, and the{" "}
        <Link className="link" href="/price">
          price source
        </Link>{" "}
        is live.
      </div>
    );
  if (!data) return <p className="note">{error ?? "Reading the house…"}</p>;
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap gap-3 font-mono text-[12px]">
        <span className="tag live">
          <i /> House{" "}
          <a className="link" href={explorerAddress(CONTRACTS.house)} target="_blank" rel="noreferrer">
            {CONTRACTS.house.slice(0, 10)}…
          </a>
        </span>
        {data.held ? <span className="tag">Held {hype(data.held.balance, 4)} HYPE · owed {hype(data.held.owed, 4)}</span> : null}
        {data.scanned?.missing ? <span className="tag no">{data.scanned.missing} block ranges not read yet</span> : null}
        <Link href="/create" className="btn sm primary ml-auto">
          Create a market <span className="arr">→</span>
        </Link>
      </div>
      {data.markets.length === 0 ? (
        <p className="note" data-testid="markets-empty">
          No market has been created on the house yet.
        </p>
      ) : (
        <div className="grid2" data-rows="" data-testid="markets">
          {[...data.markets].reverse().map((m) => {
            const y = BigInt(m.yesPool);
            const n = BigInt(m.noPool);
            const phase = now ? phaseOf({ state: m.state, lockTime: m.lockTime, resolveTime: m.resolveTime, yesPool: y, noPool: n, readAt: m.readings.map((r) => r.at) }, now) : null;
            return (
              <Link key={m.id} href={`/markets/${m.id}`} className="card hover" data-testid={`market-${m.id}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tag">#{m.id}</span>
                  <span className={`tag ${phase === "void" ? "no" : phase === "staking" ? "live" : ""}`}>{phase ? PHASE_LABEL[phase] : "…"}</span>
                  <span className="tag">fee {m.feeBps / 100}%</span>
                </div>
                <p className="h4 mt-4">HYPE ≥ {usdc(m.strikeE6, 4)} USDC?</p>
                <p className="hint mt-1 mb-0">
                  Read from {utc(m.resolveTime)} · locks {utc(m.lockTime)}
                  {now && now < m.lockTime ? ` (in ${countdown(m.lockTime - now)})` : ""}
                </p>
                <div className="mt-4 mb-2 flex justify-between font-mono text-[12px]">
                  <span className="mint">YES {hype(y, 3)}</span>
                  <span className="no">NO {hype(n, 3)}</span>
                </div>
                <div className="bar">
                  <span className="y" style={{ width: share(y, y + n) }} />
                  <span className="n" style={{ width: share(n, y + n) }} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
