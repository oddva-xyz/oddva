import "server-only";
import { decodeEventLog, decodeFunctionResult, encodeFunctionData, type Hex } from "viem";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { HOUSE_ABI } from "@/lib/abi";
import { rpc } from "@/lib/feeds/rpc";
import { blocksMissing, scanBack } from "@/lib/logscan";
import { logReader, multicall, type RawLog } from "@/lib/server/chainread";

/*
 * Every market of OddvaPoolHouse: its current state straight from getMarket()/getReadings() (one Multicall3 read), and its
 * history (creation, each stake, readings, settlement, claims) rebuilt from the house's own events since the deploy block.
 * Elysium's RPC answers eth_getLogs over any span up to 10,000 logs; larger answers are split by scanBack, and any range it
 * could not read is reported as a gap, never skipped silently.
 */

export type Activity = { kind: string; account: string; side?: number; amount?: string; slot?: number; priceE6?: string; tx: string; block: number };
export type PublicMarket = {
  id: number;
  creator: string;
  feeBps: number;
  state: number;
  outcome: number;
  voidReason: number;
  feeClaimed: boolean;
  lockTime: number;
  resolveTime: number;
  strikeE6: string;
  cap: string;
  yesPool: string;
  noPool: string;
  feeAmount: string;
  paidOut: string;
  settlePriceE6: string;
  readings: { priceE6: string; at: number; reader: string }[];
  stakers: number;
  activity: Activity[];
  createdTx: string | null;
};
export type HouseView = {
  deployed: boolean;
  address: string | null;
  markets: PublicMarket[];
  counts: Record<string, number>;
  held: { balance: string; owed: string } | null;
  scanned: { from: number; to: number; gaps: [number, number][]; missing: number } | null;
  readAt: number;
};

const big = (v: unknown) => BigInt(v as bigint).toString();
const enc = (fn: string, args: unknown[] = []) => encodeFunctionData({ abi: HOUSE_ABI, functionName: fn, args } as never);
const dec = <T>(fn: string, raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return decodeFunctionResult({ abi: HOUSE_ABI, functionName: fn, data: raw as Hex } as never) as T;
  } catch {
    return null;
  }
};

type RawMarket = { creator: string; feeBps: number; state: number; outcome: number; voidReason: number; feeClaimed: boolean; lockTime: bigint; resolveTime: bigint; strikeE6: bigint; cap: bigint; yesPool: bigint; noPool: bigint; feeAmount: bigint; paidOut: bigint; settlePriceE6: bigint };
type RawReading = { priceE6: bigint; at: bigint; reader: string };

async function readHouse(): Promise<HouseView> {
  const readAt = Date.now();
  if (!houseLive()) return { deployed: false, address: null, markets: [], counts: {}, held: null, scanned: null, readAt };
  const house = CONTRACTS.house;
  const [countRaw, heldRaw] = await multicall([
    { to: house, data: enc("marketCount") },
    { to: house, data: enc("heldVsOwed") },
  ]);
  const count = Number(dec<bigint>("marketCount", countRaw) ?? 0n);
  const held = dec<readonly [bigint, bigint]>("heldVsOwed", heldRaw);
  const ids = Array.from({ length: Math.min(count, 400) }, (_, i) => count - i); // newest 400
  const calls = ids.flatMap((id) => [
    { to: house, data: enc("getMarket", [BigInt(id)]) },
    { to: house, data: enc("getReadings", [BigInt(id)]) },
  ]);
  const raw = calls.length ? await multicall(calls) : [];
  const markets = new Map<number, PublicMarket>();
  ids.forEach((id, i) => {
    const m = dec<RawMarket>("getMarket", raw[2 * i]);
    const r = dec<readonly RawReading[]>("getReadings", raw[2 * i + 1]);
    if (!m) return;
    markets.set(id, {
      id,
      creator: m.creator,
      feeBps: Number(m.feeBps),
      state: Number(m.state),
      outcome: Number(m.outcome),
      voidReason: Number(m.voidReason),
      feeClaimed: m.feeClaimed,
      lockTime: Number(m.lockTime),
      resolveTime: Number(m.resolveTime),
      strikeE6: big(m.strikeE6),
      cap: big(m.cap),
      yesPool: big(m.yesPool),
      noPool: big(m.noPool),
      feeAmount: big(m.feeAmount),
      paidOut: big(m.paidOut),
      settlePriceE6: big(m.settlePriceE6),
      readings: (r ?? []).map((x) => ({ priceE6: big(x.priceE6), at: Number(x.at), reader: x.reader })),
      stakers: 0,
      activity: [],
      createdTx: null,
    });
  });

  const head = Number(BigInt(await rpc<string>("eth_blockNumber", [])));
  const scan = await scanBack<RawLog>(logReader({ address: house, topics: [] }), CONTRACTS.block, head, { span: 5_000_000, maxCalls: 40 });
  const logs = [...scan.logs].sort((a, b) => Number(BigInt(a.blockNumber) - BigInt(b.blockNumber)) || Number(BigInt(a.logIndex) - BigInt(b.logIndex)));
  const counts: Record<string, number> = { MarketCreated: 0, Staked: 0, PriceRead: 0, Resolved: 0, Voided: 0, Claimed: 0, FeeClaimed: 0 };
  const stakers = new Map<number, Set<string>>();
  for (const l of logs) {
    let ev: { eventName: string; args: Record<string, unknown> };
    try {
      ev = decodeEventLog({ abi: HOUSE_ABI, data: l.data as Hex, topics: l.topics as [Hex, ...Hex[]] }) as never;
    } catch {
      continue;
    }
    counts[ev.eventName] = (counts[ev.eventName] ?? 0) + 1;
    const a = ev.args;
    const id = Number(BigInt(a.id as bigint));
    const m = markets.get(id);
    if (!m) continue;
    const base = { tx: l.transactionHash, block: Number(BigInt(l.blockNumber)) };
    if (ev.eventName === "MarketCreated") {
      m.createdTx = l.transactionHash;
      m.activity.push({ kind: "created", account: String(a.creator), ...base });
    } else if (ev.eventName === "Staked") {
      const s = stakers.get(id) ?? new Set<string>();
      s.add(String(a.staker).toLowerCase());
      stakers.set(id, s);
      m.activity.push({ kind: "staked", account: String(a.staker), side: Number(a.side), amount: big(a.amount), ...base });
    } else if (ev.eventName === "PriceRead") {
      m.activity.push({ kind: "reading", account: String(a.reader), slot: Number(a.slot), priceE6: big(a.priceE6), ...base });
    } else if (ev.eventName === "Resolved") {
      m.activity.push({ kind: "resolved", account: "", side: Number(a.outcome), priceE6: big(a.medianE6), amount: big(a.fee), ...base });
    } else if (ev.eventName === "Voided") {
      m.activity.push({ kind: "voided", account: "", ...base });
    } else if (ev.eventName === "Claimed") {
      m.activity.push({ kind: a.refund ? "refund" : "payout", account: String(a.account), amount: big(a.amount), ...base });
    } else if (ev.eventName === "FeeClaimed") {
      m.activity.push({ kind: "fee", account: String(a.creator), amount: big(a.amount), ...base });
    }
  }
  for (const [id, s] of stakers) {
    const m = markets.get(id);
    if (m) m.stakers = s.size;
  }
  return {
    deployed: true,
    address: house,
    markets: [...markets.values()].sort((a, b) => b.id - a.id),
    counts,
    held: held ? { balance: held[0].toString(), owed: held[1].toString() } : null,
    scanned: { from: scan.fromBlock, to: scan.toBlock, gaps: scan.gaps, missing: blocksMissing(scan.gaps) },
    readAt,
  };
}

let cache: { at: number; value: HouseView } | null = null;
let flying: Promise<HouseView> | null = null;

export async function houseView(): Promise<HouseView> {
  if (cache && Date.now() - cache.at < 10_000) return cache.value;
  flying ??= readHouse()
    .then((value) => {
      cache = { at: Date.now(), value };
      return value;
    })
    .catch((e) => {
      console.error(`houseView: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
      if (cache && Date.now() - cache.at < 300_000) return cache.value;
      throw e;
    })
    .finally(() => {
      flying = null;
    });
  return flying;
}
