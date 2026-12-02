import Link from "next/link";

import { PlateInner } from "@/components/Plate";

import { ClavisWordmark } from "./brand";

/* ─── Product row: a slim ink band above the site footer ───────────────
   On its own, not in Plates.tsx: a director's page (/clavis/team/<slug>) ends on it too, and importing it from
   Plates.tsx made that page load the desks, their scenes and desks.css (about 80 KB). */

export function ClavisProductRow() {
  return (
    <div data-tone="ink" className="plate plate-ink relative">
      <PlateInner>
        <div
          className="flex flex-col items-center justify-between gap-6 py-10 md:flex-row"
          style={{ borderTop: "1px solid var(--tone-line)" }}
        >
          <ClavisWordmark size={1.15} />
          <span className="mono-label text-center" style={{ color: "var(--tone-fg-3)" }}>
            A NIXE product · Hotel operating system
          </span>
          <div className="flex items-center gap-6">
            <Link
              href="/clavis/privacy"
              className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
              style={{ color: "var(--tone-fg-3)" }}
            >
              Privacy
            </Link>
            <Link
              href="/"
              className="mono-label no-underline transition-opacity duration-200 hover:opacity-60"
              style={{ color: "var(--tone-fg-3)" }}
            >
              ← Back to NIXE
            </Link>
          </div>
        </div>
      </PlateInner>
    </div>
  );
}
