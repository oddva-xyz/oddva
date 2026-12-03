import type { Metadata } from "next";
import { PageHead } from "@/components/site/PageHead";
import { CreateForm } from "@/components/app/CreateForm";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/create",
  title: "Create a market",
  description: "Create a YES/NO market on the Oddva house: a HYPE/USDC strike, lock time, reading time, a creator fee up to 5 % and an optional cap. All fixed at creation.",
});

export default function CreatePage() {
  return (
    <>
      <PageHead
        index="03 / Create"
        title="One question,"
        accent="fixed at creation."
        lead={
          <p>
            A market asks whether the HYPE/USDC pool price will be at or above your strike when it is read. You choose the strike, when staking closes, when reading starts, your fee (paid
            to you, up to 5 %, on resolved markets only) and an optional cap. None of it can be changed afterwards, by you or anyone.
          </p>
        }
      />
      <div className="lane pb-16">
        <CreateForm />
      </div>
    </>
  );
}
