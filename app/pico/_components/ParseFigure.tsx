"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/**
 * FIG. 02 · What Pico keeps from a bank text, drawn.
 *
 * The plate says it in words ("keeps the amount, the payee, the date and the
 * account's last digits, and lets the rest go"); this draws it on the app's
 * own sample message. Each part Pico reads is boxed and numbered where it
 * sits in the text, a balloon as on a drawing's parts list, and the list
 * below gives what each becomes. The reference number is struck through:
 * it is the part that is let go.
 *
 * It draws itself the first time it is mostly in view (pico.css, "FIG. 02");
 * without script or under reduced motion it is simply there, finished. It is
 * real text, so it reads in order without the drawing.
 *
 * Sources:
 *   public/apps/pico/capture-try.png, the app's Quick Capture "Try it"
 *     panel: the message word for word ("Sent Rs.340.00 from Kotak Bank AC
 *     X1234 to swiggy@ybl on 04-10-26.UPI Ref 627812345678") and what Pico
 *     reads from it (Amount ₹340.00, Paid to Swiggy, Account ending 1234,
 *     Paid with UPI).
 *   app/pico/page.tsx, plate 02: the date is kept too, and a bank message's
 *     reference number is not.
 */

type Part = { n: string; key: string; value: string };

const PARTS: Part[] = [
  { n: "1", key: "Amount", value: "₹340.00" },
  { n: "2", key: "Account", value: "ending 1234" },
  { n: "3", key: "Paid to", value: "Swiggy" },
  { n: "4", key: "Date", value: "04-10-26" },
  { n: "5", key: "Paid with", value: "UPI" },
];

function Tok({ n, i, cut, children }: { n: string; i: number; cut?: boolean; children: ReactNode }) {
  return (
    <span className={`pk-tok ${cut ? "is-cut" : ""}`} style={{ "--i": i } as CSSProperties}>
      <span className="pk-tok-n" aria-hidden>
        {n}
      </span>
      {children}
    </span>
  );
}

export function ParseFigure({ className }: { className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [armed, setArmed] = useState(false);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The server renders the finished figure. Arm the undrawn state only if
    // it will be played: not under reduced motion, and not when the figure
    // is already in view at mount.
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
    <figure ref={ref} className={`pk-parse ${armed ? "is-armed" : ""} ${on ? "is-on" : ""} ${className ?? ""}`}>
      <figcaption className="pk-parse-cap mono-label">
        <span className="pk-parse-fig">Fig. 02</span>
        <span>What Pico keeps from a bank text</span>
      </figcaption>

      <p className="pk-parse-msg">
        <span className="pk-parse-bubble" aria-hidden />
        Sent{" "}
        <Tok n="1" i={0}>
          Rs.340.00
        </Tok>{" "}
        from Kotak Bank AC{" "}
        <Tok n="2" i={1}>
          X1234
        </Tok>{" "}
        to{" "}
        <Tok n="3" i={2}>
          swiggy@ybl
        </Tok>{" "}
        on{" "}
        <Tok n="4" i={3}>
          04-10-26
        </Tok>
        .
        <Tok n="5" i={4}>
          UPI
        </Tok>{" "}
        <Tok n="✕" i={5} cut>
          Ref 627812345678
        </Tok>
      </p>

      <ol className="pk-parse-bom">
        {PARTS.map((p, i) => (
          <li key={p.n} style={{ "--i": i } as CSSProperties}>
            <span className="pk-parse-n" aria-hidden>
              {p.n}
            </span>
            <span className="pk-parse-key mono-label">{p.key}</span>
            <span className="pk-parse-val">{p.value}</span>
          </li>
        ))}
        <li className="is-cut" style={{ "--i": 5 } as CSSProperties}>
          <span className="pk-parse-n" aria-hidden>
            ✕
          </span>
          <span className="pk-parse-key mono-label">Reference</span>
          <span className="pk-parse-val">Let go</span>
        </li>
      </ol>

      <p className="pk-parse-note mono-label">The app&rsquo;s own sample, from Try it in Quick Capture</p>
    </figure>
  );
}
