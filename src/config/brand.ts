// Single place to change project identity. Everything on the site reads from here.
// To publish the real contract address of $ODDVA, replace the value of CA below. The header pill, the footer, the token
// page and every explorer link derive from it. Anything that is not a 0x + 40 hex address is treated as "not published yet".

/** Contract address of $ODDVA on Elysium (published by the owner on 9 Dec 2026). */
const CA: string = "0x96dcBaF7fa3f52910eBe1bB57B87D9e8A91Eb6C6";

/**
 * True once the domain points at this deployment. While false, the production *.vercel.app host is served as is (kept
 * out of search with noindex) instead of redirecting to a domain that does not serve the site.
 * 3 Dec 2026: oddva.xyz serves this deployment (/api/health commit matched), so the vercel.app host redirects.
 */
export const DOMAIN_LIVE = true;

export const isAddress = (v: string): v is `0x${string}` => /^0x[0-9a-fA-F]{40}$/.test(v);

const NAME = "Oddva";
const SLUG = "oddva";
/** Shown upper case everywhere. The only place the ticker is written. */
const TICKER = "ODDVA";
const DOMAIN = "oddva.xyz";
/** X account of the project, named by the owner on 3 Dec 2026 (https://x.com/oddva_xyz). "" would hide links and meta. */
const X_HANDLE = "oddva_xyz";

export const BRAND = {
  name: NAME,
  short: NAME,
  slug: SLUG,
  ticker: TICKER,
  symbol: `$${TICKER}`,
  domain: DOMAIN,
  url: `https://${DOMAIN}`,
  tokenName: "Oddva",
  slogan: "A YES/NO pool for Elysium.",
  tagline: "See how fees and late stakes change your payout before the market locks.",
  category: "YES/NO HYPE pools with a payout preview, settled from on-chain price readings",
  chainName: "Elysium",
  description: `${NAME} runs YES/NO pools on Elysium. Each market asks whether the HYPE/USDC price in a public Uniswap v4 pool will be at or above a strike at a set time. Stakes are HYPE, the creator fee is fixed at creation (at most 5 %), three on-chain price readings settle it, and before you stake the preview shows what comes back if you are right, wrong, or the market is void, and how late stakes change it.`,
  x: `https://x.com/${X_HANDLE}`,
  hasX: X_HANDLE.length > 0,
  xHandle: X_HANDLE ? `@${X_HANDLE}` : "",
  /** Public source repository. */
  github: "https://github.com/oddva-xyz/oddva",
  /** Security reports when the repository's private reporting is off. */
  securityEmail: `security@${DOMAIN}`,
  ca: CA,
} as const;

/** True once BRAND.github points at an actual repository, not the bare host. */
export const hasGithub = /^https:\/\/github\.com\/[^/]+\/[^/]+/.test(BRAND.github);

// Public endpoints are the default. An operator can point the site at a private RPC with ELYSIUM_RPC_URL (server) /
// NEXT_PUBLIC_ELYSIUM_RPC_URL (browser). Both are optional.
const PUBLIC_RPC = "https://rpc.elysium.kinetiq.xyz";

export const CHAIN = {
  id: 99901,
  hex: "0x1863d",
  name: "Elysium",
  nativeSymbol: "HYPE",
  decimals: 18,
  publicRpc: PUBLIC_RPC,
  rpc: process.env.NEXT_PUBLIC_ELYSIUM_RPC_URL || PUBLIC_RPC,
  /** Elysium has one public RPC; reads fall back to it when a configured endpoint fails. */
  fallbackRpc: PUBLIC_RPC,
  spareRpc: PUBLIC_RPC,
  explorer: "https://elysium.kinetiq.xyz",
} as const;

/** wallet_addEthereumChain parameters: the gas token is HYPE (a wallet shows this name), never "Ether". */
export function addChainParams() {
  return {
    chainId: CHAIN.hex,
    chainName: CHAIN.name,
    rpcUrls: [CHAIN.publicRpc],
    blockExplorerUrls: [CHAIN.explorer],
    nativeCurrency: { name: CHAIN.nativeSymbol, symbol: CHAIN.nativeSymbol, decimals: CHAIN.decimals },
  };
}

/** RPC for server code: the private endpoint when set, else the public one. */
export function serverRpc() {
  return process.env.ELYSIUM_RPC_URL || process.env.NEXT_PUBLIC_ELYSIUM_RPC_URL || PUBLIC_RPC;
}

export const TOKEN = {
  get isLive() {
    return isAddress(BRAND.ca);
  },
  get explorerUrl() {
    return isAddress(BRAND.ca) ? explorerToken(BRAND.ca) : null;
  },
};

export const explorerAddress = (address: string) => `${CHAIN.explorer}/address/${address}`;
export const explorerToken = (address: string) => `${CHAIN.explorer}/token/${address}`;
export const explorerTx = (hash: string) => `${CHAIN.explorer}/tx/${hash}`;
/** Event list of a contract on the explorer. */
export const explorerLogs = (address: string) => `${CHAIN.explorer}/address/${address}?tab=logs`;

export function shortAddress(address: string, head = 6, tail = 4) {
  if (address.length <= head + tail + 2) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}

/** Chart links: DEXTools only (Elysium slug "elysium"). */
export function chartUrl(address: string): string | null {
  return isAddress(address) ? `https://www.dextools.io/app/en/elysium/pair-explorer/${address.toLowerCase()}` : null;
}

/**
 * The owner has not named a launchpad, so none is shown. Until the CA is real the chart button links nowhere.
 * Oddva itself never needs the token: creating, staking, reading, settling and claiming work without it.
 */
export const LAUNCHPAD = {
  name: "",
  tokenUrl: (address: string) => chartUrl(address) ?? "",
} as const;

export function buyUrl(): string | null {
  return isAddress(BRAND.ca) ? chartUrl(BRAND.ca) : null;
}
