import Image from "next/image";
import type { ReactNode } from "react";

/** The App Store tile: the wordmark on white, at the system's 26% corner. */
export function AppIcon({
  size,
  echo = false,
}: {
  size: number;
  /** A below-the-fold copy of the hero's tile: see PhoneShot's `load`. */
  echo?: boolean;
}) {
  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{
        width: size,
        height: size,
        borderRadius: "26%",
        // The App Store tile is white: the product's own colour.
        background: "#FFFFFF",
        boxShadow:
          "0 16px 34px -6px color-mix(in srgb, var(--shadow-tint) 22%, transparent), 0 3px 8px color-mix(in srgb, var(--shadow-tint) 8%, transparent), 0 0 0 1px var(--tone-line-soft)",
      }}
    >
      <Image
        src="/apps/courtsy/icon.png"
        alt="Courtsy app icon"
        fill
        sizes={`${size}px`}
        loading="eager"
        fetchPriority={echo ? "low" : "auto"}
        className="object-cover"
        draggable={false}
      />
    </div>
  );
}

/** A hairline chip, as on /regia and /pico. `live` adds the pulsing dot. */
export function Chip({ children, live = false }: { children: ReactNode; live?: boolean }) {
  return (
    <span
      className="mono-label inline-flex items-center gap-2 px-3 py-1.5"
      style={{
        border: "1px solid var(--tone-line)",
        color: "var(--tone-fg-2)",
        fontSize: "0.58rem",
      }}
    >
      {live && (
        <span
          aria-hidden
          className="size-[5px] shrink-0 rounded-full"
          style={{ background: "var(--tone-fg)", animation: "blipPulse 2.6s ease-in-out infinite" }}
        />
      )}
      {children}
    </span>
  );
}
