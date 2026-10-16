import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

// Regia's set pieces. Every selector in it is scoped under
// [data-theme="regia"], so it can never reach another route.
import "./regia.css";

export const metadata: Metadata = {
  title: "Regia · Run the venue, not the paperwork",
  description:
    "Regia is a venue management system for marriage halls and event venues. Bookings, advances, itemised billing, expenses, deposits and reporting in one place. By NIXE.",
  openGraph: {
    title: "Regia · Run the venue, not the paperwork",
    description:
      "Venue management for marriage halls and event venues: bookings and calendar, advance payments, itemised billing with PDF export, expenses, bank deposits and a live financial dashboard.",
    url: "https://nixe.in/regia",
    siteName: "Regia · NIXE",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Regia · Run the venue, not the paperwork",
    description: "Venue management for marriage halls and event venues. By NIXE.",
  },
};

/** The browser chrome takes this theme's paper (--th-paper, app/globals.css). */
export const viewport: Viewport = { themeColor: "#FAF8F3" };

/**
 * Every Regia page wears Regia's theme. The marker is the route's outermost
 * element, a direct child of <body>, which is what
 * `:root:has(> body > [data-theme="regia"])` (app/globals.css) looks for to
 * swap the --th-* primitives on <html>: plates, the drawing layer, X-ray and
 * the overlays portalled to <body> all take Regia's palette, so keep it
 * outermost. `contents`, so it adds no box: the page's fixed nav and its
 * plates lay out exactly as they did without it.
 */
export default function RegiaLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="regia" className="contents">
      {children}
    </div>
  );
}
