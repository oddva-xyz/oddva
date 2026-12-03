import type { Metadata } from "next";
import { PageHead } from "@/components/site/PageHead";
import { MarketList } from "@/components/app/MarketList";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/markets",
  title: "Markets",
  description: "Every YES/NO market on the Oddva house on Elysium: pools, phase, strike, lock and reading times, read from the contract and its events.",
});

export default function MarketsPage() {
  return (
    <>
      <PageHead
        index="01 / Markets"
        title="Every market,"
        accent="read from the chain."
        lead={<p>Each row is a market on OddvaPoolHouse: its pools, phase and times come from the contract, its history from the contract&apos;s events. Nothing here is cached from elsewhere.</p>}
      />
      <div className="lane pb-16">
        <MarketList />
      </div>
    </>
  );
}
