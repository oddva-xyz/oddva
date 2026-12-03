// Proves that a deployed address runs exactly this repository's OddvaPoolHouse with the expected settings.
//   (cd contracts && ./setup.sh && forge build --force) && npm run contracts:artifacts -- --check
//   npm run verify-deployment -- --house 0x.. --house-tx 0x..
// Prints OK/FAIL per check and exits non-zero on any FAIL. See scripts/verify-lib.mjs.
// RPC: VERIFY_RPC_URL from your shell, else the public Elysium endpoint.
// A local anvil test chain with another pool: pass --pool-manager / --pool-id to override.
import { readFileSync } from "node:fs";
import { EXPECTED, verifyDeployment } from "./verify-lib.mjs";

const RPC = process.env.VERIFY_RPC_URL || "https://rpc.elysium.kinetiq.xyz";
const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

async function rpc(method, params) {
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (!body || typeof body !== "object" || !("result" in body || "error" in body)) throw new Error("malformed JSON-RPC answer");
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
}

if (!opt("--house")) {
  console.log("usage: npm run verify-deployment -- --house <address> --house-tx <tx> [--pool-manager 0x.. --pool-id 0x..]");
  process.exit(2);
}
let ART;
try {
  ART = JSON.parse(readFileSync(new URL("../src/lib/contracts/artifacts.json", import.meta.url), "utf8")).contracts;
} catch {
  console.log("FAIL src/lib/contracts/artifacts.json is missing. Run: cd contracts && ./setup.sh && forge build --force && cd .. && npm run contracts:artifacts");
  process.exit(1);
}
const expected = {
  ...EXPECTED,
  ...(opt("--pool-manager") ? { poolManager: opt("--pool-manager").toLowerCase() } : {}),
  ...(opt("--pool-id") ? { poolId: opt("--pool-id").toLowerCase() } : {}),
};
const result = await verifyDeployment({ house: opt("--house"), houseTx: opt("--house-tx"), rpc, ART, expected });
for (const l of result.lines) console.log(l);
console.log(result.ok ? "MATCH: this address runs OddvaPoolHouse from this build." : "MISMATCH: do not trust this deployment.");
process.exit(result.ok ? 0 : 1);
