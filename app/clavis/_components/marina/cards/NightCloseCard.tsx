"use client";

import { useScript } from "../assistant/useScript";
import { NIGHT_CLOSE, formatINR, revpar, tonight } from "../hotel";
import { AppFrame, type CardProps } from "./parts";

/**
 * 02:00, the night audit: Clavis closes the day on its own at 2 am and
 * leaves the morning's numbers ready, in the dashboard's own words, then the
 * night summary's check: "Does it add up?" "It adds up."
 */
const M = tonight("morning");
const FACTS = [
  `${NIGHT_CLOSE.checkouts} checkouts processed`,
  `${formatINR(NIGHT_CLOSE.billed)} billed on departures`,
  `${NIGHT_CLOSE.noShows} no-show marked`,
  `Occupancy ${M.pct}% (${M.occupied}/${M.sellable})`,
  `ADR ${formatINR(NIGHT_CLOSE.adr)}`,
  `RevPAR ${formatINR(revpar())}`,
];

export function NightCloseCard({ active, reduced }: CardProps) {
  const { ms } = useScript(1800, active, reduced);
  return (
    <AppFrame title="Night summary" className="cd-close">
      <p className="cd-close-head">
        <span className="cd-moon" /> Night audit ran at {NIGHT_CLOSE.ranAt}
      </p>
      <ul className="cd-facts">
        {FACTS.map((f, i) => (
          <li key={f} data-on={ms >= 200 + i * 120 || undefined}>
            {f}
          </li>
        ))}
      </ul>
      <div className="cd-adds" data-on={ms >= 1200 || undefined}>
        <span>Does it add up?</span>
        <b>
          <span className="cd-tick">✓</span> It adds up.
        </b>
      </div>
    </AppFrame>
  );
}
