import type { Viewport } from "next";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { ClavisBook } from "./_components/BookPlate";
import { ClavisNav } from "./_components/ClavisNav";
import { ClavisIntro } from "./_components/intro/ClavisIntro";
import { CorridorStage } from "./_components/corridor/CorridorStage";
import { GATE_SCRIPT } from "./_components/intro/gate";
import { MotionPrefs } from "./_components/MotionPrefs";
import { ClavisEarlyAccess, ClavisFewerMistakes, ClavisModules, ClavisVersus } from "./_components/Plates";
import { ClavisProductRow } from "./_components/ProductRow";
import { ClavisSignOff } from "./_components/SignOff";
import { ClavisTry } from "./_components/Try";

/* ─────────────────────────────────────────────────────────────
   Clavis, the hotel operating system. PRE-LAUNCH: every status line on this
   page is deliberate.

   One world, native to the name (Clavis is Latin for "key") and to the
   trade: one night at a modern hotel, Clavis Hotel. The owner's brief
   (2026-10-19) asked for the wow of their portfolio (a dossier) and jyxdi
   (a sketchbook): one tactile world, a little physical story, an intro like
   NIXE's. Hotels already run modern software and key cards, so the page
   shows Clavis running a modern hotel, with no "old way". (A white model
   of the hotel, walked at eye level, replaced this night on 2026-11-14 and
   was taken back out the same day: the boss preferred this one. It is
   parked, unused, in _components/marina/.)

     intro  the wordmark draws itself, the amber dot lands, a hand writes
            "the key to running it all, intelligently.", "Open the door"
            (_components/intro/)
     night  NIGHT  one night at Clavis Hotel in three.js, its lobby and its
            third floor. The lobby's lights come up and the camera comes in
            off the street to the front desk; the scroll walks the night with
            Clavis running it, and at each beat light leaves something in the
            hotel and lands as the Clavis screen doing the work; at dawn the
            camera drops back to the desk and its monitor's light writes the
            wordmark (_components/corridor/)
     01     paper   what it runs: Clavis Assistant first (comes with the pilot),
                    then one row per desk in the owner's words, each on the
                    app's own screen for the visitor to work, then the ask
     02     bone    try it: four live demos (Try.tsx)
     03     paper   why switch: the usual setup against Clavis, row by row
     04     bone    fewer mistakes, by design
     05     INK     the pilot: the closing offer, with the demo beside it
     06     paper   book a demo: the calendar
            INK     the close: A NIXE × AHG partnership, and its four directors, signed (team/)
     row    INK     product row, then the site footer (sheet 08)

   Sound is synthesised (corridor/sound.ts) and off until the visitor turns it
   on. Amber is Clavis's drawing colour and accent.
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
        <ClavisModules />
        <ClavisTry />
        <ClavisVersus />
        <ClavisFewerMistakes />
        <ClavisEarlyAccess />
        <ClavisBook index="06" seams />
        <ClavisSignOff />
      </main>
      <ClavisProductRow />
      <Footer sheet="08 / 08" />
    </MotionPrefs>
  );
}
