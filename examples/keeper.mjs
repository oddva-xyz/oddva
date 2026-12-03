#!/usr/bin/env node
// Oddva keeper: records the price readings and settles markets on OddvaPoolHouse, from your own machine and your own key.
//
//   RPC_URL=https://rpc.elysium.kinetiq.xyz HOUSE=0x… KEEPER_KEY=0x… node examples/keeper.mjs           dry run: prints each call
//   RPC_URL=… HOUSE=0x… KEEPER_KEY=0x… node examples/keeper.mjs --yes                                    sends them
//   add --watch to repeat every 60 s (Ctrl-C to stop)
//
// Anyone may run it: recordPrice and settle are open to every plain wallet (contracts are refused by the house), they pay
// nothing out to the caller and cannot pick the price. The key never leaves this process. Gas is paid in HYPE.
import { createPublicClient, createWalletClient, defineChain, encodeFunctionData, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync } from "node:fs";

const { RPC_URL = "https://rpc.elysium.kinetiq.xyz", HOUSE, KEEPER_KEY } = process.env;
const SEND = process.argv.includes("--yes");
const WATCH = process.argv.includes("--watch");
if (!/^0x[0-9a-fA-F]{40}$/.test(HOUSE ?? "")) {
  console.error("HOUSE must be the OddvaPoolHouse address (0x + 40 hex).");
  process.exit(2);
}
if (!/^0x[0-9a-fA-F]{64}$/.test(KEEPER_KEY ?? "")) {
  console.error("KEEPER_KEY must be a private key (0x + 64 hex). It is read from the environment only and never printed.");
  process.exit(2);
}

const abi = JSON.parse(readFileSync(new URL("../src/lib/contracts/house-abi.json", import.meta.url), "utf8"));
const elysium = defineChain({ id: 99901, name: "Elysium", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } });
const account = privateKeyToAccount(KEEPER_KEY);
const pub = createPublicClient({ chain: elysium, transport: http(RPC_URL) });
const wallet = createWalletClient({ chain: elysium, account, transport: http(RPC_URL) });
const READ_SLOT = 600n;
const PHASE = ["staking", "locked", "reading", "settle", "resolved", "void"];

async function once() {
  const chainId = await pub.getChainId();
  if (chainId !== 99901) throw new Error(`RPC is on chain ${chainId}, not Elysium 99901`);
  const block = await pub.getBlock();
  const count = await pub.readContract({ address: HOUSE, abi, functionName: "marketCount" });
  console.log(`block ${block.number} time ${block.timestamp} · ${count} markets · keeper ${account.address} · ${SEND ? "SENDING" : "dry run"}`);
  let acted = 0;
  for (let id = 1n; id <= count; id++) {
    const phase = Number(await pub.readContract({ address: HOUSE, abi, functionName: "phase", args: [id] }));
    let fn = null;
    if (phase === 2) {
      const m = await pub.readContract({ address: HOUSE, abi, functionName: "getMarket", args: [id] });
      const reads = await pub.readContract({ address: HOUSE, abi, functionName: "getReadings", args: [id] });
      const slot = (block.timestamp - m.resolveTime) / READ_SLOT;
      if (slot >= 0n && slot < 3n && reads[Number(slot)].at === 0n) fn = "recordPrice";
    } else if (phase === 3) fn = "settle";
    if (!fn) {
      console.log(`  #${id} ${PHASE[phase]}: nothing to do`);
      continue;
    }
    const data = encodeFunctionData({ abi, functionName: fn, args: [id] });
    try {
      await pub.call({ account: account.address, to: HOUSE, data });
    } catch (e) {
      console.log(`  #${id} ${fn}: would be refused (${e.shortMessage ?? e.message})`);
      continue;
    }
    console.log(`  #${id} ${PHASE[phase]} -> ${fn}(${id})  to ${HOUSE}  data ${data}`);
    if (!SEND) continue;
    const hash = await wallet.sendTransaction({ to: HOUSE, data });
    const r = await pub.waitForTransactionReceipt({ hash });
    console.log(`     sent ${hash} · ${r.status} · gas ${r.gasUsed}`);
    if (r.status !== "success") process.exitCode = 1;
    acted++;
  }
  return acted;
}

do {
  try {
    await once();
  } catch (e) {
    console.error(`keeper: ${e.shortMessage ?? e.message}`);
    process.exitCode = 1;
    if (!WATCH) break;
  }
  if (WATCH) await new Promise((r) => setTimeout(r, 60_000));
} while (WATCH);
