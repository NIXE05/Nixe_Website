import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";

import { CONTACT_EMAIL } from "./content";
import { DemoBooking } from "./DemoBooking";
import { Horizon, HZ_PAD } from "@/components/Horizon";

/* Book a demo (id "book"): the calendar every "Book a Demo" button scrolls to. The booking itself runs on Nixe OS
   (lib/booking.ts); the old request dialog stays beside it for anyone who would rather write. /clavis/demo is this
   plate alone, the link to put in emails. On /clavis it sits between two ink plates (05 and the close), so it takes
   their horizons (`seams`): the glow under 05, and the sunrise again, as dusk, over the close. */
export function ClavisBook({ index, seams = false }: { index: string; seams?: boolean }) {
  return (
    <Plate id="book" tone="paper" index={index} style={seams ? { paddingTop: HZ_PAD, paddingBottom: HZ_PAD } : undefined}>
      {seams && (
        <>
          <Horizon edge="top" dark="ink" />
          <Horizon edge="bottom" dark="ink" kind="sun" />
        </>
      )}
      <PlateInner>
        <SectionHead
          index={index}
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
  );
}
