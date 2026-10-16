"use client";

import { MotionConfig } from "framer-motion";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { CourtPlate } from "./_components/court/CourtPlate";
import { CourtsyHero } from "./_components/CourtsyHero";
import { CourtsyNav } from "./_components/CourtsyNav";
import { Download, Features, HowItWorks, ProductRow, Screens } from "./_components/Sections";

/* ─────────────────────────────────────────────────────────────
   Courtsy, on the plate system.

     hero      paper   claim + the home screen under a lens
     01 feat   bone    six features
     02 app    INK     the five screens (tap to expand)
     03 how    paper   create · plan · play · settle
     04 get    INK     waitlist + datasheet
     row       INK     product row, then the site footer

   Five plates, so the footer's title block reads sheet 05 / 05.
   Copy and facts live in _components/content.ts and are bounded
   by what this page and /courtsy/privacy already state.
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
      <Footer sheet="05 / 05" />
    </MotionConfig>
  );
}
