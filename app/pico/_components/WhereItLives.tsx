"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { CloudGlyph, DbGlyph, ServerNone } from "./PicoHeroSchematic";

/**
 * FIG. 05 · Where the books live, plate 06's claim drawn as a system.
 *
 * "Private by architecture" is a claim about an architecture, so the plate
 * draws it, the way NIXE draws every system: this iPhone at the hub, where
 * the books are and where every message and receipt is read; a mirror to
 * the person's own iCloud; one JSON file they can take whenever they like;
 * and a NIXE Labs server that does not exist, its link drawn dashed, broken,
 * and its name struck through. Plotted in once the figure is mostly in view
 * (pico.css, "FIG. 05"); without script or under reduced motion it is
 * simply there, finished. Every word is real text, in reading order.
 *
 * Deliberately NOT drawn: the app's read-only requests (the exchange-rate
 * table, Apple Maps, the two links). A drawing of the data's paths that
 * listed some requests would read as the complete list; the footnote points
 * to the policy, which lists each one (CLAUDE.md, /pico).
 *
 * Sources:
 *   app/pico/page.tsx, plate 06: "There is no Pico account"; "Your books
 *     live on your device. If you are signed into iCloud they also mirror to
 *     your own private CloudKit database. That is Apple's infrastructure,
 *     sitting under your Apple Account, and we cannot read it. We run no
 *     servers for this app."; "Every request the app makes only reads";
 *     "No request the app makes carries a body"; "Bank texts, Apple Pay
 *     details and receipts are understood on the device"; "One JSON file
 *     with everything in it, whenever you want it, without asking us";
 *     "iCloud copies deletions too"; "the privacy policy says exactly where
 *     it is not".
 *   app/pico/page.tsx, module 06: the export holds "every ledger, account,
 *     transaction, budget, rule, goal, holding and rate".
 *   app/pico/privacy/page.tsx, iCloud sync: NIXE Labs "cannot read it, list
 *     it, or recover it".
 */

function Ticks() {
  return (
    <>
      <span className="pk-arch-tick pk-arch-tick-tl" aria-hidden />
      <span className="pk-arch-tick pk-arch-tick-br" aria-hidden />
    </>
  );
}

function Node({
  n,
  title,
  lines,
  icon,
  via,
  className,
  struck,
}: {
  n: string;
  title: string;
  lines: string[];
  icon: ReactNode;
  /** How it is linked to the phone, said in words where the drawing has
   *  no room for the link (narrow screens). */
  via: string;
  className: string;
  struck?: boolean;
}) {
  return (
    <div className={`pk-arch-node ${className}`}>
      <Ticks />
      <div className="pk-arch-via mono-label">{via}</div>
      <div className="pk-arch-title mono-label">
        <span className="pk-arch-icon" aria-hidden>
          {icon}
        </span>
        <span className="pk-arch-n" aria-hidden>
          {n}
        </span>
        <span className={struck ? "pk-arch-struck" : undefined}>{title}</span>
      </div>
      {lines.map((l) => (
        <div key={l} className="pk-arch-line mono-label">
          {l}
        </div>
      ))}
    </div>
  );
}

/** A link from the phone: a line with what travels along it above, and
 *  what is true of it below. `none` breaks it with a cross. */
function Link({
  kind,
  above,
  below,
  className,
}: {
  kind: "mirror" | "none" | "export";
  above: string;
  below: string;
  className: string;
}) {
  return (
    <div className={`pk-arch-link is-${kind} ${className}`} aria-hidden>
      <span className="pk-arch-above mono-label">{above}</span>
      <span className="pk-arch-rule">
        <span className="pk-arch-stroke" />
        {kind === "none" ? <span className="pk-arch-cross">✕</span> : <span className="pk-arch-arrow" />}
      </span>
      <span className="pk-arch-below mono-label">{below}</span>
    </div>
  );
}

function JsonGlyph() {
  return (
    <svg width="14" height="17" viewBox="0 0 14 17" fill="none" stroke="var(--schem)" style={{ overflow: "visible", flexShrink: 0 }}>
      <path d="M0.5 0.5H9.5L13.5 4.5V16.5H0.5Z" />
      <path d="M9.5 0.5V4.5H13.5" />
      <path d="M5.4 7.6C4.3 7.6 4.3 8.4 4.3 9.2C4.3 10 3.8 10.4 3.2 10.4C3.8 10.4 4.3 10.8 4.3 11.6C4.3 12.4 4.3 13.2 5.4 13.2M8.6 7.6C9.7 7.6 9.7 8.4 9.7 9.2C9.7 10 10.2 10.4 10.8 10.4C10.2 10.4 9.7 10.8 9.7 11.6C9.7 12.4 9.7 13.2 8.6 13.2" />
    </svg>
  );
}

/** The hub: the phone, drawn, with the books in it. */
function Phone() {
  return (
    <div className="pk-arch-phone">
      <svg className="pk-arch-outline" viewBox="0 0 100 217" preserveAspectRatio="none" aria-hidden>
        <rect x="0.5" y="0.5" width="99" height="216" rx="14" ry="14" pathLength={1} />
      </svg>
      <span className="pk-arch-island" aria-hidden />
      <div className="pk-arch-phone-in">
        <span className="pk-arch-db" aria-hidden>
          <DbGlyph size={2.2} />
        </span>
        <div className="pk-arch-title mono-label">
          <span className="pk-arch-n" aria-hidden>
            01
          </span>
          Your books
        </div>
        <div className="pk-arch-line mono-label">On this iPhone</div>
        <div className="pk-arch-line mono-label">No account</div>
        <span className="pk-arch-rows" aria-hidden>
          <span />
          <span />
          <span />
        </span>
        <div className="pk-arch-read mono-label">
          <span>Read here</span>
          <span>Bank texts</span>
          <span>Apple Pay</span>
          <span>Receipts</span>
        </div>
      </div>
    </div>
  );
}

export function WhereItLives({ className }: { className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [armed, setArmed] = useState(false);
  const [on, setOn] = useState(false);

  // The server renders the finished figure; arm the undrawn state only when
  // it will be played (FIG. 02 and FIG. 03 do the same).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;
    setArmed(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].intersectionRatio >= 0.5) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: [0, 0.5] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <figure ref={ref} className={`pk-arch ${armed ? "is-armed" : ""} ${on ? "is-on" : ""} ${className ?? ""}`}>
      <figcaption className="pk-arch-cap mono-label">
        <span className="pk-arch-fig">Fig. 05</span>
        <span>Where the books live</span>
      </figcaption>

      <div className="pk-arch-grid">
        <Node
          n="04"
          title="One JSON file"
          lines={["Every ledger, account, entry", "Yours to keep"]}
          icon={<JsonGlyph />}
          via="Exported whenever you want, without asking us"
          className="pk-arch-json"
        />
        <Link kind="export" above="Export · whenever you want" below="Without asking us" className="pk-arch-l-export" />
        <Phone />
        <Link kind="mirror" above="Mirror · if you are signed in" below="Copies deletions too" className="pk-arch-l-mirror" />
        <Link kind="none" above="Nothing is sent" below="No request carries a body" className="pk-arch-l-none" />
        <Node
          n="02"
          title="Your iCloud"
          lines={["Private CloudKit database", "Under your Apple Account", "We cannot read it"]}
          icon={<CloudGlyph size={1.5} />}
          via="Mirrored from this iPhone, if you are signed in"
          className="pk-arch-cloud"
        />
        <Node
          n="03"
          title="NIXE Labs server"
          lines={["None for this app", "We never receive any of it"]}
          icon={<ServerNone size={1.4} />}
          via="Nothing is sent: no request carries a body"
          className="pk-arch-nixe"
          struck
        />
      </div>

      <p className="pk-arch-foot mono-label">
        Every request the app makes only reads · The privacy policy lists each one
      </p>
    </figure>
  );
}
