import type { Metadata } from "next";
import { PageHead } from "@/components/site/PageHead";
import { PriceDesk } from "@/components/app/PriceDesk";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/price",
  title: "Price source",
  description: "The Elysium HYPE/USDC Uniswap v4 pool that settles Oddva markets: live price, liquidity, quotes for 1 to 1,000 HYPE and what pushing the price would cost.",
});

export default function PricePage() {
  return (
    <>
      <PageHead
        index="04 / Price source"
        title="The pool that answers,"
        accent="and what it costs to lean on."
        lead={
          <>
            <p>
              Elysium has no oracle feed and no HyperCore price precompile: an eth_call to 0x…0807 or 0x…0808 returns empty on Elysium, while the same call returns a price on HyperEVM, and the four known Pyth contract addresses have no code there (checked 9 Dec 2026). The only HYPE price written on Elysium itself is the public
              Uniswap v4 HYPE/USDC pool, so OddvaPoolHouse reads its slot0 directly from the PoolManager&apos;s storage.
            </p>
            <p>
              A pool price can be pushed by whoever swaps enough into it. That is why a market takes <b>three</b> readings in three separate 10-minute slots and settles on the{" "}
              <b>median</b>, why only plain wallets may record them, and why this page shows how much pushing the price would cost next to what a market holds.
            </p>
          </>
        }
      />
      <div className="lane pb-16">
        <PriceDesk />
      </div>
    </>
  );
}
