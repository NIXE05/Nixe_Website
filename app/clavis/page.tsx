import type { Viewport } from "next";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { ClavisHero } from "./_components/ClavisHero";
import { ClavisNav } from "./_components/ClavisNav";
import { MotionPrefs } from "./_components/MotionPrefs";
import { NightShift } from "./_components/nightshift/NightShift";
import { ClavisEarlyAccess, ClavisProductRow, ClavisWhyNow } from "./_components/Plates";
import { ClavisDashboard, ClavisFewerMistakes, ClavisIdScan, ClavisRoomQR, ClavisWhatsApp } from "./_components/Spreads";

/* ─────────────────────────────────────────────────────────────
   Clavis, the AI-native hotel operating system. PRE-LAUNCH: every
   status line on this page is deliberate.

   The page reads as an ad (the owner's brief, 2026-10-19): the
   claim, the cost, the mistakes it removes, then four features
   shown working with screens from the real app, and the Night
   Shift as the finale. "Own night + own ink": Clavis's theme
   (slate nights, ivory paper, amber drawing; app/globals.css,
   "Product themes"), and Horizons wherever a night meets a day.

     hero   NIGHT   the claim: one system for the whole hotel
     01     paper   costs keep climbing; automation where needed
     02     bone    fewer mistakes, by design (struck habits, inked fixes)
     03     NIGHT   WhatsApp: a drawn chat in front of the real
                    housekeeping board
     04     paper   room QR: a drawn card and phone, the real F&B orders
     05     bone    the dashboard: a frozen spreadsheet wiped away by
                    the scroll to reveal the real dashboard
     06     NIGHT   ID scan: a specimen passport read into the
                    check-in form and Form C
     07     NIGHT   the night shift (the pinned set piece;
                    _components/nightshift/)
     08     INK     early access
     row    INK     product row, then the site footer (sheet 09)

   Amber is Clavis's drawing colour on this page (lines, the lens,
   X-ray, guides, dimensions) and its product accent, spent sparingly.
   ───────────────────────────────────────────────────────────── */

/** This page opens on Clavis's night (--th-night, app/globals.css), so the
 *  browser chrome does too. The privacy policy keeps the layout's paper. */
export const viewport: Viewport = { themeColor: "#0B1120" };

export default function ClavisPage() {
  return (
    <MotionPrefs>
      <SmoothScroll />
      <ClavisNav />
      <main className="relative">
        <ClavisHero />
        <ClavisWhyNow />
        <ClavisFewerMistakes />
        <ClavisWhatsApp />
        <ClavisRoomQR />
        <ClavisDashboard />
        <ClavisIdScan />
        <NightShift />
        <ClavisEarlyAccess />
      </main>
      <ClavisProductRow />
      <Footer sheet="09 / 09" />
    </MotionPrefs>
  );
}
