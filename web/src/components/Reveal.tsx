"use client";
import { useEffect } from "react";

/**
 * Reveals [data-reveal] blocks as they scroll into view (fade and rise; children of a [data-reveal-group] step in
 * one after another). Content is only hidden once this script runs, and nothing is hidden under reduced motion.
 */
export function Reveal() {
  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    root.classList.add("js-reveal");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const repeat = e.target.hasAttribute("data-reveal-repeat");
          if (!e.isIntersecting) {
            // a repeating block resets once it is fully off screen, so it plays again on the way back
            if (repeat) e.target.classList.remove("is-in");
            continue;
          }
          if (e.intersectionRatio < 0.12) continue;
          e.target.classList.add("is-in");
          if (!repeat) io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: [0, 0.12] },
    );
    const seen = new WeakSet<Element>();
    const scan = (scope: ParentNode) => {
      scope.querySelectorAll("[data-reveal-group]").forEach((g) =>
        [...g.children].forEach((c, i) => (c as HTMLElement).style.setProperty("--i", String(i))),
      );
      scope.querySelectorAll("[data-reveal]").forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        io.observe(el);
      });
    };
    scan(document);
    const mo = new MutationObserver(() => scan(document));
    mo.observe(document.body, { childList: true, subtree: true });
    // anything still hidden after 2.5 s (a print, an odd viewport) shows anyway
    const safety = setTimeout(() => document.querySelectorAll("[data-reveal]:not(.is-in)").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight) el.classList.add("is-in");
    }), 2500);
    return () => {
      io.disconnect();
      mo.disconnect();
      clearTimeout(safety);
    };
  }, []);
  return null;
}
