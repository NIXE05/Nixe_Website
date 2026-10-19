import type { Viewport } from "next";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { ClavisNav } from "./_components/ClavisNav";
import { MotionPrefs } from "./_components/MotionPrefs";
import { ClavisFilm } from "./_components/Film";
import { HotelStage } from "./_components/hotel/HotelStage";
import { ClavisEarlyAccess, ClavisFewerMistakes, ClavisProductRow, ClavisWhyNow } from "./_components/Plates";
import { ClavisTry } from "./_components/Try";

/* ─────────────────────────────────────────────────────────────
   Clavis, the AI-native hotel operating system. PRE-LAUNCH: every
   status line on this page is deliberate.

   An ad, Apple-style (the owner's brief, 2026-10-19): three set
   pieces, then short reading plates. Clavis's theme throughout
   (slate nights, ivory paper, amber drawing; app/globals.css,
   "Product themes"), and Horizons where a night meets a day.

     hotel  NIGHT   the opening: "Clavis." huge, then a 3D hotel drafts
                    itself in amber, inks in, and lives one day (Room
                    304's) to the 01:01 night audit (_components/hotel/)
     film   NIGHT   the product: one laptop pinned, the real app's
                    screens playing on it, a phone for WhatsApp (Film.tsx)
     01     paper   try it: four live demos (Try.tsx)
     02     bone    why now: costs keep climbing
     03     paper   fewer mistakes, by design
     04     INK     early access
     row    INK     product row, then the site footer (sheet 06)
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
        <HotelStage />
        <ClavisFilm />
        <ClavisTry />
        <ClavisWhyNow />
        <ClavisFewerMistakes />
        <ClavisEarlyAccess />
      </main>
      <ClavisProductRow />
      <Footer sheet="06 / 06" />
    </MotionPrefs>
  );
}
