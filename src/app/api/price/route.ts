import { allowPublic, tooMany } from "@/lib/guard";
import { getStore } from "@/lib/server/store";
import { priceView } from "@/lib/server/price";
import { ok } from "@/lib/server/respond";

export const dynamic = "force-dynamic";

/* GET /api/price: the HYPE/USDC pool every market settles on (price, tick, liquidity, quote ladder, block). */
export async function GET(request: Request) {
  if (!(await allowPublic(getStore(), request, "price", 60, 1500))) return tooMany();
  return ok(await priceView(), 10);
}
