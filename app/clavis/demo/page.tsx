import type { Metadata } from "next";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Footer } from "@/components/Footer";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";

import { ClavisNav } from "../_components/ClavisNav";
import { CONTACT_EMAIL } from "../_components/content";
import { DemoBooking } from "./DemoBooking";

export const metadata: Metadata = {
  title: "Book a Clavis demo · NIXE",
  description: "Pick a time for a Clavis demo on a working hotel, from the front desk to the accounts. The Google Meet invite arrives straight away.",
  alternates: { canonical: "https://nixe.in/clavis/demo" },
};

/* /clavis/demo: the page every "Book a Demo" on /clavis opens. The booking
   itself runs on Nixe OS (lib/booking.ts); the old request dialog stays as the
   second way in, for anyone who would rather write. */
export default function ClavisDemoPage() {
  return (
    <>
      <ClavisNav />
      <main className="relative">
        <Plate id="book" tone="paper" index="01">
          <PlateInner>
            <SectionHead
              index="01"
              label="Book a demo"
              headline={["See it run", "a hotel."]}
              kicker="We walk you through Clavis on a working hotel, from the front desk to the accounts, and answer your questions. Pick a time; the Google Meet invite arrives straight away."
              className="mb-10 md:mb-14"
            />
            <DemoBooking />
            <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-8" style={{ borderColor: "var(--tone-line)" }}>
              <p className="m-0" style={{ color: "var(--tone-fg-2)" }}>
                Rather write to us first?
              </p>
              <ClavisWaitlistButton variant="outline">Send us a request</ClavisWaitlistButton>
              <a href={`mailto:${CONTACT_EMAIL}`} className="mono-label no-underline transition-opacity duration-200 hover:opacity-60" style={{ color: "var(--tone-fg-3)" }}>
                Or {CONTACT_EMAIL}
              </a>
            </div>
          </PlateInner>
        </Plate>
      </main>
      <Footer sheet="02 / 02" />
    </>
  );
}
