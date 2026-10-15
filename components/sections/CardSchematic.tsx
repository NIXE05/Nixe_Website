"use client";

import { motion } from "framer-motion";
import type { CSSProperties } from "react";

/**
 * What a Work card's lens sees: the card's own visual as a drawing (the app
 * icon's keyline construction, or the browser window in outline), annotated
 * with how the product is actually built.
 *
 * Every label here is checked against the product pages and policies, not
 * written from memory:
 *   Courtsy  Supabase auth/realtime/storage and no analytics SDKs (/courtsy/privacy),
 *            iOS 26+ (/courtsy). Its UI framework is not stated anywhere, so not here.
 *   Regia    Vue 3 · Supabase · Postgres, itemised bills, PDF export (/regia).
 *   Pico     SwiftUI and CloudKit (/pico), widgets and the RealityKit globe
 *            (CLAUDE.md). Live FX is deliberately NOT sold as a feature, so it
 *            is not on the card either.
 *   Clavis   WhatsApp guest comms, multi-tenant (/clavis), Supabase and
 *            Razorpay (/clavis/privacy).
 *
 * LAYOUT CONTRACT: the icon box and the browser window must match
 * FeaturedProjects' VisualPlaceholder exactly (sizes, centring, and the hover
 * lift), or the drawing will not sit under the thing it describes.
 */

type AppPlan = { kind: "app"; left: string[]; right: string[]; spec: string };
type BrowserPlan = { kind: "browser"; flow: string[]; stack: string; spec: string };

export const CARD_PLANS: Record<string, AppPlan | BrowserPlan> = {
  courtsy: {
    kind: "app",
    left: ["iOS 26+", "Live scoring"],
    right: ["Supabase · Auth", "Realtime · Storage", "No analytics SDKs"],
    spec: "Icon · R 26%",
  },
  regia: {
    kind: "browser",
    flow: ["Booking", "Advance", "Itemised bill", "PDF"],
    stack: "Vue 3 · Supabase · Postgres",
    spec: "Live in production",
  },
  pico: {
    kind: "app",
    left: ["SwiftUI", "WidgetKit"],
    right: ["CloudKit · your private DB", "RealityKit globe", "No NIXE server"],
    spec: "iPhone · Icon · R 26%",
  },
  clavis: {
    kind: "browser",
    flow: ["Guest", "WhatsApp", "PMS", "Billing"],
    stack: "Supabase · Razorpay · Multi-tenant",
    spec: "In private development",
  },
};

const EASE = [0.22, 1, 0.36, 1] as const;
const ROWS = [0.3, 0.5, 0.7];

function Callout({
  side,
  text,
  row,
}: {
  side: "left" | "right";
  text: string;
  row: number;
}) {
  const style: CSSProperties = {
    position: "absolute",
    top: `${row * 100}%`,
    transform: "translateY(-50%)",
    width: "27%",
    textAlign: side === "left" ? "right" : "left",
    [side]: "4%",
  };
  return (
    <span className="schem-label leading-snug" style={style}>
      {text}
    </span>
  );
}

function Keylines() {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      className="absolute inset-0 h-full w-full"
      style={{ overflow: "visible" }}
    >
      <g stroke="var(--schem-3)" vectorEffect="non-scaling-stroke">
        <circle cx="50" cy="50" r="40" vectorEffect="non-scaling-stroke" />
        <circle cx="50" cy="50" r="24" vectorEffect="non-scaling-stroke" />
        <rect x="14" y="14" width="72" height="72" vectorEffect="non-scaling-stroke" />
        <path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

export function CardSchematic({
  id,
  name,
  url,
  index,
  hovered,
}: {
  id: string;
  name: string;
  url?: string;
  index: number;
  hovered: boolean;
}) {
  const plan = CARD_PLANS[id];
  if (!plan) return null;

  return (
    <div className="absolute inset-0">
      <span className="schem-label absolute" style={{ right: 16, top: 14 }}>
        Fig. {String(index + 1).padStart(2, "0")} · {name}
      </span>
      <span className="schem-label absolute" style={{ left: 16, bottom: 14 }}>
        {plan.spec}
      </span>

      {plan.kind === "app" ? (
        <>
          {/* Leader lines run from each callout to the icon's edge. */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            fill="none"
            className="absolute inset-0 h-full w-full"
          >
            <g stroke="var(--schem-2)">
              {plan.left.map((_, i) => (
                <path key={`l${i}`} d={`M32 ${ROWS[i] * 100}H${i === 1 ? 35 : 37}`} vectorEffect="non-scaling-stroke" />
              ))}
              {plan.right.map((_, i) => (
                <path key={`r${i}`} d={`M68 ${ROWS[i] * 100}H${i === 1 ? 65 : 63}`} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          </svg>
          {plan.left.map((t, i) => (
            <Callout key={t} side="left" text={t} row={ROWS[i]} />
          ))}
          {plan.right.map((t, i) => (
            <Callout key={t} side="right" text={t} row={ROWS[i]} />
          ))}

          <div className="absolute inset-0 flex items-center justify-center">
            <motion.div
              className="relative"
              style={{
                width: "clamp(96px, 30%, 176px)",
                aspectRatio: "1 / 1",
                borderRadius: "26%",
                border: "1px solid var(--schem)",
                overflow: "hidden",
              }}
              animate={{ y: hovered ? -6 : 0, scale: hovered ? 1.05 : 1 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <Keylines />
            </motion.div>
          </div>
        </>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            className="relative w-[68%] max-w-[420px]"
            animate={{ y: hovered ? -5 : 0, scale: hovered ? 1.03 : 1 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <div className="overflow-hidden rounded-[12px]" style={{ border: "1px solid var(--schem)" }}>
              {/* Title bar, same 34px as the surface */}
              <div
                className="flex items-center px-3.5"
                style={{ height: 34, borderBottom: "1px dashed var(--schem-2)" }}
              >
                <div className="flex items-center gap-[6px]" style={{ width: 40 }}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} style={{ width: 9, height: 9, borderRadius: "50%", border: "1px solid var(--schem-2)" }} />
                  ))}
                </div>
                <div className="flex flex-1 justify-center">
                  <span
                    className="schem-label inline-flex items-center"
                    style={{ height: 19, padding: "0 11px", borderRadius: 999, border: "1px dashed var(--schem-2)" }}
                  >
                    {url ?? "app"}
                  </span>
                </div>
                <div style={{ width: 40 }} />
              </div>

              {/* Viewport: the product's own flow instead of its UI */}
              <div
                className="relative flex flex-col items-center justify-center gap-3 px-3"
                style={{ aspectRatio: "16 / 9" }}
              >
                <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
                  {plan.flow.map((step, i) => (
                    <span key={step} className="flex items-center gap-1.5">
                      <span
                        className="schem-label"
                        style={{ padding: "5px 7px 4px", border: "1px solid var(--schem)", background: "var(--schem-bg)" }}
                      >
                        {step}
                      </span>
                      {i < plan.flow.length - 1 && (
                        <span className="schem-label" aria-hidden>
                          →
                        </span>
                      )}
                    </span>
                  ))}
                </div>
                <span className="schem-label" style={{ opacity: 0.75 }}>
                  {plan.stack}
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
