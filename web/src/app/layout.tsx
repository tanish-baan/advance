import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { KitRuntime } from "@/components/KitRuntime";
import { Providers } from "./providers";
import "./globals.css";

/*
  type: software (page type software, site-kind software)
  deal: hero centred, palette teal-on-paper, type funnel (Funnel Display / Funnel Sans + DM Mono), radius sharp,
        nav-mega, footer-dark, close-word, rhythm surface-pairs, buttons tonal, mark wordmark,
        effect painterly-landscape in the hero window, moments letters-assemble (#limits) and iris-opens (#cap)
  The design kit (tasteskill) lives in public/assets and loads as plain files.
*/

const title = "Advance: cash advances for stablecoin merchants";
const description =
  "Turn tUSD8 checkout sales into a credit file and take an advance of up to 5 tUSD8, repaid from a share of each sale on the QDay Aevum testnet.";

export const metadata: Metadata = {
  title: { default: title, template: "%s · Advance" },
  description,
  openGraph: { type: "website", title, description, images: ["/share.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/share.jpg"] },
  other: { "site-kind": "software", "page-type": "software" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f9f8",
};

const kitStyles = [
  "/assets/system.css",
  "/assets/ui/cards.css",
  "/assets/motion/motion.css",
  "/assets/backgrounds/backgrounds.css",
  "/assets/layout/layout.css",
  "/assets/icons/icon.css",
  "/assets/ui/base.css",
  "/assets/ui/terminal-run/fragment.css",
];

/* :root exactly as start.mjs printed it (teal-on-paper, funnel); it stays after the kit's links */
const palette = `:root {
  --p-bg: #f7f9f8; --p-surface: #ebf0ee; --p-ink: #06525c; --p-muted: #2f737d;
  --p-accent: #06525c; --p-accent-ink: #f7f9f8; --p-action: #06525c; --p-action-ink: #f7f9f8;
  --p-inv-bg: #06525c; --p-inv-surface: #205d66; --p-inv-ink: #f7f9f8; --p-inv-muted: #c1d0d2;
  --p-inv-accent: #f7f9f8; --p-inv-accent-ink: #06525c; --p-inv-action: #f7f9f8; --p-inv-action-ink: #06525c;
  --font-display: "Funnel Display", system-ui, sans-serif;
  --font-text: "Funnel Sans", system-ui, sans-serif;
  --font-mono: "DM Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 400;
  --display-tracking: -0.03em;
  --display-tracking-xl: -0.04em;
  --ly-scale: 0.98;
}`;

/* the hero's words wait for motion.js (700 ms at most); moments get their guard */
const enter =
  "document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700);" +
  "document.documentElement.classList.add('mo-js');setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500)";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-type="software"
      data-radius="sharp"
      data-buttons="tonal"
      data-ground="painting"
      data-motion=""
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@400..700&family=Funnel+Sans:wght@400..600&family=DM+Mono:wght@400;500&display=swap"
        />
        {kitStyles.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        <style dangerouslySetInnerHTML={{ __html: palette }} />
        <script dangerouslySetInnerHTML={{ __html: enter }} />
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/assets/backgrounds/backgrounds.js" />
        <link rel="modulepreload" href="/assets/moments/moments.js" />
        <link rel="modulepreload" href="/assets/moments/lib.js" />
        <link rel="modulepreload" href="/assets/moments/letters-assemble/moment.js" />
        <link rel="modulepreload" href="/assets/moments/iris-opens/moment.js" />
      </head>
      <body suppressHydrationWarning>
        <Providers>
          <Header />
          {children}
        </Providers>
        <KitRuntime />
      </body>
    </html>
  );
}
