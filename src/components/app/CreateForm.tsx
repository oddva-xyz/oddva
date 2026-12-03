"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { decodeEventLog, decodeFunctionResult, encodeFunctionData, type Hex } from "viem";
import { CHAIN, shortAddress } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { HOUSE_ABI } from "@/lib/abi";
import { dryRun } from "@/lib/chain";
import { explain } from "@/lib/client";
import { toUnits, usdc, utc } from "@/lib/oddva/fmt";
import { MAX_FEE_BPS, MAX_LOCK_LEAD, MAX_RESOLVE_GAP, MAX_STRIKE_E6, MIN_LOCK_LEAD, MIN_STAKE } from "@/lib/oddva/math";
import { useNow, usePrice } from "@/lib/oddva/hooks";
import { questionOf } from "@/components/app/question";
import { TxNote, useTx } from "@/components/app/useTx";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";

/** "YYYY-MM-DDTHH:MM" read as UTC. */
const fromInput = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 1000) : null;
};
const toInput = (unix: number) => new Date(unix * 1000).toISOString().slice(0, 16);

export function CreateForm() {
  const { data: price } = usePrice();
  const chainNow = useNow(price);
  const { address, onChain } = useWallet();
  const { open } = useWalletModal();
  const tx = useTx();
  const [strike, setStrike] = useState("");
  const [lock, setLock] = useState("");
  const [resolve, setResolve] = useState("");
  const [fee, setFee] = useState("100");
  const [cap, setCap] = useState("");
  const [dry, setDry] = useState<string | null>(null);
  const [made, setMade] = useState<number | null>(null);

  // Defaults once (set while rendering, the first time the clock and the price are known): strike = live price rounded
  // down to cents, lock in 2 h (whole hour), reading 1 h after the lock.
  if (!lock && chainNow) {
    const t = Math.ceil((chainNow + 7200) / 3600) * 3600;
    setLock(toInput(t));
    setResolve(toInput(t + 3600));
  }
  if (!strike && price?.pool) setStrike(usdc((BigInt(price.pool.priceE6) / 10_000n) * 10_000n, 2).replace(/,/g, ""));

  const minute = Math.floor(chainNow / 60);
  const v = useMemo(() => {
    const now = minute * 60;
    const errs: string[] = [];
    const s = toUnits(strike, 6);
    const l = fromInput(lock);
    const r = fromInput(resolve);
    const f = /^\d{1,3}$/.test(fee) ? Number(fee) : NaN;
    const c = cap.trim() === "" ? 0n : toUnits(cap, 18);
    if (s === null || s === 0n || s > MAX_STRIKE_E6) errs.push("Strike: a USDC price above 0 with up to 6 decimals.");
    if (!Number.isFinite(f) || f > MAX_FEE_BPS) errs.push("Fee: 0 to 500 bps (0 % to 5 %).");
    if (l === null) errs.push("Lock time: pick a date and time (UTC).");
    else if (now && l < now + MIN_LOCK_LEAD + 60) errs.push("Lock time: at least 6 minutes from now (the contract needs 5 when it runs).");
    else if (now && l > now + MAX_LOCK_LEAD) errs.push("Lock time: at most 90 days ahead.");
    if (r === null) errs.push("Reading time: pick a date and time (UTC).");
    else if (l !== null && (r < l || r > l + MAX_RESOLVE_GAP)) errs.push("Reading time: at or after the lock, and at most 30 days after it.");
    if (c === null || (c !== 0n && c < 2n * MIN_STAKE)) errs.push("Cap: empty for none, or at least 0.0002 HYPE.");
    if (errs.length) return { errs, data: null as Hex | null, s: 0n, r: 0 };
    const data = encodeFunctionData({ abi: HOUSE_ABI, functionName: "createMarket", args: [s!, BigInt(l!), BigInt(r!), f, c!] } as never) as Hex;
    return { errs, data, s: s!, r: r! };
  }, [strike, lock, resolve, fee, cap, minute]);

  // A dry run answers for one calldata: a new calldata hides the old answer.
  const [dryFor, setDryFor] = useState<Hex | null>(null);
  if (dry && dryFor !== v.data) {
    setDry(null);
    setDryFor(v.data);
  }

  const runDry = async () => {
    if (!v.data) return;
    setDryFor(v.data);
    if (!houseLive()) return setDry("The house is not deployed yet: there is no contract to run this against. The calldata above is what your wallet would sign.");
    const from = address ?? "0x000000000000000000000000000000000000dEaD";
    try {
      const r = await dryRun(from, CONTRACTS.house, v.data);
      if (r.ok) {
        const id = decodeFunctionResult({ abi: HOUSE_ABI, functionName: "createMarket", data: r.result } as never) as bigint;
        setDry(`Would pass: it would become market #${id} (eth_call from ${shortAddress(from)} at the latest block).`);
      } else setDry(`Would be refused: ${explain(r.error)}`);
    } catch (e) {
      setDry(`Could not run the dry run: ${explain(e)}`);
    }
  };

  const send = async () => {
    if (!v.data) return;
    if (!address) return open();
    const r = await tx.run("Create market", { to: CONTRACTS.house, data: v.data });
    if (!r) return;
    for (const log of r.logs) {
      try {
        const ev = decodeEventLog({ abi: HOUSE_ABI, data: log.data as Hex, topics: log.topics as [Hex, ...Hex[]] }) as { eventName: string; args: { id?: bigint } };
        if (ev.eventName === "MarketCreated" && ev.args.id !== undefined) setMade(Number(ev.args.id));
      } catch {
        /* other logs */
      }
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <section className="panel grid content-start gap-5" data-reveal="">
        <label className="field">
          <span>Strike (USDC per HYPE)</span>
          <input className="input" inputMode="decimal" value={strike} onChange={(e) => setStrike(e.target.value)} data-testid="create-strike" />
          <span className="hint">YES wins when the median reading is at or above this. Live pool now: {price?.pool ? `${usdc(price.pool.priceE6, 4)} USDC` : "reading…"}</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="field">
            <span>Staking closes (UTC)</span>
            <input className="input" type="datetime-local" value={lock} onChange={(e) => setLock(e.target.value)} data-testid="create-lock" />
          </label>
          <label className="field">
            <span>Reading starts (UTC)</span>
            <input className="input" type="datetime-local" value={resolve} onChange={(e) => setResolve(e.target.value)} data-testid="create-resolve" />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="field">
            <span>Your fee (bps, max 500)</span>
            <input className="input" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} data-testid="create-fee" />
            <span className="hint">100 bps = 1 % of the whole pool, paid to you only if the market resolves.</span>
          </label>
          <label className="field">
            <span>Cap per market (HYPE, optional)</span>
            <input className="input" inputMode="decimal" value={cap} placeholder="no cap" onChange={(e) => setCap(e.target.value)} data-testid="create-cap" />
            <span className="hint">Limits both sides together. A small cap keeps a market below the cost of pushing the pool.</span>
          </label>
        </div>
        {v.errs.length ? (
          <ul className="note warn m-0 list-disc pl-6" data-testid="create-errors">
            {v.errs.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="panel grid content-start gap-4" data-reveal="">
        <p className="eyebrow m-0">What you are about to create</p>
        {v.data ? (
          <>
            <p className="h4 m-0" data-testid="create-question">
              {questionOf(v.s, v.r)}
            </p>
            <p className="hint m-0">
              Three readings, one per 10-minute slot from {utc(v.r)}. A slot that passes with no reading voids the market and refunds everyone. You can claim your fee after it resolves;
              you cannot cancel it, change it or touch any stake.
            </p>
            <code className="code" data-testid="create-calldata">{`to:    ${houseLive() ? CONTRACTS.house : "(OddvaPoolHouse, not deployed yet)"}\nvalue: 0\ndata:  ${v.data}`}</code>
          </>
        ) : (
          <p className="hint m-0">Fix the fields on the left to see the question and the exact calldata.</p>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn sm" disabled={!v.data} onClick={runDry} data-testid="create-dry">
            Dry run
          </button>
          <button type="button" className="btn primary" disabled={!v.data || !houseLive() || tx.busy || (Boolean(address) && !onChain)} onClick={send} data-testid="create-send">
            {!houseLive() ? "Not deployed yet" : address ? "Create market" : "Connect to create"}
          </button>
        </div>
        {address && !onChain ? <p className="note warn m-0">Switch the wallet to {CHAIN.name} first (wallet menu in the header).</p> : null}
        {dry ? <p className={`note m-0 ${/^Would pass/.test(dry) ? "good" : /refused|not run/.test(dry) ? "bad" : "warn"}`} data-testid="create-dry-out">{dry}</p> : null}
        <TxNote state={tx.state} />
        {made !== null ? (
          <Link className="btn mint" href={`/markets/${made}`} data-testid="create-made">
            Open market #{made} <span className="arr">→</span>
          </Link>
        ) : null}
      </section>
    </div>
  );
}
