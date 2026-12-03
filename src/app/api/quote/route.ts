import { decodeFunctionResult, encodeFunctionData, type Hex } from "viem";
import runtime from "@/lib/contracts/house-runtime.json";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { HOUSE_ABI } from "@/lib/abi";
import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { rpc } from "@/lib/feeds/rpc";
import { preview } from "@/lib/oddva/math";
import { bad, fail, ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";

/*
 * GET /api/quote?yes=&no=&fee=&side=&amount=&addYes=&addNo=  (amounts in wei, fee in bps, side 1 YES / 2 NO)
 * Runs OddvaPoolHouse.quote() — the contract's own payout code — by eth_call on Elysium and returns it next to the site's
 * bigint math, so anyone can see they agree. Once the house is deployed the call goes to it; before that, the same call runs
 * against this build's runtime code placed at a scratch address with an eth_call code override (nothing is deployed or sent).
 */
const SCRATCH = "0x0000000000000000000000000000000000000dda";
const WEI = /^\d{1,30}$/;

export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "quote", 40, 1200))) return tooMany();
  const q = new URL(request.url).searchParams;
  const get = (k: string, d = "0") => q.get(k) ?? d;
  const fields = { yes: get("yes"), no: get("no"), amount: get("amount"), addYes: get("addYes"), addNo: get("addNo") };
  for (const [k, v] of Object.entries(fields)) if (!WEI.test(v)) return bad(`${k} must be a whole number of wei.`);
  const fee = Number(get("fee"));
  const side = Number(get("side", "1"));
  if (!Number.isInteger(fee) || fee < 0 || fee > 500) return bad("fee must be 0–500 bps.");
  if (side !== 1 && side !== 2) return bad("side must be 1 (YES) or 2 (NO).");
  const args = [BigInt(fields.yes), BigInt(fields.no), fee, side, BigInt(fields.amount), BigInt(fields.addYes), BigInt(fields.addNo)] as const;
  const site = preview(args[0], args[1], fee, side as 1 | 2, args[4], args[5], args[6]);
  const data = encodeFunctionData({ abi: HOUSE_ABI, functionName: "quote", args } as never);
  const live = houseLive();
  try {
    const raw = live
      ? await rpc<Hex>("eth_call", [{ to: CONTRACTS.house, data }, "latest"])
      : await rpc<Hex>("eth_call", [{ to: SCRATCH, data }, "latest", { [SCRATCH]: { code: runtime.runtime } }]);
    const [ifRight, ifWrong, ifVoid, voids] = decodeFunctionResult({ abi: HOUSE_ABI, functionName: "quote", data: raw } as never) as readonly [bigint, bigint, bigint, boolean];
    const contract = { ifRight, ifWrong, ifVoid, voidsIfLockedNow: voids };
    const agree = contract.ifRight === site.ifRight && contract.ifWrong === site.ifWrong && contract.ifVoid === site.ifVoid && contract.voidsIfLockedNow === site.voidsIfLockedNow;
    return ok({ source: live ? `OddvaPoolHouse.quote() at ${CONTRACTS.house}` : "OddvaPoolHouse.quote() from this build's runtime code, run by eth_call with a code override (house not deployed yet)", contract, site, agree, readAt: Date.now() }, 30);
  } catch (e) {
    return fail(e);
  }
}
