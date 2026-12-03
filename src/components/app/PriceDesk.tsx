"use client";

import { CHAIN, explorerAddress } from "@/config/brand";
import { POOL_ID, POOL_MANAGER, USDC } from "@/config/market";
import { hype, usdc } from "@/lib/oddva/fmt";
import { moveCost, sqrtFromPriceE6 } from "@/lib/oddva/math";
import { usePrice } from "@/lib/oddva/hooks";

const MOVES = [1, 5, 10, 25];
/** Average price of a quote against the pool price, signed, one decimal. */
const away = (usdcE6: bigint, hypeSize: bigint, priceE6: bigint) => {
  if (priceE6 === 0n || hypeSize === 0n) return "—";
  const bp = Number(((usdcE6 - priceE6 * hypeSize) * 10_000n) / (priceE6 * hypeSize));
  return `${bp >= 0 ? "+" : ""}${(bp / 100).toFixed(1)} %`;
};

export function PriceDesk() {
  const { data: p, error } = usePrice();
  if (!p?.pool) return <p className="note">{error ?? p?.error ?? "Reading the pool…"}</p>;
  const price = BigInt(p.pool.priceE6);
  const liq = BigInt(p.pool.liquidity);
  const sq = BigInt(p.pool.sqrtPriceX96);
  return (
    <div className="grid gap-8">
      <div className="band rounded-[16px] border px-6">
        <div className="stats" data-testid="price-stats">
          <div>
            <span className="n mint">{usdc(price, 4)}</span>
            <span className="c">USDC per HYPE (slot0)</span>
          </div>
          <div>
            <span className="n">{p.pool.tick}</span>
            <span className="c">Tick</span>
          </div>
          <div>
            <span className="n">{(p.pool.lpFee / 10_000).toFixed(2)} %</span>
            <span className="c">Pool swap fee</span>
          </div>
          <div>
            <span className="n">{p.block?.toLocaleString("en-US") ?? "—"}</span>
            <span className="c">Block read</span>
          </div>
        </div>
      </div>

      <div className="grid2">
        <section className="panel" data-reveal="">
          <p className="eyebrow m-0">Real quotes at this block</p>
          <p className="hint mt-2">From the V4 quoter by eth_call. Bigger sizes get worse prices: that is the pool&apos;s depth. The % is the average price against the pool price.</p>
          <table className="mtable mt-3" data-testid="ladder">
            <thead>
              <tr>
                <th>Size</th>
                <th className="num">Buy costs</th>
                <th className="num">Sell returns</th>
              </tr>
            </thead>
            <tbody>
              {p.ladder.map((r) => (
                <tr key={r.size}>
                  <td className="mono">{r.size} HYPE</td>
                  <td className="num">{r.buyCost ? `${usdc(r.buyCost, 2)} USDC (${away(BigInt(r.buyCost), BigInt(r.size), price)})` : "no route"}</td>
                  <td className="num">{r.sellProceeds ? `${usdc(r.sellProceeds, 2)} USDC (${away(BigInt(r.sellProceeds), BigInt(r.size), price)})` : "no route"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel" data-reveal="">
          <p className="eyebrow m-0">Cost to move the price</p>
          <p className="hint mt-2">
            If the liquidity active at the current price ({liq.toLocaleString("en-US")}) stayed the same all the way, before the swap fee. On this pool liquidity is thinner further from the price, so the
            real cost can be much lower: compare the 1,000 HYPE quote on the left.
          </p>
          <table className="mtable mt-3" data-testid="move-table">
            <thead>
              <tr>
                <th>Move</th>
                <th className="num">Up: USDC in</th>
                <th className="num">Down: HYPE in</th>
              </tr>
            </thead>
            <tbody>
              {MOVES.map((pctMove) => {
                const up = moveCost(liq, sq, sqrtFromPriceE6((price * BigInt(100 + pctMove)) / 100n));
                const down = moveCost(liq, sq, sqrtFromPriceE6((price * BigInt(100 - pctMove)) / 100n));
                return (
                  <tr key={pctMove}>
                    <td className="mono">±{pctMove} %</td>
                    <td className="num">{usdc(up.amount, 0)} USDC</td>
                    <td className="num">{hype(down.amount, 2)} HYPE</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      <section className="panel" data-reveal="">
        <p className="eyebrow m-0">How a reading is taken</p>
        <ol className="numlist mt-4">
          <li>
            <b>01</b>
            <span>recordPrice(id) reads the pool&apos;s slot0 with PoolManager.extsload at the slot keccak256(poolId, 6) and converts sqrtPriceX96 to USDC per HYPE (6 decimals).</span>
          </li>
          <li>
            <b>02</b>
            <span>Slot k is open from reading time + 600·k seconds for 600 seconds. The first reading in a slot counts; the next one is refused.</span>
          </li>
          <li>
            <b>03</b>
            <span>Only plain wallets may record (msg.sender must be tx.origin with no code), so one contract cannot push the pool, read and push it back in one transaction.</span>
          </li>
          <li>
            <b>04</b>
            <span>settle() takes the median of the three. A slot that closes with no reading voids the market: everyone is refunded, no fee.</span>
          </li>
        </ol>
        <dl className="kv mt-6">
          <dt>PoolManager</dt>
          <dd>
            <a className="link" href={explorerAddress(POOL_MANAGER)} target="_blank" rel="noreferrer">
              {POOL_MANAGER}
            </a>
          </dd>
          <dt>Pool id</dt>
          <dd>{POOL_ID}</dd>
          <dt>Pair</dt>
          <dd>
            native HYPE / USDC{" "}
            <a className="link" href={explorerAddress(USDC.address)} target="_blank" rel="noreferrer">
              {USDC.address}
            </a>
          </dd>
          <dt>Chain</dt>
          <dd>
            {CHAIN.name} {CHAIN.id}
          </dd>
        </dl>
      </section>
    </div>
  );
}
