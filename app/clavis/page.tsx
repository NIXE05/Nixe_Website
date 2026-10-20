import type { Viewport } from "next";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { ClavisNav } from "./_components/ClavisNav";
import { MotionPrefs } from "./_components/MotionPrefs";
import { CorridorStage } from "./_components/corridor/CorridorStage";
import { ClavisIntro } from "./_components/intro/ClavisIntro";
import { GATE_SCRIPT } from "./_components/intro/gate";
import { ClavisEarlyAccess, ClavisFewerMistakes, ClavisProductRow, ClavisVersus } from "./_components/Plates";
import { ClavisTry } from "./_components/Try";

/* ─────────────────────────────────────────────────────────────
   Clavis, the AI-native hotel operating system. PRE-LAUNCH: every
   status line on this page is deliberate.

   One world, native to the name (Clavis is Latin for "key") and to
   the trade: BEHIND EVERY DOOR, one night at a modern hotel. The
   owner's brief (2026-10-19) asked for the wow of their portfolio (a
   dossier) and jyxdi (a sketchbook): one tactile world, a little
   physical story, an intro like NIXE's. Hotels already run modern
   software and key cards (the owner's call, the same day), so the
   page shows Clavis running a modern hotel, with no "old way".

     intro  the wordmark draws itself, the amber dot lands, a hand
            writes "the key to running it all, intelligently.",
            "Open the door" (_components/intro/)
     night  NIGHT  one night at the Grand Marina in three.js, its lobby
            and its third floor. The lobby's lights come up and the
            camera comes in off the street to the front desk; the
            scroll walks the night with Clavis running it, and at
            each beat light leaves something in the hotel and lands
            as the Clavis screen doing the work; at dawn the camera
            drops back to the desk and its monitor's light writes the
            wordmark (_components/corridor/)
     01     paper   try it: four live demos (Try.tsx)
     02     bone    why switch: the usual setup against Clavis, row by row
     03     paper   fewer mistakes, by design
     04     INK     early access
     row    INK     product row, then the site footer (sheet 06)

   Sound is synthesised (corridor/sound.ts) and off until the visitor turns
   it on. Amber is Clavis's drawing colour and accent.
   ─────────────────────────────────────────────────────────────── */

/** This page opens on Clavis's night (--th-night, app/globals.css), so the
 *  browser chrome does too. The privacy policy keeps the layout's paper. */
export const viewport: Viewport = { themeColor: "#0A0807" };

export default function ClavisPage() {
  return (
    <MotionPrefs>
      {/* Marks a first visit for the intro before the first paint. */}
      <script dangerouslySetInnerHTML={{ __html: GATE_SCRIPT }} />
      <ClavisIntro />
      <SmoothScroll />
      <ClavisNav />
      <main className="relative">
        <CorridorStage />
        <ClavisTry />
        <ClavisVersus />
        <ClavisFewerMistakes />
        <ClavisEarlyAccess />
      </main>
      <ClavisProductRow />
      <Footer sheet="06 / 06" />
    </MotionPrefs>
  );
}
