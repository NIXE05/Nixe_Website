"use client";

import { useState } from "react";

import { ClavisWordmark } from "../brand";
import { phoneLabel, teamUrl, type Director } from "./directors";
import type { QR } from "./qr";
import { Seal } from "./Seal";

/** Modules of light round the code, inside its tile (the card's dark ground is no quiet zone). */
const QUIET = 4;

/**
 * A director's visiting card, as printed: 85 × 55 mm, Clavis's ink, ivory and the close's gold. Its type is sized in
 * --u, a hundredth of the trim box (clavis.css, "A director's card"), so the same markup is a card on a phone and
 * 85 mm in print. The front's seal draws itself and its lines rise inside any [data-on], as on the board.
 */
export function CardFront({ d }: { d: Director }) {
  return (
    <div className="vc-face vc-front">
      <div className="vc-trim">
        <div className="vc-in">
          <Seal initials={d.initials} className="vc-seal" />
          <ClavisWordmark className="vc-mark" style={{ fontSize: "calc(var(--u) * 3.7)" }} />
          <div className="vc-who">
            <p className="vc-name ds-up">{d.name}</p>
            <p className="vc-role ds-up">{d.role}</p>
            <span className="vc-rule ds-up" />
            <p className="vc-lines ds-up">
              {d.phone && <span>{phoneLabel(d.phone)}</span>}
              {d.email && <span>{d.email}</span>}
              <span>nixe.in/clavis</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The back: Clavis, its line in the intro's hand, the partnership, and the QR code to this director's page. */
export function CardBack({ d, qr }: { d: Director; qr: QR }) {
  const url = teamUrl(d.slug).replace("https://", "");
  return (
    <div className="vc-face vc-back">
      <div className="vc-trim">
        <div className="vc-in">
          <div className="vc-side">
            <ClavisWordmark style={{ fontSize: "calc(var(--u) * 6.2)" }} />
            <p className="vc-tag">the key to running it all, intelligently.</p>
            <p className="vc-partner">A NIXE × AHG partnership</p>
            <p className="vc-url">{url}</p>
          </div>
          <svg className="vc-qr" viewBox={`${-QUIET} ${-QUIET} ${qr.n + QUIET * 2} ${qr.n + QUIET * 2}`} shapeRendering="crispEdges" role="img" aria-label={`QR code: ${url}`}>
            <rect x={-QUIET} y={-QUIET} width={qr.n + QUIET * 2} height={qr.n + QUIET * 2} fill="#F5F1E8" />
            <path d={qr.d} fill="#0F172A" />
          </svg>
        </div>
      </div>
    </div>
  );
}

/** The card on a director's page: the front, and a button that turns it over to the QR code, so someone without the
    paper card can scan it from the screen. */
export function VisitingCard({ d, qr }: { d: Director; qr: QR }) {
  const [turned, setTurned] = useState(false);
  return (
    <div className="vc" data-turned={turned || undefined}>
      <div className="vc-flip" aria-hidden>
        <CardFront d={d} />
        <CardBack d={d} qr={qr} />
      </div>
      <button type="button" className="vc-turn ds-up" onClick={() => setTurned((t) => !t)}>
        {turned ? "Show the front" : "Show the QR code"} <span aria-hidden>↻</span>
      </button>
    </div>
  );
}
