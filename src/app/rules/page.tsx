import type { Metadata } from "next";
import { PageHead } from "@/components/site/PageHead";
import { CHAIN, explorerAddress } from "@/config/brand";
import { CONTRACTS, houseLive } from "@/config/contracts";
import { POOL_ID, POOL_MANAGER } from "@/config/market";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  path: "/rules",
  title: "Rules, powers and limits",
  description: "How an Oddva market runs on Elysium: every role and its powers, fee, void rules, how funds move, how the price is read and what can go wrong.",
});

const ROLES = [
  {
    who: "Creator",
    can: "Create a market (strike, lock time, reading time, fee up to 5 %, optional cap). Claim the fee once the market resolves.",
    cannot: "Change, pause or cancel the market. Take a fee from a void market. Touch any stake. Decide the outcome.",
  },
  {
    who: "Staker",
    can: "Stake HYPE on YES or NO until the lock, on either side, several times. Claim a payout if your side wins, or a full refund if the market is void.",
    cannot: "Unstake or move a stake. Claim twice. Claim for someone else.",
  },
  {
    who: "Reader (any plain wallet)",
    can: "Record the pool price once per open 10-minute slot, then call settle(). A creator or a staker can be a reader too.",
    cannot: "Choose the price (it is read from the pool at that block). Record from a contract. Record twice in a slot, or outside the slots.",
  },
  {
    who: "Oddva (us)",
    can: "Nothing on chain. OddvaPoolHouse has no owner, no admin key, no platform fee, no pause and no upgrade.",
    cannot: "Resolve, void, cancel or change a market. Move or freeze anyone's HYPE.",
  },
];

export default function RulesPage() {
  return (
    <>
      <PageHead
        index="06 / Rules"
        title="Every power,"
        accent="written down."
        lead={<p>One contract, OddvaPoolHouse, on {CHAIN.name}. One kind of question: will HYPE be at or above a strike in the HYPE/USDC pool at a set time. This page lists what each role can do, how money moves and what can go wrong.</p>}
      />
      <div className="lane grid gap-8 pb-16">
        <section className="panel" data-reveal="">
          <p className="eyebrow m-0">Roles and powers</p>
          <table className="mtable stack mt-4" data-testid="roles">
            <thead>
              <tr>
                <th>Role</th>
                <th>Can</th>
                <th>Cannot</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((r) => (
                <tr key={r.who}>
                  <td data-l="Role" className="font-semibold text-white">
                    {r.who}
                  </td>
                  <td data-l="Can">{r.can}</td>
                  <td data-l="Cannot">{r.cannot}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="grid2">
          <section className="panel" data-reveal="">
            <p className="eyebrow m-0">How money moves</p>
            <ol className="numlist mt-4">
              <li>
                <b>01</b>
                <span>Stakes are native HYPE sent with stake(id, side). Minimum 0.0001 HYPE. If the market has a cap, both sides together cannot pass it.</span>
              </li>
              <li>
                <b>02</b>
                <span>Resolved: fee = pool × feeBps / 10,000 (rounded down) goes to the creator. Each winning stake gets stake × (pool − fee) / winning side (rounded down). Losing stakes get 0.</span>
              </li>
              <li>
                <b>03</b>
                <span>Void: every stake comes back in full and the fee is 0.</span>
              </li>
              <li>
                <b>04</b>
                <span>Nothing is pushed. Each person calls claim() (or claimFee()) when they want; there is no deadline and nothing expires.</span>
              </li>
              <li>
                <b>05</b>
                <span>Rounding leaves at most 1 wei per winning stake in the contract. It stays there; nobody can take it.</span>
              </li>
            </ol>
          </section>
          <section className="panel" data-reveal="">
            <p className="eyebrow m-0">When a market is void</p>
            <ol className="numlist mt-4">
              <li>
                <b>01</b>
                <span>One side is empty when staking closes. settle() can void it from the lock time on.</span>
              </li>
              <li>
                <b>02</b>
                <span>Any of the three reading slots closes with no reading. settle() voids it once that slot has passed.</span>
              </li>
            </ol>
            <p className="body mt-5 mb-0">
              There is no other way to void, cancel or reverse a market. A strike equal to the median reading resolves YES (&ldquo;at or above&rdquo;).
            </p>
          </section>
        </div>

        <section className="panel" data-reveal="">
          <p className="eyebrow m-0">What can go wrong</p>
          <ul className="body mt-4 mb-0 grid list-disc gap-2 pl-6">
            <li>You can lose your whole stake. Being right can still return less than you staked when your side is crowded and the fee is higher than the other side&apos;s share.</li>
            <li>
              The price comes from one Uniswap v4 pool. Someone with enough capital can push it during a reading slot. The median of three slots means they must hold it through at least
              two of them, but a thin pool can still be moved; check the cost on the price page against what a market holds, and use the cap.
            </li>
            <li>If nobody records a reading in a slot, the market voids. The keeper script in the repository can be run by anyone to record readings.</li>
            <li>Late stakes change everybody&apos;s payout until the lock. The preview shows the effect; it cannot know what others will add.</li>
            <li>Smart contracts can fail in ways tests miss. Stake only what you can afford to lose. Nothing here is advice to stake.</li>
          </ul>
        </section>

        <section className="panel" id="contract" data-reveal="">
          <p className="eyebrow m-0">Contract and source</p>
          <dl className="kv mt-4">
            <dt>OddvaPoolHouse</dt>
            <dd>
              {houseLive() ? (
                <a className="link" href={explorerAddress(CONTRACTS.house)} target="_blank" rel="noreferrer">
                  {CONTRACTS.house}
                </a>
              ) : (
                "written and tested, not deployed yet"
              )}
            </dd>
            <dt>Price source</dt>
            <dd>
              PoolManager {POOL_MANAGER}, pool {POOL_ID}
            </dd>
            <dt>Tests</dt>
            <dd>Unit, fuzz, invariant (contract balance = everything still owed) and fork tests against this pool on {CHAIN.name}.</dd>
            <dt>Check it yourself</dt>
            <dd>
              <a className="link" href="/api/proof">
                /api/proof
              </a>{" "}
              compares the bytecode on chain with this build.
            </dd>
          </dl>
        </section>
      </div>
    </>
  );
}
