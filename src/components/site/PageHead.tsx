/* Inner page header in the reference's language: a mono eyebrow, a bold heading with a mint second line, a green underline bar
   and a lead paragraph. */
export function PageHead({ index, title, accent, lead, children }: { index: string; title: string; accent: string; lead?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="page-top lane">
      <p className="index m-0" data-reveal="">
        {index}
      </p>
      <h1 className="h2 mt-5 max-w-[920px]" data-reveal="">
        {title} <span className="accent">{accent}</span>
      </h1>
      <span className="underbar" aria-hidden="true" />
      {lead ? (
        <div className="lede" data-reveal="" style={{ "--delay": "120ms" } as React.CSSProperties}>
          {lead}
        </div>
      ) : null}
      {children}
    </header>
  );
}
