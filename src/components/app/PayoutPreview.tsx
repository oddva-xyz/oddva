"use client";

import { useEffect, useMemo, useState } from "react";
import { breakEvenOther, multiple, preview, type Side } from "@/lib/oddva/math";
import { hype, share, toUnits } from "@/lib/oddva/fmt";

/*
 * The payout preview: what comes back if your side wins, loses or the market is void, and how late stakes on either side
 * change it. The arithmetic is lib/oddva/math.ts (the contract's code in bigint); "Check against the contract" runs
 * OddvaPoolHouse.quote() by eth_call through /api/quote and shows whether both agree.
 * `pools` fixed = the pools come from a live market (read-only here); otherwise they are editable inputs.
 */

type Props = {
  yes: string; // HYPE (decimal text)
  no: string;
  feeBps: number;
  fixedPools?: boolean;
  fixedFee?: boolean;
  side?: Side;
  amount?: string;
  onChange?: (v: { side: Side; amount: bigint | null }) => void;
  testid?: string;
};

type Check = { agree: boolean; source: string; contract: { ifRight: string } } | { error: string };

export function PayoutPreview({ yes, no, feeBps, fixedPools = false, fixedFee = false, side: side0 = 1, amount: amount0 = "10", onChange, testid = "preview" }: Props) {
  const [yesT, setYes] = useState(yes);
  const [noT, setNo] = useState(no);
  const [feeT, setFee] = useState(String(feeBps));
  const [side, setSide] = useState<Side>(side0);
  const [amtT, setAmt] = useState(amount0);
  const [addYT, setAddY] = useState("0");
  const [addNT, setAddN] = useState("0");
  const [check, setCheck] = useState<Check | null>(null);
  const [checking, setChecking] = useState(false);

  // Live pools and fee come from the parent when fixed (read-only inputs), so they are used directly.
  const yesV = fixedPools ? yes : yesT;
  const noV = fixedPools ? no : noT;
  const feeV = fixedFee ? String(feeBps) : feeT;

  const y = toUnits(yesV, 18);
  const n = toUnits(noV, 18);
  const fee = /^\d{1,3}$/.test(feeV) && Number(feeV) <= 500 ? Number(feeV) : null;
  const amt = toUnits(amtT, 18);
  const ay = toUnits(addYT, 18);
  const an = toUnits(addNT, 18);
  const valid = y !== null && n !== null && fee !== null && amt !== null && amt > 0n && ay !== null && an !== null;

  useEffect(() => onChange?.({ side, amount: amt && amt > 0n ? amt : null }), [side, amt, onChange]);
  // A contract check answers for one set of inputs; any change hides it.
  const inputsKey = [yesV, noV, feeV, side, amtT, addYT, addNT].join("|");
  const [checkFor, setCheckFor] = useState(inputsKey);
  if (checkFor !== inputsKey) {
    setCheckFor(inputsKey);
    if (check) setCheck(null);
  }

  const r = useMemo(() => (valid ? preview(y!, n!, fee!, side, amt!, ay!, an!) : null), [valid, y, n, fee, side, amt, ay, an]);
  const now = useMemo(() => (valid ? preview(y!, n!, fee!, side, amt!, 0n, 0n) : null), [valid, y, n, fee, side, amt]);

  const winPool = valid ? (side === 1 ? y! + ay! + amt! : n! + an! + amt!) : 0n;
  const losePool = valid ? (side === 1 ? n! + an! : y! + ay!) : 0n;
  const total = winPool + losePool;
  const be = valid ? breakEvenOther(winPool, fee!) : null;
  const net = r ? r.ifRight - amt! : 0n;

  const runCheck = async () => {
    if (!valid) return;
    setChecking(true);
    const qs = new URLSearchParams({ yes: y!.toString(), no: n!.toString(), fee: String(fee), side: String(side), amount: amt!.toString(), addYes: ay!.toString(), addNo: an!.toString() });
    try {
      const res = await fetch(`/api/quote?${qs}`, { cache: "no-store" });
      const body = await res.json();
      setCheck(res.ok ? body : { error: body?.error ?? `Request failed (${res.status}).` });
    } catch {
      setCheck({ error: "Network error." });
    } finally {
      setChecking(false);
    }
  };

  const sideWord = side === 1 ? "YES" : "NO";
  return (
    <div className="grid gap-6" data-testid={testid}>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="field">
          <span>YES pool (HYPE)</span>
          <input className="input" inputMode="decimal" value={yesV} onChange={(e) => setYes(e.target.value)} readOnly={fixedPools} data-testid={`${testid}-yes`} />
        </label>
        <label className="field">
          <span>NO pool (HYPE)</span>
          <input className="input" inputMode="decimal" value={noV} onChange={(e) => setNo(e.target.value)} readOnly={fixedPools} data-testid={`${testid}-no`} />
        </label>
        <label className="field">
          <span>Creator fee (bps, max 500)</span>
          <input className="input" inputMode="numeric" value={feeV} onChange={(e) => setFee(e.target.value)} readOnly={fixedFee} data-testid={`${testid}-fee`} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
        <div className="field">
          <span>Your side</span>
          <div className="flex gap-2">
            <button type="button" className="btn yes sm" aria-pressed={side === 1} onClick={() => setSide(1)} data-testid={`${testid}-side-yes`}>
              YES
            </button>
            <button type="button" className="btn no sm" aria-pressed={side === 2} onClick={() => setSide(2)} data-testid={`${testid}-side-no`}>
              NO
            </button>
          </div>
        </div>
        <label className="field">
          <span>Your stake (HYPE)</span>
          <input className="input" inputMode="decimal" value={amtT} onChange={(e) => setAmt(e.target.value)} data-testid={`${testid}-amount`} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field">
          <span>Others add to YES before lock (HYPE)</span>
          <input className="input" inputMode="decimal" value={addYT} onChange={(e) => setAddY(e.target.value)} data-testid={`${testid}-addyes`} />
        </label>
        <label className="field">
          <span>Others add to NO before lock (HYPE)</span>
          <input className="input" inputMode="decimal" value={addNT} onChange={(e) => setAddN(e.target.value)} data-testid={`${testid}-addno`} />
        </label>
      </div>

      {!valid || !r ? (
        <p className="note warn">Enter amounts in HYPE (up to 18 decimals), a fee from 0 to 500 bps and a stake above 0.</p>
      ) : (
        <>
          <div>
            <div className="mb-2 flex justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
              <span className="mint">YES {hype(side === 1 ? winPool : losePool, 2)}</span>
              <span className="no">NO {hype(side === 1 ? losePool : winPool, 2)}</span>
            </div>
            <div className="bar" aria-hidden="true">
              <span className="y" style={{ width: share(side === 1 ? winPool : losePool, total) }} />
              <span className="n" style={{ width: share(side === 1 ? losePool : winPool, total) }} />
            </div>
            <p className="hint mt-2">At lock with these numbers: pool {hype(total, 4)} HYPE, fee {hype((total * BigInt(fee!)) / 10_000n, 4)} HYPE to the creator, {hype(total - (total * BigInt(fee!)) / 10_000n, 4)} HYPE shared by the winning side.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3" data-testid={`${testid}-out`}>
            <div className="outcome right">
              <span className="label">{sideWord} wins (you are right)</span>
              <span className="v" data-testid={`${testid}-right`}>{hype(r.ifRight, 6)}</span>
              <span className="d">
                {r.voidsIfLockedNow ? "One side would still be empty at lock: the market voids and refunds you." : `${multiple(r.ifRight, amt!)}× your stake · net ${net >= 0n ? "+" : "−"}${hype(net >= 0n ? net : -net, 6)} HYPE`}
              </span>
            </div>
            <div className="outcome wrong">
              <span className="label">{side === 1 ? "NO" : "YES"} wins (you are wrong)</span>
              <span className="v" data-testid={`${testid}-wrong`}>{hype(r.ifWrong, 6)}</span>
              <span className="d">The losing side gets nothing back: −{hype(amt!, 6)} HYPE.</span>
            </div>
            <div className="outcome">
              <span className="label">Market void</span>
              <span className="v" data-testid={`${testid}-void`}>{hype(r.ifVoid, 6)}</span>
              <span className="d">Full stake back, no fee: when a side is empty at lock or a reading slot is missed.</span>
            </div>
          </div>
          {!r.voidsIfLockedNow && r.ifRight < amt! ? (
            <p className="note bad" data-testid={`${testid}-loss-when-right`}>
              Being right still pays back less than you put in: the other side holds {hype(losePool, 4)} HYPE, below the {be !== null ? hype(be, 4) : "0"} HYPE it needs for a {sideWord} stake to break even after a {fee! / 100}% fee.
            </p>
          ) : null}
          {now && (ay! > 0n || an! > 0n) ? (
            <p className="note" data-testid={`${testid}-late`}>
              Without the late stakes you would get {hype(now.ifRight, 6)} HYPE if right. The late stakes change that by {r.ifRight >= now.ifRight ? "+" : "−"}
              {hype(r.ifRight >= now.ifRight ? r.ifRight - now.ifRight : now.ifRight - r.ifRight, 6)} HYPE. Stakes are final; anyone can still add to either side until the lock.
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn sm" onClick={runCheck} disabled={checking} data-testid={`${testid}-check`}>
              {checking ? "Checking…" : "Check against the contract"} <span className="arr">→</span>
            </button>
            {check ? (
              "error" in check ? (
                <span className="note bad">{check.error}</span>
              ) : (
                <span className={`note ${check.agree ? "good" : "bad"}`} data-testid={`${testid}-check-out`}>
                  {check.agree ? "Match" : "Mismatch"}: {check.source} returned {hype(check.contract.ifRight, 6)} HYPE if right.
                </span>
              )
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
