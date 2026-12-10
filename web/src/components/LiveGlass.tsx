"use client";
import { useEffect } from "react";

type Fx = {
  mount(el: HTMLElement, id: string, o: { params?: Record<string, number>; seed?: string }): Promise<{ destroy(): void }>;
};

/**
 * Mounts the design kit's shader grounds that should stay live ([data-live-fx], e.g. fluted glass behind the
 * receipts and the test run). The kit itself keeps only the hero's ground moving and bakes the rest to stills;
 * these two panels are the owner's chosen moments, so they move. The palette comes from the panel's --fx-* tokens.
 */
export function LiveGlass() {
  useEffect(() => {
    let stopped = false;
    const live: { destroy(): void }[] = [];
    (async () => {
      const els = [...document.querySelectorAll<HTMLElement>("[data-live-fx]")];
      if (!els.length) return;
      // a plain browser import of the kit's runtime from /public (kept out of the bundler on purpose)
      const load = new Function("u", "return import(u)") as (u: string) => Promise<{ default: Fx }>;
      const fx = (await load("/assets/effects/fx.js")).default;
      for (const el of els) {
        if (stopped) break;
        let params: Record<string, number> = {};
        try {
          params = JSON.parse(el.dataset.fxParams || "{}");
        } catch {}
        live.push(await fx.mount(el, el.dataset.liveFx!, { params, seed: el.dataset.fxSeed }));
      }
    })().catch(() => {
      /* the panel keeps its CSS ground when WebGL is unavailable */
    });
    return () => {
      stopped = true;
      live.forEach((m) => m.destroy());
    };
  }, []);
  return null;
}
