"use client";
import { useEffect } from "react";

const scripts = ["/assets/system.js", "/assets/motion/motion.js", "/assets/layout/layout.js"];

declare global {
  interface Window {
    __advanceKit?: boolean;
  }
}

/**
 * Starts the design kit's scripts once, after React has hydrated, so the kit's DOM work (the hero's
 * entrance, the moments, the effect canvas, the phone menu) never collides with hydration. Links to the
 * landing page are full page loads (plain <a>), so the landing page always starts the kit fresh.
 */
export function KitRuntime() {
  useEffect(() => {
    if (window.__advanceKit) return;
    window.__advanceKit = true;
    for (const src of scripts) {
      const s = document.createElement("script");
      s.type = "module";
      s.src = src;
      document.body.appendChild(s);
    }
  }, []);
  return null;
}
