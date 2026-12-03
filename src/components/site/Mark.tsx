/*
 * Oddva's mark: our own generated art (referensi/tools/make-assets.mjs) until the owner's files arrive
 * (referensi/tools/apply-owner-assets.mjs). Bump MARK_V (sha256 prefix of public/brand/mark.webp) when the file changes.
 */
export const MARK_V = "2af7b31f";
/** sha256 prefix of public/brand/mark-tile.webp (token page logo). */
export const TILE_V = "60a7d3b4";

export function Mark({ size = 24 }: { size?: number }) {
  return <img src={`/brand/mark.webp?v=${MARK_V}`} alt="" aria-hidden="true" width={size} height={size} className="shrink-0" data-testid="brand-mark" />;
}

/** The reference's terminal-style logo: "> NAME_" with a blinking underscore, plus our mark. */
export function Wordmark() {
  return (
    <span className="logo">
      <Mark />
      <span className="gt" aria-hidden="true">
        &gt;
      </span>
      <span>ODDVA</span>
      <span className="us" aria-hidden="true">
        _
      </span>
    </span>
  );
}
