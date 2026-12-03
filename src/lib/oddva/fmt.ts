/* Display helpers for wei amounts and 6-decimal USDC prices. Display only: every calculation stays in bigint. */

export function fromUnits(raw: bigint | string, decimals: number, digits: number): string {
  const v = typeof raw === "string" ? BigInt(raw) : raw;
  const neg = v < 0n;
  const a = neg ? -v : v;
  const base = 10n ** BigInt(decimals);
  const scale = 10n ** BigInt(digits);
  const rounded = (a * scale) / base; // floor
  const whole = rounded / scale;
  const frac = rounded % scale;
  const w = whole.toLocaleString("en-US");
  const f = digits > 0 ? `.${frac.toString().padStart(digits, "0")}` : "";
  return `${neg ? "-" : ""}${w}${f}`;
}

/** HYPE from wei, 4 decimals by default (floor). */
export const hype = (wei: bigint | string, digits = 4) => fromUnits(wei, 18, digits);
/** USDC price from a 6-decimal integer, 4 decimals by default. */
export const usdc = (e6: bigint | string, digits = 4) => fromUnits(e6, 6, digits);

/** Parses a decimal string into units (null when malformed or negative). */
export function toUnits(text: string, decimals: number): bigint | null {
  const t = text.trim();
  if (!/^\d{0,30}(\.\d*)?$/.test(t) || t === "" || t === ".") return null;
  const [w, f = ""] = t.split(".");
  if (f.length > decimals) return null;
  return BigInt(w || "0") * 10n ** BigInt(decimals) + BigInt((f + "0".repeat(decimals)).slice(0, decimals) || "0");
}

export const pct = (num: bigint, den: bigint, digits = 1) => (den === 0n ? "—" : `${(Number((num * 100_000n) / den) / 1000).toFixed(digits)} %`);

export function countdown(seconds: number): string {
  if (seconds <= 0) return "0s";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

export const utc = (unix: number) => (unix ? new Date(unix * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "—");

/** A CSS width for a share of a total ("0%" when the total is 0). */
export const share = (part: bigint, total: bigint) => (total === 0n ? "0%" : `${Number((part * 10_000n) / total) / 100}%`);
