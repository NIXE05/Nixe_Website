import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import "./clavis.css";

/**
 * A hand, for the intro's line under the mark: Caveat (SIL OFL, _fonts/OFL.txt), its variable latin file served
 * from here. Through next/font/google it failed Vercel's production build ("next/font/google queries have exactly
 * one entry", Turbopack, 2026-11-14), and it failed some local builds the same way.
 */
const hand = localFont({ src: "./_fonts/caveat-latin.woff2", weight: "400 700", variable: "--font-hand", display: "swap" });

export const metadata: Metadata = {
  title: "Clavis · The Key to running it all, Intelligently",
  description:
    "Clavis is the hotel operating system: one system for the front desk, housekeeping on their phones, room service on the folio, GST and Form C built in, and a night audit that runs itself. Hosted for you, live in days. By NIXE.",
  openGraph: {
    title: "Clavis · The Key to running it all, Intelligently",
    description:
      "The hotel operating system: one system for the desk, housekeeping, the kitchen and the accounts, built to need no manual. Pre-launch, by NIXE.",
    url: "https://nixe.in/clavis",
    siteName: "Clavis · NIXE",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/apps/clavis/wordmark-hd.png",
        alt: "Clavis, a hotel operating system by NIXE",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Clavis · The Key to running it all, Intelligently",
    description: "The hotel operating system. By NIXE.",
    images: ["/apps/clavis/wordmark-hd.png"],
  },
};

/** The browser chrome takes this theme's paper (--th-paper, app/globals.css). */
export const viewport: Viewport = { themeColor: "#F5F3EF" };

/**
 * Every Clavis page, its privacy policy included, wears Clavis's theme. The
 * marker is the route's outermost element, a direct child of <body>, which is
 * what `:root:has(> body > [data-theme="clavis"])` (app/globals.css) looks for
 * to swap the --th-* primitives on <html>: plates, the drawing layer, X-ray and
 * the overlays portalled to <body> all take Clavis's palette, so keep it
 * outermost. `contents`, so it adds no box: the page's fixed nav and its
 * plates lay out exactly as they did without it.
 */
export default function ClavisLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="clavis" className={`contents ${hand.variable}`}>
      {children}
    </div>
  );
}
