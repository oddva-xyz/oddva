import Link from "next/link";

export default function NotFound() {
  return (
    <section className="page-top lane" style={{ minHeight: "70vh" }}>
      <p className="index m-0">404 / no market here</p>
      <h1 className="h2 mt-6">
        This page
        <br />
        <span className="accent">is void.</span>
      </h1>
      <p className="lede">No page answers this address. Nothing was staked on it.</p>
      <Link href="/markets" className="btn primary mt-8">
        Open markets <span className="arr">→</span>
      </Link>
    </section>
  );
}
