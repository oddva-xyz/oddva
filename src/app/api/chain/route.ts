import { NextResponse } from "next/server";
import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { priceView } from "@/lib/server/price";

export const dynamic = "force-dynamic";

/* Live chain facts for the header and footer (block, gas, pool price). Shares the single-flight /api/price read. */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "chain", 60, 1500))) return tooMany();
  try {
    const m = await priceView();
    return NextResponse.json(
      { chainId: m.chainId, block: m.block, blockTime: m.blockTime, gasPriceWei: m.gasPriceWei, priceE6: m.pool?.priceE6 ?? null, readAt: m.readAt },
      { headers: { "cache-control": "public, max-age=0, s-maxage=10, stale-while-revalidate=30" } },
    );
  } catch {
    return NextResponse.json({ error: "Chain data is not available yet." }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
