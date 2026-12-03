import type { Metadata } from "next";
import { PageHead } from "@/components/site/PageHead";
import { MyStakes } from "@/components/app/MyStakes";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ path: "/mine", title: "My stakes", description: "Your stakes in every Oddva market and what each can claim right now, read from the contract for the connected address." });

export default function MinePage() {
  return (
    <>
      <PageHead index="05 / My stakes" title="Your stakes," accent="straight from the contract." lead={<p>Connect a wallet and every market is read for your address: YES and NO stakes, whether you can claim, and how much.</p>} />
      <div className="lane pb-16">
        <MyStakes />
      </div>
    </>
  );
}
