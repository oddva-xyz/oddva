"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/*
 * Site-wide motion (referensi/recon-ui/MOTION.txt):
 *   [data-reveal]  rises once in view (.in), --delay staggers;  [data-rows] children rise in sequence
 *   .card          a radial glow follows the pointer (--mx/--my)
 *   dot field      a slow drifting field of mint dots behind the page (canvas), paused when the tab is hidden
 * Everything is visible by default: hidden start states apply only under html.motion, which MOTION_BOOT sets before paint
 * (and removes again if this never starts). Reduced motion: nothing moves. A hidden tab shows everything.
 */

const SEL = "[data-reveal],[data-rows]";

export function Motion() {
  const path = usePathname();
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    (window as unknown as { __odMotion?: boolean }).__odMotion = true;
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.remove("motion");
      return;
    }
    root.classList.add("motion");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          e.target.classList.add("in");
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );
    const watched = new WeakSet<Element>();
    const observe = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>(SEL).forEach((el) => {
        if (watched.has(el)) return;
        watched.add(el);
        el.querySelectorAll<HTMLElement>(":scope[data-rows] > *").forEach((c, i) => c.style.setProperty("--i", String(i)));
        io.observe(el);
      });
    };
    observe(document);
    const mo = new MutationObserver((list) => {
      for (const m of list) m.addedNodes.forEach((n) => n instanceof HTMLElement && (n.matches(SEL) ? observe(n.parentElement ?? n) : observe(n)));
    });
    mo.observe(document.body, { childList: true, subtree: true });

    const onMove = (e: PointerEvent) => {
      const t = (e.target as HTMLElement | null)?.closest?.<HTMLElement>(".card");
      if (!t) return;
      const r = t.getBoundingClientRect();
      t.style.setProperty("--mx", `${e.clientX - r.left}px`);
      t.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      document.querySelectorAll<HTMLElement>(SEL).forEach((el) => el.classList.add("in"));
    };
    document.addEventListener("visibilitychange", onHide);
    onHide();
    return () => {
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [path]);

  // Drifting dot field (the reference's particle backdrop), mint, very faint.
  useEffect(() => {
    const c = canvas.current;
    if (!c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const dots = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.4, vx: (Math.random() - 0.5) * 0.00012, vy: -0.00004 - Math.random() * 0.0001, a: 0.15 + Math.random() * 0.4 }));
    const size = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener("resize", size);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (document.visibilityState === "hidden") return;
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.x = (d.x + d.vx + 1) % 1;
        d.y = (d.y + d.vy + 1) % 1;
        ctx.beginPath();
        ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(151, 252, 228, ${d.a})`;
        ctx.fill();
      }
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }, []);

  return <canvas ref={canvas} className="dotfield" aria-hidden="true" />;
}
