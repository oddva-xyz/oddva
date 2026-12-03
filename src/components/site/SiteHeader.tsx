"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NAV, NAV_MORE } from "@/config/nav";
import { BRAND } from "@/config/brand";
import { Wordmark } from "@/components/site/Mark";
import { NavWallet } from "@/components/wallet/WalletButton";
import { CaBox } from "@/components/site/CaCopy";

/*
 * The reference's header: terminal logo, mono slash links, a "more" dropdown, and boxed actions on the right (ours: the copy-CA
 * pill and the wallet button). Below 1080 px the links move into a full-height sheet behind a menu button.
 */
export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  // Close both menus when the route changes (checked while rendering, no effect needed).
  const [seenPath, setSeenPath] = useState(path);
  if (seenPath !== path) {
    setSeenPath(path);
    setOpen(false);
    setMore(false);
  }
  useEffect(() => {
    const off = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMore(false);
    };
    document.addEventListener("click", off);
    return () => document.removeEventListener("click", off);
  }, []);
  const here = (href: string) => (path === href || path.startsWith(`${href}/`) ? "page" : undefined);
  return (
    <>
      <header className="hd">
        <div className="wrap hd-in">
          <Link href="/" aria-label={`${BRAND.name} home`} className="shrink-0">
            <Wordmark />
          </Link>
          <nav aria-label="Main" className="navlinks">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={here(n.href)}>
                /{n.label}
              </Link>
            ))}
            <div className="more" ref={moreRef} data-open={more}>
              <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                /More <span aria-hidden="true">▾</span>
              </button>
              <div className="more-menu">
                {NAV_MORE.map((n) => (
                  <Link key={n.href} href={n.href}>
                    {n.label}
                  </Link>
                ))}
              </div>
            </div>
          </nav>
          <div className="hd-right">
            <CaBox compact testid="ca-pill" className="hd-ca max-w-[230px]" />
            <NavWallet label="Connect()" />
            <button type="button" className="menu-btn" aria-label={open ? "Close the menu" : "Open the menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="menu-open">
              {open ? "×" : "≡"}
            </button>
          </div>
        </div>
      </header>
      <nav className={`sheet-menu ${open ? "open" : ""}`} aria-label="Main (small screens)" aria-hidden={!open} data-testid="menu">
        {[{ href: "/", label: "Home" }, ...NAV, ...NAV_MORE].map((n) => (
          <Link key={n.href} className="big" href={n.href} aria-current={path === n.href ? "page" : undefined} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
            /{n.label}
          </Link>
        ))}
        <CaBox testid="menu-ca" className="mt-6" />
      </nav>
    </>
  );
}
