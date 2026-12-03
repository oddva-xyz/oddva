"use client";

import { useState } from "react";
import { houseLive } from "@/config/contracts";
import { hype, usdc } from "@/lib/oddva/fmt";
import { useMarkets } from "@/lib/oddva/hooks";
import { PayoutPreview } from "@/components/app/PayoutPreview";

/** The free one-market calculator, optionally fed by a live market's pools and fee. */
export function PreviewDesk() {
  const { data } = useMarkets();
  const open = (data?.markets ?? []).filter((m) => m.state === 0);
  const [pick, setPick] = useState<string>("");
  const m = open.find((x) => String(x.id) === pick) ?? null;
  return (
    <div className="grid gap-6">
      <div className="panel grid gap-3">
        <label className="field max-w-[520px]">
          <span>Pools from</span>
          <select className="input" value={pick} onChange={(e) => setPick(e.target.value)} data-testid="preview-source">
            <option value="">Your own numbers</option>
            {open.map((x) => (
              <option key={x.id} value={String(x.id)}>
                Market #{x.id}: HYPE ≥ {usdc(x.strikeE6, 2)} · YES {hype(x.yesPool, 2)} / NO {hype(x.noPool, 2)} · fee {x.feeBps / 100}%
              </option>
            ))}
          </select>
        </label>
        <p className="hint m-0">
          {houseLive()
            ? open.length
              ? "Picking a market loads its live pools and fee (refreshed every 15–20 s)."
              : "No market is taking stakes right now; enter your own numbers."
            : "The house is not deployed yet, so there are no live markets to load. Your own numbers work, and the contract check runs the compiled contract by eth_call."}
        </p>
      </div>
      <div className="panel" data-reveal="">
        <PayoutPreview key={m ? `m${m.id}` : "own"} yes={m ? hype(m.yesPool, 18) : "980"} no={m ? hype(m.noPool, 18) : "10"} feeBps={m ? m.feeBps : 200} fixedPools={Boolean(m)} fixedFee={Boolean(m)} amount="10" />
      </div>
    </div>
  );
}
