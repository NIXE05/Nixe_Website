"use client";

import { MotionConfig } from "framer-motion";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { CourtPlate } from "./_components/court/CourtPlate";
import { CourtsyHero } from "./_components/CourtsyHero";
import { CourtsyNav } from "./_components/CourtsyNav";
import { Download, Features, HowItWorks, ProductRow, Screens } from "./_components/Sections";

/* ─────────────────────────────────────────────────────────────
   Courtsy, on the plate system, in its own night.

     hero      NIGHT  claim + the home screen under a lens, over a
                      badminton court plotted in luminous line
     01 feat   paper  six features
     02 court  NIGHT  the set piece: three courts to regulation at
                      one scale, then a match scored and its fee
                      split (pinned on md+)
     03 app    bone   the five screens (tap to expand)
     04 how    paper  create · plan · play · settle
     05 get    INK    waitlist + datasheet
     row       INK    product row, then the site footer

   Six plates, so the footer's title block reads sheet 06 / 06.
   Copy and facts live in _components/content.ts and are bounded
   by what this page and /courtsy/privacy already state; the
   courts' numbers are the governing bodies' (court/spec.ts).
   ───────────────────────────────────────────────────────────── */

export default function CourtsyPage() {
  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll />
      <CourtsyNav />
      <main className="relative">
        <CourtsyHero />
        <Features />
        <CourtPlate />
        <Screens />
        <HowItWorks />
        <Download />
      </main>
      <ProductRow />
      <Footer sheet="06 / 06" />
    </MotionConfig>
  );
}
