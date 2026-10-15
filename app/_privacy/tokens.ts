import type { CSSProperties } from "react";

/**
 * Type and colour for the three privacy policies (/courtsy/privacy,
 * /clavis/privacy, /pico/privacy), written against the plate's tone variables
 * so the copy never hard-codes an ink value.
 *
 * The names match the per-page constants they replaced (bodyStyle,
 * captionStyle, subHeaderStyle), so the policy markup itself did not have to
 * change to adopt them. That matters here: these pages are legal copy, and
 * the presentation pass was required to leave every word of it untouched.
 */

const JAKARTA = "var(--font-jakarta), system-ui, sans-serif";

/**
 * A step between --tone-fg-2 (0.72) and --tone-fg-3 (0.52). The tone ladder
 * jumps straight from one to the other, and 0.52 measures under 4.5:1 on
 * paper, too faint for legal small print and for the labels the copy refers
 * back to ("Last updated", "Section 05"). Mixed from --tone-fg, so it still
 * follows whichever plate it lands on.
 */
export const MUTED = "color-mix(in srgb, var(--tone-fg) 62%, transparent)";

export const bodyStyle: CSSProperties = {
  fontSize: "1rem",
  lineHeight: 1.7,
  color: "var(--tone-fg-2)",
};

export const captionStyle: CSSProperties = {
  fontSize: "0.92rem",
  lineHeight: 1.65,
  color: MUTED,
};

export const subHeaderStyle: CSSProperties = {
  fontFamily: JAKARTA,
  fontSize: "1.05rem",
  fontWeight: 700,
  letterSpacing: "-0.005em",
  color: "var(--tone-fg)",
};

export const sectionHeaderStyle: CSSProperties = {
  fontFamily: JAKARTA,
  fontSize: "clamp(1.45rem, 2.3vw, 2.05rem)",
  fontWeight: 800,
  letterSpacing: "-0.025em",
  lineHeight: 1.12,
  color: "var(--tone-fg)",
};

/** Mono labels inside the copy: SECTION 01, CONTACT, BUNDLE ID, NIXE LABS. */
export const labelStyle: CSSProperties = { color: MUTED };

/** Inline links: ink, over a hairline that firms up on hover. */
export const linkClass =
  "border-b border-[color:var(--tone-fg-4)] transition-colors duration-300 hover:border-[color:var(--tone-fg)]";
export const linkStyle: CSSProperties = { color: "var(--tone-fg)" };

/** The key/value list a section closes on (CONTACT, BUNDLE ID, PLATFORM). */
export const metaListStyle: CSSProperties = {
  fontSize: "0.92rem",
  lineHeight: 1.65,
  color: "var(--tone-fg-2)",
};

/** Courtsy's pull-quote under its first table. */
export const quoteStyle: CSSProperties = {
  borderColor: "var(--tone-fg-4)",
  color: "var(--tone-fg-2)",
  fontStyle: "italic",
  fontSize: "0.98rem",
  lineHeight: 1.65,
};

/** A boxed note (the contact card, Pico's callouts). Square, like a drawn box. */
export const noteStyle: CSSProperties = {
  background: "var(--tone-fill)",
  border: "1px solid var(--tone-line)",
};

/** The short dash that bullets Pico's lists. */
export const dashStyle: CSSProperties = { background: "var(--tone-fg-4)" };

/** The hairline over a closing disclaimer. */
export const ruleStyle: CSSProperties = { borderColor: "var(--tone-line)" };
