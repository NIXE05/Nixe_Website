import type { Metadata, Viewport } from "next";
import { Caveat } from "next/font/google";
import type { ReactNode } from "react";

import "./clavis.css";

/** The receptionist's hand on the night desk: the register, the chits, the notes. */
const hand = Caveat({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-hand", display: "swap" });

export const metadata: Metadata = {
  title: "Clavis · The Key to running it all, Intelligently",
  description:
    "Clavis is an AI-native hotel operating system. It runs reservations, billing, housekeeping and guest messaging, and only interrupts you when a decision needs a human. By NIXE.",
  openGraph: {
    title: "Clavis · The Key to running it all, Intelligently",
    description:
      "AI-native hotel PMS: reservations, channel manager, WhatsApp guest comms, GST-ready billing, housekeeping and multi-property intelligence in one platform.",
    url: "https://nixe.in/clavis",
    siteName: "Clavis · NIXE",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/apps/clavis/wordmark-hd.png",
        alt: "Clavis, an AI-native hotel operating system by NIXE",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Clavis · The Key to running it all, Intelligently",
    description: "An AI-native hotel operating system. By NIXE.",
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
