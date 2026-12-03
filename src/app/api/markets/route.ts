import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { houseView } from "@/lib/server/house";
import { bad, fail, ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/*
 * GET /api/markets            every market of OddvaPoolHouse (newest first): state from getMarket()/getReadings(), history
 *                             from the house's events, the scan range and any unread gap.
 * GET /api/markets?id=<n>     one market.
 * Before the house is deployed: { deployed: false, markets: [] }.
 */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "markets", 40, 1200))) return tooMany();
  const idParam = new URL(request.url).searchParams.get("id");
  if (idParam !== null && !/^[1-9]\d{0,6}$/.test(idParam)) return bad("id must be a market number.");
  try {
    const v = await houseView();
    if (idParam !== null) {
      const m = v.markets.find((x) => x.id === Number(idParam)) ?? null;
      return ok({ deployed: v.deployed, address: v.address, market: m, scanned: v.scanned, readAt: v.readAt });
    }
    return ok(v);
  } catch (e) {
    return fail(e);
  }
}
