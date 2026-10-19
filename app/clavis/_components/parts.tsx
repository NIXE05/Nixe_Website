"use client";

import type { ReactNode } from "react";

import { AMBER } from "./brand";

/* ─────────────────────────────────────────────────────────────
   Drawn parts shared by the film (Film.tsx) and the demos
   (Try.tsx): what a screenshot can't show. The WhatsApp chrome keeps
   WhatsApp's colours and the app's mockups keep the app's, because
   they depict them.

   Sources: the specimen passport is ICAO Doc 9303's public specimen
   (Utopia, a fictional state); a real guest's ID never goes on a
   website.
   ───────────────────────────────────────────────────────────── */

export const JAKARTA = "var(--font-jakarta), system-ui, sans-serif";
export const MONO = "var(--font-jetbrains), ui-monospace, monospace";

/** Real screens on light plates: theme-tinted depth, no hairline. */
export const SHOT_LIGHT =
  "0 1px 2px color-mix(in srgb, var(--shadow-tint) 6%, transparent), 0 14px 34px color-mix(in srgb, var(--shadow-tint) 10%, transparent), 0 46px 100px -24px color-mix(in srgb, var(--shadow-tint) 20%, transparent)";
/** On night a drop shadow vanishes, so the frame gets a ring and a deep falloff. */
export const SHOT_DARK =
  "0 0 0 1px var(--tone-line), 0 44px 110px -30px color-mix(in srgb, var(--shadow-tint) 85%, transparent), 0 14px 34px -16px color-mix(in srgb, var(--shadow-tint) 70%, transparent)";

/** "From the app" for a real capture, "Illustrative" for a drawing. */
export function Caption({ kind, children, className }: { kind: "app" | "drawn"; children?: ReactNode; className?: string }) {
  return (
    <span className={`mono-label flex items-center gap-2 ${className ?? ""}`} style={{ color: "var(--tone-fg-3)", fontSize: "0.56rem" }}>
      <span
        aria-hidden
        className="inline-block size-[6px] rounded-full"
        style={kind === "app" ? { background: "var(--th-accent)" } : { border: "1px dashed var(--schem)" }}
      />
      {kind === "app" ? "From the app" : "Illustrative"}
      {children ? <span style={{ color: "var(--tone-fg-4)" }}>· {children}</span> : null}
    </span>
  );
}

/* ── WhatsApp ─────────────────────────────────────────────── */

export function WaHeader({ title = "Grand Marina · Front desk" }: { title?: string }) {
  return (
    <div className="flex items-center gap-3 px-4" style={{ height: 56, background: "#075E54", flex: "none" }}>
      <div className="flex shrink-0 items-center justify-center" style={{ width: 34, height: 34, borderRadius: "50%", background: "#FFFFFF" }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: AMBER }} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate" style={{ color: "#FFFFFF", fontWeight: 600, fontSize: "0.86rem", lineHeight: 1.2 }}>
          {title}
        </div>
        <div style={{ color: "rgba(255,255,255,0.72)", fontSize: "0.68rem" }}>online</div>
      </div>
    </div>
  );
}

export function Bubble({ side, time, children }: { side: "in" | "out"; time?: string; children: ReactNode }) {
  const out = side === "out";
  return (
    <div
      style={{
        alignSelf: out ? "flex-end" : "flex-start",
        maxWidth: "84%",
        background: out ? "#DCF8C6" : "#FFFFFF",
        borderRadius: 10,
        borderTopRightRadius: out ? 2 : 10,
        borderTopLeftRadius: out ? 10 : 2,
        padding: "7px 10px 5px",
        fontSize: "0.84rem",
        lineHeight: 1.42,
        color: "#0F172A",
        boxShadow: "0 1px 1px rgba(10,10,10,0.08)",
      }}
    >
      {children}
      {time ? (
        <span className="block text-right" style={{ fontSize: "0.6rem", marginTop: 2, color: "rgba(15,23,42,0.45)" }}>
          {time}
          {out ? " ✓✓" : ""}
        </span>
      ) : null}
    </div>
  );
}

export function TicketChip({ children, done }: { children: ReactNode; done?: boolean }) {
  return (
    <div
      className="mono-label flex items-center gap-2 self-center px-3 py-1.5"
      style={{
        fontSize: "0.52rem",
        borderRadius: 999,
        background: done ? "rgba(15,23,42,0.06)" : "#FFF7E6",
        border: `1px solid ${done ? "rgba(15,23,42,0.12)" : "rgba(245,158,11,0.45)"}`,
        color: done ? "rgba(15,23,42,0.6)" : "#92400E",
      }}
    >
      <span aria-hidden className="size-[6px] rounded-full" style={{ background: done ? "#16A34A" : AMBER }} />
      {children}
    </div>
  );
}

/* ── The specimen passport ────────────────────────────────── */

export const MRZ = ["P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<", "L898902C36UTO7408122F1204159ZE184226B<<<<<10"];

export const PASSPORT_FIELDS: [string, string][] = [
  ["Surname", "ERIKSSON"],
  ["Given names", "ANNA MARIA"],
  ["Nationality", "UTOPIAN"],
  ["Date of birth", "12 AUG 74"],
  ["Sex", "F"],
  ["Passport no.", "L898902C3"],
];

export const FORM_FIELDS: [string, string][] = [
  ["Guest name", "Anna Maria Eriksson"],
  ["Date of birth", "12 Aug 1974"],
  ["Sex", "Female"],
  ["Nationality", "Utopian (UTO)"],
  ["ID document", "Passport · L898902C3"],
];

export function SpecimenPassport({ beam, className }: { beam?: ReactNode; className?: string }) {
  return (
    <div
      className={`relative w-full overflow-hidden ${className ?? ""}`}
      style={{
        aspectRatio: "125 / 88",
        borderRadius: 14,
        background: "repeating-radial-gradient(circle at 30% 120%, #F4F1E8 0 6px, #EFEBDF 6px 7px)",
        color: "#1F2A44",
      }}
    >
      <div className="flex items-center justify-between px-[5%] pt-[4%]">
        <span className="mono-label" style={{ fontSize: "clamp(0.42rem, 0.8vw, 0.56rem)", color: "#3B4A6B" }}>
          Passport · Utopia
        </span>
        <span className="mono-label" style={{ fontSize: "clamp(0.42rem, 0.8vw, 0.56rem)", color: "#3B4A6B" }}>
          Type P · UTO
        </span>
      </div>
      <div className="grid grid-cols-[30%_1fr] gap-[5%] px-[5%] pt-[4%]">
        <div className="relative" style={{ aspectRatio: "3 / 4", borderRadius: 6, background: "#D9D4C6", overflow: "hidden" }}>
          <svg viewBox="0 0 30 40" className="absolute inset-0 h-full w-full" aria-hidden>
            <circle cx="15" cy="15" r="7" fill="#B9B2A1" />
            <path d="M3 40c1-9 6-13 12-13s11 4 12 13z" fill="#B9B2A1" />
          </svg>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-[6%]" style={{ fontSize: "clamp(0.48rem, 0.95vw, 0.7rem)" }}>
          {PASSPORT_FIELDS.map(([k, v]) => (
            <div key={k}>
              <div style={{ fontSize: "0.85em", color: "#6B7590" }}>{k}</div>
              <div style={{ fontWeight: 700, letterSpacing: "0.02em" }}>{v}</div>
            </div>
          ))}
        </div>
      </div>
      <div
        className="absolute inset-x-[5%] bottom-[6%]"
        style={{ fontFamily: MONO, fontSize: "clamp(0.4rem, 0.86vw, 0.66rem)", letterSpacing: "0.06em", lineHeight: 1.5 }}
      >
        {MRZ.map((l) => (
          <div key={l} className="truncate">
            {l}
          </div>
        ))}
      </div>
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 select-none"
        style={{
          transform: "translate(-50%, -50%) rotate(-18deg)",
          fontFamily: JAKARTA,
          fontWeight: 800,
          fontSize: "clamp(1.6rem, 4.4vw, 3.2rem)",
          letterSpacing: "0.12em",
          color: "rgba(180, 83, 9, 0.16)",
        }}
      >
        SPECIMEN
      </span>
      {beam}
    </div>
  );
}

/* ── The spreadsheet that has stopped responding ──────────── */

export function Spreadsheet() {
  const cols = ["", "A", "B", "C", "D", "E", "F"];
  const head = ["", "Room", "Guest", "In", "Out", "Rate", "Paid?"];
  const rows = [
    ["101", "R. Kumar", "14/10", "16/10", "3700", "yes"],
    ["102", "", "15/10", "", "=C3*1.18", "#VALUE!"],
    ["103", "walk-in??", "15/10", "17/10", "3,700", "ask Ravi"],
    ["104", "S. Iyer", "16/10", "16/10", "#REF!", "no"],
    ["105", "", "", "", "", ""],
    ["106", "Mehta family", "17/10", "19/10", "=VLOOKUP(B7,", "#N/A"],
    ["107", "R. Kumar", "17/10", "18/10", "3700", "?"],
    ["108", "", "18/10", "", "", "see register"],
    ["109", "corporate", "18/10", "21/10", "3200", "#N/A"],
    ["110", "", "", "", "", ""],
  ];
  return (
    <div className="absolute inset-0 flex flex-col" style={{ background: "#FFFFFF", fontFamily: MONO }}>
      <div className="flex items-center gap-2 px-4" style={{ height: "7%", minHeight: 26, background: "#E9E9E9", borderBottom: "1px solid #CFCFCF" }}>
        <span className="truncate" style={{ fontSize: "clamp(0.5rem, 0.95vw, 0.75rem)", color: "#444" }}>
          rooms_FINAL_v3 (2).xlsx <span style={{ color: "#999" }}>(Not Responding)</span>
        </span>
        <span className="ml-auto inline-block size-3 animate-spin rounded-full" style={{ border: "2px solid #BBB", borderTopColor: "transparent" }} />
      </div>
      <div className="grid flex-1" style={{ gridTemplateColumns: "6% 10% 22% 13% 13% 18% 18%", gridAutoRows: "1fr" }}>
        {[cols, head, ...rows.map((r, i) => [String(i + 3), ...r])].flatMap((r, ri) =>
          r.map((c, ci) => (
            <span
              key={`${ri}-${ci}`}
              className="truncate px-1.5"
              style={{
                display: "flex",
                alignItems: "center",
                fontSize: "clamp(0.42rem, 0.82vw, 0.68rem)",
                borderRight: "1px solid #E1E1E1",
                borderBottom: "1px solid #E1E1E1",
                background: ri === 0 || ci === 0 ? "#F3F3F3" : ri === 1 ? "#FAFAFA" : "#FFFFFF",
                color: /#|\?/.test(c) ? "#C2410C" : ri === 0 || ci === 0 ? "#888" : "#333",
                fontWeight: ri === 1 ? 700 : 400,
              }}
            >
              {ri === 0 ? cols[ci] : c}
            </span>
          )),
        )}
      </div>
    </div>
  );
}
