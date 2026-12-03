"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { encodeFunctionData, type Hex } from "viem";
import { explorerAddress, explorerTx, shortAddress } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { HOUSE_ABI } from "@/lib/abi";
import { dryRun, houseRead } from "@/lib/chain";
import { explain } from "@/lib/client";
import { countdown, hype, share, usdc, utc } from "@/lib/oddva/fmt";
import { moveCost, openSlot, phaseOf, READ_SLOT, sqrtFromPriceE6, type Side } from "@/lib/oddva/math";
import { useMarket, useNow, usePrice, type PublicMarket } from "@/lib/oddva/hooks";
import { PayoutPreview } from "@/components/app/PayoutPreview";
import { PHASE_LABEL, questionOf } from "@/components/app/question";
import { TxNote, useTx } from "@/components/app/useTx";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";

const enc = (fn: string, args: unknown[]) => encodeFunctionData({ abi: HOUSE_ABI, functionName: fn, args } as never) as Hex;

export function MarketView({ id }: { id: number }) {
  const { data, error } = useMarket(id);
  const m = data?.market ?? null;
  if (!houseLive())
    return (
      <p className="note warn" data-testid="market-undeployed">
        OddvaPoolHouse is not deployed yet, so there is no market #{id} to read. The <Link className="link" href="/preview">payout preview</Link> and the <Link className="link" href="/price">live price source</Link> work today.
      </p>
    );
  if (!data) return <p className="note">{error ?? "Reading the market from the chain…"}</p>;
  if (!m) return <p className="note bad">No market #{id} on the house (yet).</p>;
  return <MarketBody m={m} />;
}

function MarketBody({ m }: { m: PublicMarket }) {
  const { data: price } = usePrice();
  const now = useNow(price);
  const { address, onChain } = useWallet();
  const { open } = useWalletModal();
  const tx = useTx();
  const [side, setSide] = useState<Side>(1);
  const [amount, setAmount] = useState<bigint | null>(null);
  const [mineRaw, setMine] = useState<{ who: string; yes: bigint; no: bigint; claimable: bigint; refund: boolean; claimed: boolean } | null>(null);
  const mine = address && mineRaw?.who === address ? mineRaw : null;
  const [dry, setDry] = useState<{ label: string; data: Hex; value?: bigint; result: string } | null>(null);

  const yes = BigInt(m.yesPool);
  const no = BigInt(m.noPool);
  const total = yes + no;
  const readAt = m.readings.map((r) => r.at);
  const phase = now ? phaseOf({ state: m.state, lockTime: m.lockTime, resolveTime: m.resolveTime, yesPool: yes, noPool: no, readAt }, now) : null;
  const slot = now ? openSlot(m.resolveTime, now) : -1;

  const loadMine = useCallback(async () => {
    if (!address) return;
    try {
      const [y, n, c, cl] = await Promise.all([
        houseRead<bigint>("yesStakeOf", [BigInt(m.id), address]),
        houseRead<bigint>("noStakeOf", [BigInt(m.id), address]),
        houseRead<readonly [bigint, boolean]>("claimableOf", [BigInt(m.id), address]),
        houseRead<boolean>("claimed", [BigInt(m.id), address]),
      ]);
      setMine({ who: address, yes: y ?? 0n, no: n ?? 0n, claimable: c?.[0] ?? 0n, refund: c?.[1] ?? false, claimed: Boolean(cl) });
    } catch {
      setMine(null);
    }
  }, [address, m.id]);
  useEffect(() => {
    const t = setTimeout(() => void loadMine(), 0);
    return () => clearTimeout(t);
  }, [loadMine, m.yesPool, m.noPool, m.state, tx.state.kind]);

  const act = async (label: string, data: Hex, value?: bigint) => {
    if (!address) return open();
    const r = await tx.run(label, { to: CONTRACTS.house, data, value });
    if (r) void loadMine();
  };
  const dryRunOf = async (label: string, data: Hex, value?: bigint) => {
    const from = address ?? "0x000000000000000000000000000000000000dEaD";
    try {
      const r = await dryRun(from, CONTRACTS.house, data, value);
      setDry({ label, data, value, result: r.ok ? `Would pass (eth_call from ${shortAddress(from)} at the latest block).` : `Would be refused: ${explain(r.error)}` });
    } catch (e) {
      setDry({ label, data, value, result: `Could not run the dry run: ${explain(e)}` });
    }
  };

  // Cost to push the pool to the strike with today's active liquidity (an estimate; see /price).
  const liq = price?.pool ? BigInt(price.pool.liquidity) : null;
  const sq = price?.pool ? BigInt(price.pool.sqrtPriceX96) : null;
  const move = liq && sq ? moveCost(liq, sq, sqrtFromPriceE6(BigInt(m.strikeE6))) : null;

  const stakeData = enc("stake", [BigInt(m.id), side]);
  const outcomeWord = m.outcome === 1 ? "YES" : m.outcome === 2 ? "NO" : "";
  return (
    <div className="grid gap-8" data-testid="market-view">
      <section className="card accent" data-reveal="">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`tag ${m.state === 2 ? "no" : m.state === 1 ? "live" : ""}`} data-testid="market-phase">
            <i /> {phase ? PHASE_LABEL[phase] : "…"}
          </span>
          <span className="tag">Market #{m.id}</span>
          <span className="tag">Fee {m.feeBps / 100}% to creator</span>
          {m.cap !== "0" ? <span className="tag">Cap {hype(m.cap, 2)} HYPE</span> : null}
        </div>
        <h2 className="h3 mt-5" data-testid="market-question">
          {questionOf(m.strikeE6, m.resolveTime)}
        </h2>
        <p className="body mt-3 mb-0">
          YES if the median of three pool readings (one per 10-minute slot from {utc(m.resolveTime)}) is at or above {usdc(m.strikeE6, 4)} USDC. Staking closes {utc(m.lockTime)}
          {now && now < m.lockTime ? ` (in ${countdown(m.lockTime - now)})` : ""}. Creator{" "}
          <a className="link" href={explorerAddress(m.creator)} target="_blank" rel="noreferrer">
            {shortAddress(m.creator)}
          </a>
          {m.createdTx ? (
            <>
              {" "}
              ·{" "}
              <a className="link" href={explorerTx(m.createdTx)} target="_blank" rel="noreferrer">
                creation tx
              </a>
            </>
          ) : null}
        </p>
        <div className="mt-6">
          <div className="mb-2 flex justify-between font-mono text-[12px]">
            <span className="mint">YES {hype(yes, 4)} HYPE</span>
            <span className="muted">{m.stakers} stakers</span>
            <span className="no">NO {hype(no, 4)} HYPE</span>
          </div>
          <div className="bar">
            <span className="y" style={{ width: share(yes, total) }} />
            <span className="n" style={{ width: share(no, total) }} />
          </div>
        </div>
        {m.state === 1 ? (
          <p className="note good mt-5" data-testid="market-result">
            Resolved {outcomeWord}: median reading {usdc(m.settlePriceE6, 4)} USDC vs strike {usdc(m.strikeE6, 4)}. Fee {hype(m.feeAmount, 6)} HYPE. Each winning HYPE gets{" "}
            {(() => {
              const win = m.outcome === 1 ? yes : no;
              return win > 0n ? hype(((total - BigInt(m.feeAmount)) * 10n ** 18n) / win, 6) : "—";
            })()}{" "}
            HYPE back.
          </p>
        ) : m.state === 2 ? (
          <p className="note warn mt-5" data-testid="market-result">
            Void ({m.voidReason === 1 ? "one side was empty at lock" : "a reading slot passed without a reading"}): every stake is refunded in full, no fee.
          </p>
        ) : null}
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <section className="panel" data-reveal="">
          <p className="eyebrow m-0">Payout preview · live pools</p>
          <p className="body mt-2">Pools below are this market&apos;s, read from the chain. Change your side, stake and the late stakes others might add.</p>
          <div className="mt-5">
            <PayoutPreview yes={hype(yes, 18)} no={hype(no, 18)} feeBps={m.feeBps} fixedPools fixedFee amount="1" onChange={({ side: s, amount: a }) => (setSide(s), setAmount(a))} testid="mk-preview" />
          </div>
        </section>

        <section className="panel grid content-start gap-4" data-reveal="">
          <p className="eyebrow m-0">Act on chain</p>
          {mine ? (
            <dl className="kv" data-testid="my-position">
              <dt>Your YES</dt>
              <dd>{hype(mine.yes, 6)} HYPE</dd>
              <dt>Your NO</dt>
              <dd>{hype(mine.no, 6)} HYPE</dd>
              <dt>Claimable now</dt>
              <dd>{mine.claimed ? "claimed" : `${hype(mine.claimable, 6)} HYPE${mine.refund ? " (refund)" : ""}`}</dd>
            </dl>
          ) : (
            <p className="hint m-0">Connect a wallet to see your stakes in this market.</p>
          )}
          {phase === "staking" ? (
            <>
              <button type="button" className="btn primary" disabled={!amount || tx.busy || (Boolean(address) && !onChain)} onClick={() => amount && act(`Stake ${hype(amount, 4)} HYPE on ${side === 1 ? "YES" : "NO"}`, stakeData, amount)} data-testid="stake-btn">
                {address ? `Stake ${amount ? hype(amount, 4) : "—"} HYPE on ${side === 1 ? "YES" : "NO"}` : "Connect to stake"}
              </button>
              <button type="button" className="btn sm" disabled={!amount} onClick={() => amount && dryRunOf("stake", stakeData, amount)} data-testid="stake-dry">
                Dry run (no wallet needed)
              </button>
              <p className="hint m-0">Stakes are final: there is no unstake, and the creator cannot cancel the market.</p>
            </>
          ) : null}
          {phase === "reading" && slot >= 0 && m.readings[slot]?.at === 0 ? (
            <>
              <button type="button" className="btn primary" disabled={tx.busy} onClick={() => act(`Record reading ${slot + 1} of 3`, enc("recordPrice", [BigInt(m.id)]))} data-testid="read-btn">
                Record reading {slot + 1} of 3
              </button>
              <p className="hint m-0">Anyone with a plain wallet can record it (contracts are refused). Slot {slot + 1} closes in {countdown(m.resolveTime + READ_SLOT * (slot + 1) - now)}.</p>
            </>
          ) : null}
          {phase === "settle" ? (
            <button type="button" className="btn primary" disabled={tx.busy} onClick={() => act("Settle", enc("settle", [BigInt(m.id)]))} data-testid="settle-btn">
              Settle market #{m.id}
            </button>
          ) : null}
          {mine && !mine.claimed && mine.claimable > 0n ? (
            <button type="button" className="btn primary" disabled={tx.busy} onClick={() => act(mine.refund ? "Claim refund" : "Claim payout", enc("claim", [BigInt(m.id)]))} data-testid="claim-btn">
              {mine.refund ? "Claim refund" : "Claim payout"} · {hype(mine.claimable, 6)} HYPE
            </button>
          ) : null}
          {address && address.toLowerCase() === m.creator.toLowerCase() && m.state === 1 && !m.feeClaimed && m.feeAmount !== "0" ? (
            <button type="button" className="btn" disabled={tx.busy} onClick={() => act("Claim creator fee", enc("claimFee", [BigInt(m.id)]))} data-testid="fee-btn">
              Claim creator fee · {hype(m.feeAmount, 6)} HYPE
            </button>
          ) : null}
          <TxNote state={tx.state} />
          {dry ? (
            <div className="grid gap-2" data-testid="dry-out">
              <p className={`note ${/refused|not run/i.test(dry.result) ? "bad" : "good"}`}>{dry.result}</p>
              <code className="code">{`to:    ${CONTRACTS.house}\nvalue: ${dry.value ? `${dry.value} wei (${hype(dry.value, 6)} HYPE)` : "0"}\ndata:  ${dry.data}`}</code>
            </div>
          ) : null}
        </section>
      </div>

      <section className="panel" data-reveal="">
        <p className="eyebrow m-0">Readings</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3" data-testid="slots">
          {m.readings.map((r, k) => {
            const start = m.resolveTime + READ_SLOT * k;
            const end = start + READ_SLOT;
            const state = r.at ? "done" : now >= end ? "missed" : now >= start ? "open" : "";
            return (
              <div key={k} className={`slot ${state}`}>
                <span className="label">
                  Slot {k + 1} · {utc(start).slice(11)}–{utc(end).slice(11)}
                </span>
                <span className="num text-[18px] text-white">{r.at ? `${usdc(r.priceE6, 4)} USDC` : state === "missed" ? "missed" : state === "open" ? "open now" : "not yet"}</span>
                {r.at ? (
                  <span className="hint">
                    by {shortAddress(r.reader)} at {utc(r.at).slice(11)}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
        {move ? (
          <p className="hint mt-4" data-testid="move-cost">
            Live pool {price?.pool ? usdc(price.pool.priceE6, 4) : "—"} USDC per HYPE. With the active liquidity read now, pushing the pool to the strike would take about {move.token === "HYPE" ? hype(move.amount, 2) : usdc(move.amount, 2)} {move.token} swapped in if the
            liquidity at the current price stayed the same (before the 0.30 % fee). Liquidity is thinner further out on this pool, so the real cost can be much lower. A pool price can be pushed: compare
            that with what this market holds ({hype(total, 2)} HYPE).{" "}
            <Link className="link" href="/price">
              How readings work
            </Link>
          </p>
        ) : null}
      </section>

      <section className="panel" data-reveal="">
        <p className="eyebrow m-0">History from the house&apos;s events</p>
        {m.activity.length === 0 ? (
          <p className="hint mt-3 mb-0">No events yet.</p>
        ) : (
          <table className="mtable stack mt-3" data-testid="activity">
            <thead>
              <tr>
                <th>Event</th>
                <th>Account</th>
                <th className="num">Amount / price</th>
                <th className="num">Tx</th>
              </tr>
            </thead>
            <tbody>
              {[...m.activity].reverse().map((a) => (
                <tr key={`${a.tx}-${a.kind}-${a.account}-${a.slot ?? ""}`}>
                  <td data-l="Event">
                    {a.kind}
                    {a.side ? ` ${a.side === 1 ? "YES" : "NO"}` : ""}
                    {a.slot !== undefined ? ` slot ${a.slot + 1}` : ""}
                  </td>
                  <td data-l="Account" className="mono">
                    {a.account ? shortAddress(a.account) : "—"}
                  </td>
                  <td data-l="Amount / price" className="num">
                    {a.priceE6 ? `${usdc(a.priceE6, 4)} USDC` : a.amount ? `${hype(a.amount, 6)} HYPE` : "—"}
                  </td>
                  <td data-l="Tx" className="num">
                    <a className="link" href={explorerTx(a.tx)} target="_blank" rel="noreferrer">
                      {a.tx.slice(0, 10)}…
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
