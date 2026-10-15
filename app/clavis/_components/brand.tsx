import type { CSSProperties, ReactNode } from "react";

/**
 * Clavis brand amber. The PRODUCT accent, so it is spent sparingly: the
 * wordmark's dot, the status chip, one highlight. It is never the drawing
 * colour (that stays blueprint blue, var(--schem)), and inside the mockups it
 * is the product's own colour for marking AI output.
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
        style={{ width: "0.5em", height: "0.5em", background: AMBER }}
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
            : { background: AMBER, animation: "blipPulse 2.6s ease-in-out infinite" }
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
