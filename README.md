# Oddva

Oddva is a YES/NO pool on Elysium for people who want to know what a stake really returns before they place it. In a pool,
picking the right side does not mean coming out ahead: the fee comes out of the whole pool and a crowded winning side
shares what is left, so being right can still pay back less than you put in. Oddva runs the markets on chain and shows,
before the lock, what your stake returns if you are right, wrong or the market is void, and how stakes that others add
later change it.

A YES/NO pool for Elysium. See how fees and late stakes change your payout before the market locks.

## Read this before anything else

This repository (https://github.com/oddva-xyz/oddva) is the working code behind https://oddva.xyz. The project's
X account is [@oddva_xyz](https://x.com/oddva_xyz).

- **What runs today.** The payout preview (right / wrong / void, late stakes on either side, the break-even point, and a
  check of the numbers against the contract's own code by `eth_call`), the live price source page, market creation,
  staking, price readings, settling and claiming, against `OddvaPoolHouse` deployed on Elysium at
  `0xc8e69170f7df190d18f986be70302d596c709ce3` (3 Dec 2026, source verified on the explorer and on Sourcify).
- **Live data.** The HYPE/USDC price, liquidity and quotes come from the public Uniswap v4 pool on Elysium through its
  PoolManager and quoter, read over the public Elysium RPC. Markets are read from the contract and its events.
- **The contract.** `OddvaPoolHouse` holds the HYPE staked in its markets until each person claims. Outcomes come from
  three readings of that pool's price, taken by any plain wallet in three 10-minute slots; the median decides. No one
  resolves markets by hand. It has no owner, no admin key, no platform fee, no pause and no upgrade.
- **Markets on Elysium so far: 0** as of 9 Dec 2026 (see https://oddva.xyz/api/markets): the contract is deployed, but no market has
  been created on it yet, so there are no stakes or readings to look at.
- **Planned, not built.** Paying in $ODDVA to run many fee and pool-composition scenarios at once (a Concept). A CSV
  export of market history.
- **Not claimed.** Nothing here says a stake is protected from loss, that a pool price cannot be pushed, or that $ODDVA
  has any value. Read the limits on `/rules` and `/price` before staking.

## Layout

| Path | What it is |
|---|---|
| `src/app/` | Pages (`/`, `/markets`, `/markets/[id]`, `/preview`, `/create`, `/price`, `/mine`, `/rules`, `/api-docs`, `/token`) and API routes (`/api/markets`, `/api/price`, `/api/quote`, `/api/proof`, `/api/health`, `/api/chain`, `/api/rpc`). |
| `src/components/` | Interface components: the payout preview, market view, create form, wallet dialog, header and footer. |
| `src/config/` | `brand.ts` (name, ticker, token address, links), `contracts.ts` (deployed address), `market.ts` (pool, PoolManager, quoter, USDC). |
| `src/lib/` | Chain reads, the payout math mirrored from the contract (`src/lib/oddva/`), the read-only RPC relay, rate limits and transaction fees, with their tests. |
| `contracts/` | Solidity sources (`src/OddvaPoolHouse.sol`, `src/OddvaPayoutMath.sol`) and Foundry tests (`test/`): unit, fuzz, invariant and fork. |
| `scripts/` | `verify-deployment` and the contract artifact builder. |
| `examples/` | `keeper.mjs`: records readings and settles markets from your own key (dry run unless `--yes`). |
| `public/` | Static images: brand files and wallet logos. |

## Run the tests

Node.js 20 or newer.

```
npm install
npm run typecheck
npm test
```

Contracts use [Foundry](https://book.getfoundry.sh/):

```
cd contracts
bash setup.sh
forge test
```

The fork tests run against Elysium when you give them an RPC:

```
FORK_RPC=https://rpc.elysium.kinetiq.xyz forge test --match-contract Fork --evm-version cancun
```

### What was checked for this snapshot

3 Dec 2026 (UTC), Node.js 25.8.2, forge 1.5.1-stable, solc 0.8.28:

- `npm run typecheck`: exit 0. `npx eslint src examples scripts`: 0 problems.
- `npm test`: 48 pass, 0 fail (payout math parity with the Solidity constants and the 990/10 example, the home copy that
  follows the markets taking stakes, relay, rate limits, transaction fees, brand files, `verify-deployment` library, the
  deployed house configuration). Re-run 9 Dec 2026: 48 pass, 0 fail; `forge test` 32 passed.
- `npm run build`: 26 routes, 20 static pages.
- `forge test`: 32 passed — 26 unit and fuzz tests (`OddvaPoolHouse.t.sol`: fees, payouts, caps, readings, plain-wallet
  rule incl. an EIP-7702 delegated account, median, both void paths, reentrancy, refusing receivers, preview parity),
  3 invariants (`OddvaPoolHouse.invariant.t.sol`: balance = what is held = staked − paid, every claim covered, paid ≤ pool)
  and 3 fork tests that pass empty without `FORK_RPC`.
- `FORK_RPC=https://rpc.elysium.kinetiq.xyz forge test --match-contract Fork --evm-version cancun`: 3 passed against the
  live HYPE/USDC pool (deploy, a full market on the real pool price).
- Browser run on an anvil fork of Elysium (chain 99901) with injected wallets: 11 passed, 0 failed — wallet dialog and
  network add, header at 360/390/1440 px, preview vs the deployed contract, create, stake both sides, three readings,
  keeper settle, a void refund, payout of exactly 1.47 HYPE, the creator fee, `/api/proof` at 0 held / 0 owed. Deploy gas
  on the fork: 1,805,984. `verify-deployment` printed MATCH for the true deployment and MISMATCH for a wrong address.
- On Elysium (chain 99901): `OddvaPoolHouse` deployed at `0xc8e69170f7df190d18f986be70302d596c709ce3` in block 16218976 (tx `0xd7812585…`),
  receipt status 1. `npm run verify-deployment` printed MATCH (runtime byte for byte, creation input, `poolManager`/`poolId`,
  `marketCount()` = 0). Source verified on the Elysium explorer (Pass - Verified) and on Sourcify (creation and runtime match).
- Not run: any market transaction on Elysium mainnet yet; `marketCount()` was 0 at this snapshot.

## Look at the site

```
npm install
npm run build
npm start
```

Open http://localhost:5010. With no configuration the site reads the public Elysium RPC, keeps rate limits in memory and
hides WalletConnect (the dialog says "Not configured on this site yet"). Optional: `ELYSIUM_RPC_URL` and
`NEXT_PUBLIC_ELYSIUM_RPC_URL` (an `https://` RPC URL), `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (32 hex characters),
`KV_REST_API_URL` + `KV_REST_API_TOKEN` (a Redis REST endpoint and its token, for shared rate limits).

## Contracts

| Contract | Address | Explorer |
|---|---|---|
| OddvaPoolHouse | `0xc8e69170f7df190d18f986be70302d596c709ce3` | [elysium.kinetiq.xyz](https://elysium.kinetiq.xyz/address/0xc8e69170f7df190d18f986be70302d596c709ce3) |

`OddvaPoolHouse` keeps every market: creator, strike, lock and reading times, the fee (0 to 5 %, fixed at creation, paid to
the creator only when the market resolves), an optional cap, both pools, every stake, the three readings and the result.
Stakes are final. A market is void, with every stake refunded and no fee, when one side is empty at lock or a reading slot
passes without a reading. Winners receive `stake × (pool − fee) / winning side`, rounded down. Payments are pulled with
`claim()`. It has no owner, no admin, no platform fee, no pause and no upgrade; it holds the staked HYPE until it is claimed.
Constructor: `(poolManager_, poolId_)` = the Uniswap v4 PoolManager and the HYPE/USDC pool id in `src/config/market.ts`.
Deployed 3 Dec 2026 in Elysium block 16218976, transaction
`0xd78125850371e3c7f61922d652b1ced37c0723c663050d990121d898cf339731`; the source is verified on the Elysium explorer and
on [Sourcify](https://repo.sourcify.dev/99901/0xc8e69170f7df190d18f986be70302d596c709ce3).

## Verify a deployment

```
npm run verify-deployment -- --house <address> --house-tx <creation tx>
```

The script compares the bytecode on Elysium with the build in this repository and prints MATCH or the first difference.

## Add the network to your wallet

| Field | Value |
|---|---|
| Network | Elysium |
| Chain ID | 99901 |
| Currency | HYPE |
| RPC | https://rpc.elysium.kinetiq.xyz |
| Explorer | https://elysium.kinetiq.xyz |

The site offers to add it when you connect.

## Data sources and limits

- **Elysium RPC** (public, or the one you configure): blocks, gas, the pool's slot0 through `PoolManager.extsload`, quoter
  results, the contract's views and events. The price view is cached 10 seconds; market lists are rebuilt from events.
- **Price source.** Elysium has no oracle feed and no HyperCore price precompile (checked 3 Dec 2026), so the only HYPE price
  written on Elysium itself is the HYPE/USDC v4 pool. It is a thin pool: the site shows real quotes for 1 to 1,000 HYPE and
  an estimate of the cost to move the price from the liquidity at the current price. Liquidity is thinner further out, so
  that estimate can overstate the real cost; the quotes are the ground truth.
- When the RPC does not answer, numbers show "…" or "unavailable" instead of a guess.

## Token

$ODDVA is the Oddva token on Elysium. Contract address: `0x96dcBaF7fa3f52910eBe1bB57B87D9e8A91Eb6C6` (also on https://oddva.xyz/token). It has no promised value.
Planned: paying in $ODDVA to run many fee and pool-composition scenarios at once (a Concept, not built); the one-market
preview stays free.

## Deploy your own

1. Import the repository into a Next.js host (preset Next.js, root `./`, Node.js 20+).
2. Optional environment variables (names and formats only):

   | Variable | What it is for | Format |
   |---|---|---|
   | `ELYSIUM_RPC_URL` | Server-side RPC | `https://…` |
   | `NEXT_PUBLIC_ELYSIUM_RPC_URL` | Browser RPC | `https://…` |
   | `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect in the wallet dialog | 32 hex characters |
   | `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Shared rate limits and caches | `https://…`, token string |
   | `STORE_KEY_PREFIX` | Key prefix in the store | default `oddva:` |

3. Contract: `cd contracts && bash setup.sh && forge build`, deploy `src/OddvaPoolHouse.sol:OddvaPoolHouse` with
   `(0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1, 0xb3032695ffb0a66e6342876dd2386835471466cb2bb70f341947d98a69e265cc)`
   (for example with `forge create`), put the address, the receipt's block and the transaction into
   `src/config/contracts.ts`, then run `npm run verify-deployment`.
4. After the deploy: `/` returns 200 and `/api/health` and `/api/proof` return JSON (`chainIdFromRpc` 99901).

## Contributing

Fork the repository, branch from `main`, and run `npm run typecheck`, `npm test` and `npm run build`, and `bash setup.sh && forge test` in `contracts/` before opening a pull request. For a bug, open an issue with the expected and actual behavior and minimal steps. Keep private keys, seed phrases and environment values out of issues.

## Security

Please do not open a public issue for a suspected vulnerability. Use GitHub private vulnerability reporting: open the **Security** tab of this repository and choose **Report a vulnerability**. If that is not available, write to security@oddva.xyz. The contracts, the API routes and transaction building are in scope; wallets, RPC providers, explorers and launchpads are not. There is no bug bounty.

## Notices and license

This project's original code is released under the [MIT License](LICENSE). The self-hosted fonts Space Grotesk and JetBrains Mono are under the SIL Open Font License (`src/fonts/OFL-*.txt`). Wallet logos in `public/wallets/` belong to their projects and are used only to identify each wallet. The Oddva name, logo and artwork belong to the project and are not licensed for reuse as a brand.
