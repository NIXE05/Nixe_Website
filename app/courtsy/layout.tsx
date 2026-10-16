import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./courtsy.css";

export const metadata: Metadata = {
  title: "Courtsy · Game on. Tabs settled.",
  description:
    "iOS companion for court sports. Log every match, split the booking, and watch your win rate, streaks, and rivalries grow with your crew. By NIXE.",
  openGraph: {
    title: "Courtsy · Game on. Tabs settled.",
    description:
      "iOS companion for racquet-sport groups: match logging, win-rate stats, expense splitting, RSVP-driven sessions.",
    url: "https://nixe.in/courtsy",
    siteName: "Courtsy · NIXE",
    locale: "en_CA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Courtsy · Game on. Tabs settled.",
    description: "iOS companion for racquet-sport groups.",
  },
};

/** The browser chrome takes the ground the page opens on: Courtsy's night
 *  (--th-night, app/globals.css), as the homepage takes NIXE's. The privacy
 *  policy opens on paper and sets its own (privacy/layout.tsx). */
export const viewport: Viewport = { themeColor: "#04152E" };

/**
 * Every Courtsy page, its privacy policy included, wears Courtsy's theme. The
 * marker is the route's outermost element, a direct child of <body>, which is
 * what `:root:has(> body > [data-theme="courtsy"])` (app/globals.css) looks for
 * to swap the --th-* primitives on <html>: plates, the drawing layer, X-ray and
 * the overlays portalled to <body> all take Courtsy's palette, so keep it
 * outermost. `contents`, so it adds no box: the page's fixed nav and its
 * plates lay out exactly as they did without it.
 */
export default function CourtsyLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="courtsy" className="contents">
      {children}
    </div>
  );
}
