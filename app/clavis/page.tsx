import type { Viewport } from "next";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { ClavisNav } from "./_components/ClavisNav";
import { MotionPrefs } from "./_components/MotionPrefs";
import { DeskStage } from "./_components/desk/DeskStage";
import { ClavisIntro } from "./_components/intro/ClavisIntro";
import { GATE_SCRIPT } from "./_components/intro/gate";
import { ClavisEarlyAccess, ClavisFewerMistakes, ClavisProductRow, ClavisWhyNow } from "./_components/Plates";
import { ClavisTry } from "./_components/Try";

/* ─────────────────────────────────────────────────────────────
   Clavis, the AI-native hotel operating system. PRE-LAUNCH: every
   status line on this page is deliberate.

   One world, native to the name (Clavis is Latin for "key") and to
   the trade: THE NIGHT DESK. The owner's brief (2026-10-19) asked for
   the wow of their portfolio (a dossier) and jyxdi (a sketchbook):
   one tactile world, a little physical story, an intro like NIXE's.

     intro  the wordmark draws itself, the amber dot lands, a hand
            writes "the key to running it all", "Open the front desk"
            (_components/intro/)
     desk   NIGHT  a hotel's front desk at night in three.js; each old
            habit on it lifts off and turns into its Clavis screen,
            and the night audit shuts the register (_components/desk/)
     01     paper   try it: four live demos (Try.tsx)
     02     bone    why now: costs keep climbing
     03     paper   fewer mistakes, by design
     04     INK     early access
     row    INK     product row, then the site footer (sheet 06)

   Sound is synthesised (desk/sound.ts) and off until the visitor turns
   it on. Amber is Clavis's drawing colour and accent.
   ─────────────────────────────────────────────────────────────── */

/** This page opens on Clavis's night (--th-night, app/globals.css), so the
 *  browser chrome does too. The privacy policy keeps the layout's paper. */
export const viewport: Viewport = { themeColor: "#0B1120" };

export default function ClavisPage() {
  return (
    <MotionPrefs>
      {/* Marks a first visit for the intro before the first paint. */}
      <script dangerouslySetInnerHTML={{ __html: GATE_SCRIPT }} />
      <ClavisIntro />
      <SmoothScroll />
      <ClavisNav />
      <main className="relative">
        <DeskStage />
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
