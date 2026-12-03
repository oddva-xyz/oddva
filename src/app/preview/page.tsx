import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/site/PageHead";
import { PreviewDesk } from "@/components/app/PreviewDesk";
import { pageMeta } from "@/lib/seo";
import { houseLive } from "@/config/contracts";
import { previewPoolsSource } from "@/lib/oddva/copy";

export const metadata: Metadata = pageMeta({
  path: "/preview",
  title: "Payout preview",
  description: "What a YES/NO stake returns if you are right, wrong or the market is void, after the creator fee and after late stakes on either side. Free, no wallet, checked against the contract.",
});

export default function PreviewPage() {
  return (
    <>
      <PageHead
        index="02 / Payout preview"
        title="Right, wrong or void:"
        accent="see all three first."
        lead={
          <>
            <p>
              {previewPoolsSource(houseLive())}, the creator&apos;s fee and your stake. The three outcomes, the effect of late stakes and the break-even point are worked out
              with the same integer arithmetic the contract uses. One market at a time is free and needs no wallet.
            </p>
            <p>
              The defaults are the classic case: 980 HYPE already on YES, 10 on NO, a 2 % fee, and your 10 HYPE on YES. Being right returns 9.8989 HYPE. See the{" "}
              <Link className="link" href="/">
                worked example
              </Link>
              .
            </p>
          </>
        }
      />
      <div className="lane pb-16">
        <PreviewDesk />
      </div>
    </>
  );
}
