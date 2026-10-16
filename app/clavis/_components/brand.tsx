import type { CSSProperties, ReactNode } from "react";

/**
 * Clavis brand amber, as the product's own UI uses it: inside the drawn
 * mockups it is the colour that marks AI output, so the mockups keep this
 * literal. On the page itself the same amber arrives through the theme:
 * `--th-accent` for the rare accent (the wordmark's dot, the status chip, the
 * one highlight on 01), and `--schem` for the drawing, which on /clavis is
 * amber too (app/globals.css, "Product themes"). Never a button, never body
 * copy.
 */
export const AMBER = "#F59E0B";

/** Amber dot + "Clavis". Reads its ink from the plate, so it inverts on ink. */
export function ClavisWordmark({
  size = 1.1,
  className,
  style,
}: {
  /** Type size in rem; the dot and the gap scale with it. */
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={`inline-flex select-none items-center ${className ?? ""}`}
      style={{ fontSize: `${size}rem`, gap: "0.42em", ...style }}
    >
      <span
        aria-hidden
        className="shrink-0 rounded-full"
        style={{ width: "0.5em", height: "0.5em", background: "var(--th-accent)" }}
      />
      <span
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontWeight: 800,
          letterSpacing: "-0.02em",
          lineHeight: 1,
          color: "var(--tone-fg)",
        }}
      >
        Clavis
      </span>
    </span>
  );
}

/**
 * The chips accept `drawing` so the hero's schematic can mirror them box for
 * box: same padding, same 1px border, only the skin changes.
 */
export function StatusChip({
  children,
  drawing = false,
}: {
  children: ReactNode;
  drawing?: boolean;
}) {
  return (
    <span
      className="mono-label inline-flex items-center gap-2 px-3 py-1.5"
      style={{
        border: drawing ? "1px dashed var(--schem-2)" : "1px solid var(--tone-line)",
        color: drawing ? "var(--schem)" : "var(--tone-fg-2)",
        fontSize: "0.58rem",
      }}
    >
      <span
        aria-hidden
        className="size-[6px] shrink-0 rounded-full"
        style={
          drawing
            ? { border: "1px solid var(--schem)" }
            : // Four beats, then still: a resting page schedules nothing.
              { background: "var(--th-accent)", animation: "blipPulse 2.6s ease-in-out 4" }
        }
      />
      {children}
    </span>
  );
}

export function Tag({ children, drawing = false }: { children: ReactNode; drawing?: boolean }) {
  return (
    <span
      className="mono-label inline-flex items-center px-3 py-1.5"
      style={{
        border: drawing ? "1px dashed var(--schem-2)" : "1px solid var(--tone-line)",
        color: drawing ? "var(--schem)" : "var(--tone-fg-3)",
        fontSize: "0.58rem",
      }}
    >
      {children}
    </span>
  );
}
