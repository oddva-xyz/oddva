// Checks behind `npm run verify-deployment` (pure: the caller passes the RPC function, so the rules are unit tested).
//
// How it decides that an address runs this repository's OddvaPoolHouse with the expected settings:
//   - The runtime code must equal this build's runtime once the three immutables (poolManager, poolId, poolStateSlot) are
//     filled with the expected values: every other byte must match.
//   - The creation transaction's input must be exactly this build's creation code followed by the ABI-encoded constructor
//     arguments (poolManager, poolId).
//   - The views poolManager(), poolId(), MAX_FEE_BPS() and marketCount() must answer: the contract behaves, not only looks right.
import { encodeAbiParameters, keccak256, toFunctionSelector } from "viem";

export const NAME = "OddvaPoolHouse";
export const CHAIN_ID = 99901;
/** Expected constructor arguments on Elysium (src/config/market.ts). */
export const EXPECTED = {
  poolManager: "0xe2e105d3f7209a9da11f83ccf3e7398a753823f1",
  poolId: "0xb3032695ffb0a66e6342876dd2386835471466cb2bb70f341947d98a69e265cc",
};
const SEL = {
  pm: toFunctionSelector("poolManager()"),
  id: toFunctionSelector("poolId()"),
  fee: toFunctionSelector("MAX_FEE_BPS()"),
  count: toFunctionSelector("marketCount()"),
};

const isAddr = (a) => typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a);
const isTx = (h) => typeof h === "string" && /^0x[0-9a-fA-F]{64}$/.test(h);
const isHex = (h) => typeof h === "string" && /^0x[0-9a-fA-F]*$/.test(h);
const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
const word = (v) => BigInt(v).toString(16).padStart(64, "0");

/** ABI encoding of the constructor arguments (two static words). */
export const encodeArgs = (e = EXPECTED) => word(e.poolManager) + word(e.poolId);

/** keccak256(abi.encode(poolId, 6)): where PoolManager keeps the pool's slot0. */
export const stateSlotOf = (poolId) => keccak256(encodeAbiParameters([{ type: "bytes32" }, { type: "uint256" }], [poolId, 6n]));

/** This build's runtime with each immutable range filled with the expected value. */
export function expectedRuntime(ART, e = EXPECTED) {
  const c = ART[NAME];
  let hex = c.runtime.toLowerCase().slice(2);
  const values = { poolManager: word(e.poolManager), poolId: word(e.poolId), poolStateSlot: word(stateSlotOf(e.poolId)) };
  for (const im of c.immutables) {
    const v = values[im.name];
    if (!v) throw new Error(`unknown immutable ${im.name}`);
    hex = hex.slice(0, im.start * 2) + v.slice(64 - im.length * 2) + hex.slice((im.start + im.length) * 2);
  }
  return `0x${hex}`;
}

/** input: { house, houseTx, rpc, ART, expected? }. Returns { ok, lines }. */
export async function verifyDeployment({ house, houseTx, rpc, ART, expected = EXPECTED }) {
  const lines = [];
  let failed = false;
  const ok = (m) => lines.push(`OK   ${m}`);
  const fail = (m) => {
    failed = true;
    lines.push(`FAIL ${m}`);
  };
  const done = () => ({ ok: !failed, lines });

  try {
    const id = await rpc("eth_chainId", []);
    if (Number(BigInt(id)) !== CHAIN_ID) {
      fail(`chain id ${id}, expected ${CHAIN_ID}`);
      return done();
    }
    ok(`chain id ${CHAIN_ID} (Elysium)`);
  } catch (e) {
    fail(`chain id unreadable: ${e.message}`);
    return done();
  }
  if (!isAddr(house)) {
    fail("give --house <address>");
    return done();
  }
  try {
    const c = await rpc("eth_getCode", [house, "latest"]);
    if (!isHex(c) || c.length <= 2) throw new Error(`no code at ${house}`);
    if (String(c).toLowerCase() === expectedRuntime(ART, expected)) ok(`${NAME} at ${house}: runtime matches this build byte for byte (immutables = PoolManager, pool id, pool state slot)`);
    else fail(`${NAME} at ${house}: runtime differs from this build with the expected settings`);
  } catch (e) {
    fail(`${NAME}: ${e.message}`);
  }
  try {
    const [p, i, f, n] = await Promise.all([SEL.pm, SEL.id, SEL.fee, SEL.count].map((data) => rpc("eth_call", [{ to: house, data }, "latest"])));
    const addrOf = (w) => `0x${String(w).slice(-40)}`;
    if (isHex(n) && n.length === 66 && same(addrOf(p), expected.poolManager) && same(i, expected.poolId) && BigInt(f) === 500n) ok(`poolManager/poolId answer the expected values, MAX_FEE_BPS() = 500, marketCount() = ${BigInt(n)}`);
    else fail("poolManager() / poolId() / MAX_FEE_BPS() / marketCount() did not answer as expected");
  } catch (e) {
    fail(`views unreadable: ${e.message}`);
  }
  if (!isTx(houseTx)) {
    fail(`${NAME}: no valid creation tx given; runtime alone is not a full match`);
    return done();
  }
  try {
    const [t, rc] = await Promise.all([rpc("eth_getTransactionByHash", [houseTx]), rpc("eth_getTransactionReceipt", [houseTx])]);
    const want = ART[NAME].creation.toLowerCase() + encodeArgs(expected);
    if (!t || !rc) fail(`${NAME}: creation tx ${houseTx} not found`);
    else if (rc.status !== "0x1") fail(`${NAME}: creation tx failed`);
    else if (!same(rc.contractAddress, house)) fail(`${NAME}: tx created ${rc.contractAddress}, not ${house}`);
    else if (t.to) fail(`${NAME}: tx has a recipient, not a deployment`);
    else if (String(t.input).toLowerCase() === want) ok(`${NAME}: creation input is exactly this build's creation code + the expected constructor arguments`);
    else fail(`${NAME}: creation input differs from this build + expected arguments`);
  } catch (e) {
    fail(`${NAME}: creation tx unreadable: ${e.message}`);
  }
  return done();
}
