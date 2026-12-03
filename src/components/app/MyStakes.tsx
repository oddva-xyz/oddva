"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { houseLive } from "@/config/contracts";
import { houseRead } from "@/lib/chain";
import { hype, usdc } from "@/lib/oddva/fmt";
import { useMarkets } from "@/lib/oddva/hooks";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";

type Row = { id: number; strikeE6: string; yes: bigint; no: bigint; claimable: bigint; refund: boolean; claimed: boolean };

export function MyStakes() {
  const { address } = useWallet();
  const { open } = useWalletModal();
  const { data } = useMarkets();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const ids = (data?.markets ?? []).map((m) => `${m.id}:${m.yesPool}:${m.noPool}:${m.state}`).join(",");

  useEffect(() => {
    if (!address || !data) return;
    let dead = false;
    (async () => {
      try {
        const out: Row[] = [];
        for (const m of data.markets) {
          const id = BigInt(m.id);
          const [y, n, c, cl] = await Promise.all([
            houseRead<bigint>("yesStakeOf", [id, address]),
            houseRead<bigint>("noStakeOf", [id, address]),
            houseRead<readonly [bigint, boolean]>("claimableOf", [id, address]),
            houseRead<boolean>("claimed", [id, address]),
          ]);
          if ((y ?? 0n) > 0n || (n ?? 0n) > 0n) out.push({ id: m.id, strikeE6: m.strikeE6, yes: y ?? 0n, no: n ?? 0n, claimable: c?.[0] ?? 0n, refund: c?.[1] ?? false, claimed: Boolean(cl) });
        }
        if (!dead) {
          setRows(out);
          setErr(null);
        }
      } catch {
        if (!dead) setErr("The chain could not be read just now; it retries with the next refresh.");
      }
    })();
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, ids]);

  if (!houseLive()) return <p className="note warn" data-testid="mine-undeployed">OddvaPoolHouse is not deployed yet, so no address has stakes to show.</p>;
  if (!address)
    return (
      <div className="panel grid justify-items-start gap-4">
        <p className="body m-0">Connect a wallet to read your stakes. Connecting shares your address only.</p>
        <button type="button" className="btn primary" onClick={open} data-testid="mine-connect">
          Connect wallet
        </button>
      </div>
    );
  if (err) return <p className="note bad">{err}</p>;
  if (!rows) return <p className="note">Reading your stakes…</p>;
  if (rows.length === 0) return <p className="note" data-testid="mine-empty">This address has no stakes on the house.</p>;
  return (
    <table className="mtable stack" data-testid="mine">
      <thead>
        <tr>
          <th>Market</th>
          <th className="num">YES</th>
          <th className="num">NO</th>
          <th className="num">Claimable</th>
          <th className="num" />
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td data-l="Market">
              #{r.id} · HYPE ≥ {usdc(r.strikeE6, 2)}
            </td>
            <td data-l="YES" className="num">
              {hype(r.yes, 4)}
            </td>
            <td data-l="NO" className="num">
              {hype(r.no, 4)}
            </td>
            <td data-l="Claimable" className="num">
              {r.claimed ? "claimed" : `${hype(r.claimable, 6)}${r.refund ? " (refund)" : ""}`}
            </td>
            <td data-l="" className="num">
              <Link className="link" href={`/markets/${r.id}`}>
                Open →
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
