import type { Viewport } from "next";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { ClavisHero } from "./_components/ClavisHero";
import { ClavisNav } from "./_components/ClavisNav";
import { MotionPrefs } from "./_components/MotionPrefs";
import { NightShift } from "./_components/nightshift/NightShift";
import {
  ClavisEarlyAccess,
  ClavisFeatures,
  ClavisFinance,
  ClavisHowItWorks,
  ClavisPlatform,
  ClavisProductRow,
  ClavisTemplates,
  ClavisWhyNow,
} from "./_components/Plates";
import { ClavisShowcase } from "./_components/Showcase";

/* ─────────────────────────────────────────────────────────────
   Clavis, the AI-native hotel operating system. PRE-LAUNCH: every
   status line on this page ("Pre-launch", "Coming after launch",
   "before launch") is deliberate. Claims are limited to what this
   page and /clavis/privacy already state.

   "Own night + own ink": the page wears Clavis's theme (slate
   nights, ivory paper, amber drawing; app/globals.css, "Product
   themes") and opens on two dark set pieces before the reading
   plates:

     hero   NIGHT   the claim, and the dashboard as a lit instrument;
                    the LENS shows the pipeline under it
     01     paper   why now: labour costs, the thesis stated once
     02     NIGHT   the night shift: one night at an illustrative
                    hotel, scrubbed by the scroll (the signature
                    moment; _components/nightshift/)
     03     bone    what it does (channel sync is post-launch)
     04     paper   one system: modules tapped into one live core
     05     bone    finance & payroll ledgers
     06     INK     see it work: WhatsApp + the morning briefing
     07     paper   built for your property
     08     bone    how it works, measured: same day → the week
     09     INK     early access
     row    INK     product row, then the site footer (sheet 10)

   Amber is Clavis's drawing colour on this page (lines, the lens,
   X-ray, guides, dimensions) and still its product accent, spent
   sparingly as an accent: the wordmark dot, the status chip, the
   one highlight on 01. It is never a button or body copy.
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
        <NightShift />
        <ClavisFeatures />
        <ClavisPlatform />
        <ClavisFinance />
        <ClavisShowcase />
        <ClavisTemplates />
        <ClavisHowItWorks />
        <ClavisEarlyAccess />
      </main>
      <ClavisProductRow />
      <Footer sheet="10 / 10" />
    </MotionPrefs>
  );
}
