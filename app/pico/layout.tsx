import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./pico.css";

export const metadata: Metadata = {
  title: "Pico · A calm, precise home for your money",
  description:
    "Pico is a personal finance app for iPhone and iPad. Log a spend by voice, from Apple Pay or from your bank's text. Accounts, budgets, bills, savings, trips, investments and net worth, with no account to create, no analytics, and no servers of ours. By NIXE.",
  openGraph: {
    title: "Pico · A calm, precise home for your money",
    description:
      "Every account in one wallet, entries logged by voice, Apple Pay or a bank text, budgets that show their pace, trips drawn on a globe, and a net worth that never invents a flat past. No account to create and no servers of ours: your books stay on your device and sync through your own iCloud.",
    url: "https://nixe.in/pico",
    siteName: "Pico · NIXE",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pico · A calm, precise home for your money",
    description:
      "Personal finance for iPhone and iPad. No account, no analytics, no servers of ours. By NIXE.",
  },
};

/** The browser chrome takes this theme's paper (--th-paper, app/globals.css). */
export const viewport: Viewport = { themeColor: "#F3F3F4" };

/**
 * Every Pico page, its privacy policy included, wears Pico's theme. The
 * marker is the route's outermost element, a direct child of <body>, which is
 * what `:root:has(> body > [data-theme="pico"])` (app/globals.css) looks for
 * to swap the --th-* primitives on <html>: plates, the drawing layer, X-ray and
 * the overlays portalled to <body> all take Pico's palette, so keep it
 * outermost. `contents`, so it adds no box: the page's fixed nav and its
 * plates lay out exactly as they did without it.
 */
export default function PicoLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="pico" className="contents">
      {children}
    </div>
  );
}
