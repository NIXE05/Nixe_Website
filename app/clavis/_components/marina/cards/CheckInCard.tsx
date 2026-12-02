"use client";

import { useScript } from "../assistant/useScript";
import { storyOf } from "../hotel";
import { AppFrame, type CardProps } from "./parts";

/**
 * 00:40, the front desk: one scan of the guest's ID fills the check-in, and
 * the passport details go onto Form C. The passport is ICAO Doc 9303's public
 * specimen (the fictional state of Utopia), the same one the page's Try demo
 * scans, because a real guest's ID never goes on a website. The room is the
 * one ready for the arrival on the floor the night happens on.
 */
const FIELDS = [
  { label: "Surname", value: "ERIKSSON", at: 900 },
  { label: "Given names", value: "ANNA MARIA", at: 1250 },
  { label: "Nationality", value: "UTOPIAN", at: 1600 },
  { label: "Room", value: null, at: 1950 },
  { label: "Nights", value: "2", at: 2300 },
] as const;
const FORM_C_AT = 2800;
const TOTAL = 3200;

export function CheckInCard({ active, reduced, floor }: CardProps) {
  const { ms } = useScript(TOTAL, active, reduced);
  const room = storyOf(floor).arrival;
  return (
    <AppFrame title={`Check in · Room ${room}`} className="cd-checkin">
      <div className="cd-scan">
        <div className="cd-passport" data-scanning={(active && ms < 900) || undefined}>
          <span className="cd-pp-state">UTOPIA</span>
          <span className="cd-pp-photo" />
          <span className="cd-pp-lines">
            <i />
            <i />
            <i />
          </span>
          <span className="cd-pp-mrz">P&lt;UTOERIKSSON&lt;&lt;ANNA&lt;MARIA&lt;&lt;&lt;</span>
          <span className="cd-scanline" />
        </div>
        <p className="cd-scan-note">{ms >= 900 ? "Read from the scan" : "Scanning the ID…"}</p>
      </div>
      <dl className="cd-fields">
        {FIELDS.map((f) => (
          <div key={f.label} data-on={ms >= f.at || undefined}>
            <dt>{f.label}</dt>
            <dd>
              <span>{f.value ?? room}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="cd-formc" data-on={ms >= FORM_C_AT || undefined}>
        <span className="cd-tick">✓</span> Form C · passport details added
      </p>
    </AppFrame>
  );
}
