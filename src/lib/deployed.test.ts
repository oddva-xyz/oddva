import { test } from "node:test";
import assert from "node:assert/strict";
import { CONTRACTS, houseLive } from "@/config/contracts";

// The house is live on Elysium: writes are enabled and log scans start at the creation receipt's L2 block
// (Elysium is an Arbitrum Orbit chain, so block.number inside the contract is the parent chain's block, not this one).
test("the deployed house is configured with its creation receipt", () => {
  assert.equal(houseLive(), true);
  assert.equal(CONTRACTS.house, "0xc8e69170f7df190d18f986be70302d596c709ce3");
  assert.equal(CONTRACTS.block, 16218976);
  assert.match(CONTRACTS.tx, /^0x[0-9a-f]{64}$/);
});
