import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketView } from "@/components/app/MarketView";
import { pageMeta } from "@/lib/seo";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  return pageMeta({ path: `/markets/${id}`, title: `Market #${id}`, description: `Pools, payout preview, readings and history of market #${id} on the Oddva house on Elysium.` });
}

export default async function MarketPage({ params }: P) {
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  return (
    <div className="lane pb-16 pt-10">
      <p className="index m-0">
        <Link href="/markets" className="link">
          Markets
        </Link>{" "}
        / #{id}
      </p>
      <div className="mt-6">
        <MarketView id={Number(id)} />
      </div>
    </div>
  );
}
