"use client";

import { useState } from "react";
import { encodeAbiParameters, type Hex } from "viem";
import artifacts from "@/lib/contracts/artifacts.json";
import { CHAIN, explorerAddress } from "@/config/brand";
import { POOL_ID, POOL_MANAGER } from "@/config/market";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";
import { TxNote, useTx } from "@/components/app/useTx";

export function DeployPanel() {
  const { address, onChain } = useWallet();
  const { open } = useWalletModal();
  const tx = useTx();
  const [out, setOut] = useState<{ address: string; block: number } | null>(null);
  const creation = artifacts.contracts.OddvaPoolHouse.creation as Hex;
  const args = encodeAbiParameters([{ type: "address" }, { type: "bytes32" }], [POOL_MANAGER as Hex, POOL_ID as Hex]);
  const data = `${creation}${args.slice(2)}` as Hex;
  return (
    <section className="panel grid gap-4">
      <dl className="kv">
        <dt>Network</dt>
        <dd>
          {CHAIN.name} ({CHAIN.id})
        </dd>
        <dt>poolManager_</dt>
        <dd>{POOL_MANAGER}</dd>
        <dt>poolId_</dt>
        <dd>{POOL_ID}</dd>
        <dt>Creation code</dt>
        <dd>{(creation.length - 2) / 2} bytes + 64 bytes of arguments</dd>
        <dt>Owner after deploy</dt>
        <dd>none (the contract has no owner or admin)</dd>
      </dl>
      {!address ? (
        <button type="button" className="btn primary" onClick={open}>
          Connect the deployer wallet
        </button>
      ) : (
        <button
          type="button"
          className="btn primary"
          disabled={!onChain || tx.busy}
          data-testid="deploy"
          onClick={async () => {
            const r = await tx.run("Deploy OddvaPoolHouse", { data });
            if (r?.ok && r.contractAddress) setOut({ address: r.contractAddress, block: r.blockNumber });
          }}
        >
          Deploy OddvaPoolHouse
        </button>
      )}
      <TxNote state={tx.state} />
      {out && tx.state.kind === "done" ? (
        <code className="code" data-testid="deploy-out">{`// src/config/contracts.ts
house: "${out.address}",
block: ${out.block},
tx: "${tx.state.hash}",

npm run verify-deployment -- --house ${out.address} --house-tx ${tx.state.hash}
${explorerAddress(out.address)}`}</code>
      ) : null}
    </section>
  );
}
