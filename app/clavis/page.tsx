import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";

import { ClavisHero } from "./_components/ClavisHero";
import { ClavisNav } from "./_components/ClavisNav";
import { MotionPrefs } from "./_components/MotionPrefs";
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

   Built on the plate system. Tones alternate, ink every few plates:

     hero   paper   claim + dashboard; the LENS shows the pipeline
     01     INK     why now: labour costs, the night-audit dial
     02     bone    what it does (channel sync is post-launch)
     03     paper   one system: modules tapped into one live core
     04     bone    finance & payroll ledgers
     05     INK     see it work: WhatsApp + the morning briefing
     06     paper   built for your property
     07     bone    how it works, measured: same day → the week
     08     INK     early access
     row    INK     product row, then the site footer (sheet 09)

   Amber (#F59E0B) is the product's accent and is spent sparingly:
   the wordmark dot, the status chip, one highlight on 01. Blue is
   the drawing layer only.
   ───────────────────────────────────────────────────────────── */

export default function ClavisPage() {
  return (
    <MotionPrefs>
      <SmoothScroll />
      <ClavisNav />
      <main className="relative">
        <ClavisHero />
        <ClavisWhyNow />
        <ClavisFeatures />
        <ClavisPlatform />
        <ClavisFinance />
        <ClavisShowcase />
        <ClavisTemplates />
        <ClavisHowItWorks />
        <ClavisEarlyAccess />
      </main>
      <ClavisProductRow />
      <Footer sheet="09 / 09" />
    </MotionPrefs>
  );
}
