"use client";

import {
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Plate } from "@/components/Plate";
import { Motif, MotifStage } from "@/components/ServiceMotif";
import { GiantTitle } from "@/components/services/GiantTitle";
import { requestIntent, type IntentValue } from "@/lib/intent";
import { scrollToY } from "@/lib/scroll";

/**
 * 02 · Services, the pinned set piece, on the night plate.
 *
 * Each practice takes the whole plate: its name drafted edge to edge at
 * 12-14vw, and a luminous assembly behind it that the visitor's scroll
 * builds (components/ServiceMotif.tsx). A scan line sweeps the plate at each
 * handover.
 *
 * `em` is each title's advance width in ems at -0.04em tracking (Plus
 * Jakarta Sans 800, measured in the browser), which is what lets GiantTitle
 * fit it to the plate's width in CSS alone. Re-measure if a title changes.
 * WEBSITES is too short to run edge to edge on a landscape screen: the
 * height cap every pinned title shares (23vh) stops it at 55-75% of the
 * width, where the longer names run the whole way. The Websites assembly
 * comes down into the corner it leaves (`wordR` in the scene's frame). On a
 * portrait tablet the cap does not bind and it fills the width like the rest.
 *
 * Every panel ends on an ask: a line to the form with the practice already
 * chosen (`intent`, from lib/intents.ts). Cybersecurity's ask belongs to the
 * case study it teases. That write-up is still being written, so the teaser
 * says only what is public: the malware's name and kind, and "a hotel in
 * Tamil Nadu". Never the hotel, the city, dates, how it got in, what it did,
 * indicators or attribution, and nothing that reads as if it were published.
 */

/** The product pages, the proof the Websites panel points at. */
const proof = (href: string, name: string) => (
  <Link href={href} prefetch={false} className="svc-proof">
    {name}
  </Link>
);

type Service = {
  num: string;
  title: string;
  em: number;
  lede: string;
  body: ReactNode;
  tags: readonly string[];
  ask: string;
  intent: IntentValue;
  teaser?: { label: string; title: string; note: string };
};

const SERVICES: readonly Service[] = [
  {
    num: "01",
    title: "Cybersecurity",
    em: 7.77,
    lede: "Security designed from the ground up, not bolted on after.",
    body: "Security consulting for teams who ship without compromise: architecture reviews, threat models, and cloud audits that end in fixes rather than findings.",
    tags: ["Architecture Review", "Threat Modeling", "Cloud Audits"],
    teaser: {
      label: "Case study in progress",
      title: "ValleyRAT at a hotel in Tamil Nadu",
      note: "ValleyRAT is a remote-access trojan.",
    },
    ask: "Talk to us about a security review",
    intent: "cybersecurity",
  },
  {
    num: "02",
    title: "AI Consulting",
    em: 7.314,
    lede: "Intelligent systems built with intent.",
    body: "From strategy to hands-on LLM engineering: evaluation harnesses, retrieval that holds up, and guardrails that survive contact with real users. AI that works in production, responsibly.",
    tags: ["AI Strategy", "LLM Integration", "Responsible Deployment"],
    ask: "Talk to us about AI consulting",
    intent: "ai",
  },
  {
    num: "03",
    title: "Applications",
    em: 6.944,
    lede: "Native iOS apps built with precision.",
    body: "SwiftUI-first, performance-conscious, designed to feel inevitable. We take products from concept through App Store review, and stay for the version that matters.",
    tags: ["iOS / Swift", "SwiftUI", "Product Engineering"],
    ask: "Talk to us about an iOS app",
    intent: "applications",
  },
  {
    num: "04",
    title: "Websites",
    em: 4.713,
    lede: "Websites built to win the visitor.",
    body: (
      <>
        Marketing sites and web apps that load fast, read clearly, and are crafted down to the
        scroll. You are scrolling the proof: this site and the pages for {proof("/clavis", "Clavis")},{" "}
        {proof("/pico", "Pico")}, {proof("/regia", "Regia")}, and {proof("/courtsy", "Courtsy")} are
        our own work.
      </>
    ),
    tags: ["Marketing Sites", "Web Apps", "Motion & 3D"],
    ask: "Talk to us about a website",
    intent: "websites",
  },
];

const COUNT = SERVICES.length;
/**
 * Panel visibility as a function of distance (in panel units) from its centre:
 * fully opaque within HOLD, gone by FADE_END. The two windows are complementary
 * rather than overlapping — both panels share the same left column, so any
 * simultaneous visibility renders two headlines on top of each other. That now
 * holds for the giant titles too, which share the full width. Keeping the ramp
 * short (0.1 of a panel ≈ 70px of scroll) makes the handover read as a cut
 * rather than a gap.
 */
const HOLD = 0.4;
const FADE_END = 0.5;
/**
 * The motifs have no such constraint: they are luminous line art on one
 * canvas, so two can overlap for a moment without a mess. They dissolve over
 * a longer ramp than the copy, which makes the handover read as a turn of the
 * page rather than a hard cut of everything at once. The copy still cuts.
 */
const MOTIF_HOLD = 0.25;
const MOTIF_FADE_END = 0.75;
/** Scroll per panel, in viewport heights. 1.0 was three screens of scroll for
 *  three short paragraphs; 0.8 keeps the hold readable and trims the dead run. */
const PANEL_VH = 80;

/** Annotation on the dimension line above each giant title. */
const titleLabel = (s: Service) => `${s.num} · ${s.title.toUpperCase()} · JAKARTA 800 · −40`;

/** The stacked titles go no larger than the shortest name that still runs
 *  edge to edge (APPLICATIONS, 6.944em). It binds only on WEBSITES, which
 *  would otherwise set half as large again as the rest of the stack. */
const STACK_CAP = "calc(100cqw / 6.944)";

/**
 * What every panel ends on: its tags, then its ask, which jumps to the form
 * with the practice already chosen. Where a case study is being written up,
 * the teaser goes between them and the ask is its call to action. Pinned,
 * the teaser takes the tags' place: the copy and the giant title share one
 * viewport, and that body already names the same services.
 */
function Closer({ service, pinned = false }: { service: Service; pinned?: boolean }) {
  const ask = (
    <a href="#contact" className="svc-ask" onClick={() => requestIntent(service.intent)}>
      {service.ask}
      <span aria-hidden className="svc-ask-arrow">
        →
      </span>
    </a>
  );
  return (
    <>
      {!(pinned && service.teaser) && (
        <ul className="flex flex-wrap gap-2 list-none p-0 m-0">
          {service.tags.map((tag) => (
            <li key={tag} className="mono-label svc-tag px-3 py-2">
              {tag}
            </li>
          ))}
        </ul>
      )}
      {service.teaser ? (
        <div className="svc-case">
          <p className="mono-label svc-case-label">
            <span className="svc-case-dot" aria-hidden />
            {service.teaser.label}
          </p>
          <p className="svc-case-title">{service.teaser.title}</p>
          <p className="svc-case-note">{service.teaser.note}</p>
          {ask}
        </div>
      ) : (
        <div className="svc-ask-row">{ask}</div>
      )}
    </>
  );
}

/**
 * One pinned panel. Each computes its own scroll-driven opacity/offset from the
 * shared track progress, so the panels cut through the plate rather than
 * cross-dissolving into a muddy overlap: at the midpoint between two panels
 * both are at zero and the plate reads as empty for an instant, which is the
 * moment the scan line crosses it.
 */
function Panel({
  service,
  index,
  progress,
  isActive,
}: {
  service: Service;
  index: number;
  progress: MotionValue<number>;
  isActive: boolean;
}) {
  const span = COUNT - 1;
  const opacity = useTransform(
    progress,
    [
      (index - FADE_END) / span,
      (index - HOLD) / span,
      (index + HOLD) / span,
      (index + FADE_END) / span,
    ],
    [0, 1, 1, 0],
  );
  const y = useTransform(
    progress,
    [(index - 1) / span, (index + 1) / span],
    [64, -64],
  );
  // The giant title trucks sideways a little against the copy's vertical
  // drift, so the plate has a camera move rather than a slab sliding by.
  const x = useTransform(
    progress,
    [(index - 1) / span, (index + 1) / span],
    [56, -56],
  );

  return (
    <motion.div
      className="absolute inset-0"
      style={{ pointerEvents: isActive ? "auto" : "none" }}
      aria-hidden={!isActive}
      // The panels hold links now (the asks, the proof), and a hidden panel
      // must not keep them in the tab order.
      inert={!isActive}
    >
      {/* The title first in the DOM (it is the heading); it sits at the foot
          of the stage, in front of the assembly. */}
      <div data-svc-titlewrap className="absolute inset-x-0 bottom-0 z-[2] px-6 md:px-10 pb-[1.6vh]">
        {/* Own layer: Framer moves and fades it on every scroll frame, and as
            a plain child of the sticky stage it would re-rasterise the giant
            glowing word each time. */}
        <motion.div style={{ opacity, x, willChange: "transform, opacity" }}>
          <GiantTitle
            text={service.title}
            em={service.em}
            label={titleLabel(service)}
            active={isActive}
            replay
            cap="23vh"
          />
        </motion.div>
      </div>

      <div data-svc-copywrap className="absolute inset-x-0 top-0 z-[3] px-6 md:px-10 pt-[4.5vh]">
        <div className="max-w-[1440px] mx-auto">
          <motion.div
            data-svc-copy
            className="svc-copy"
            style={{ opacity, y, willChange: "transform, opacity" }}
          >
            <div className="mono-label svc-num mb-6">{service.num} / Practice</div>
            <p className="svc-lede mb-5">{service.lede}</p>
            <p className="svc-body mb-8">{service.body}</p>
            <Closer service={service} pinned />
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

export function Services() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const next = Math.min(
      COUNT - 1,
      Math.max(0, Math.round(p * (COUNT - 1))),
    );
    setActive((prev) => (prev === next ? prev : next));
  });

  // Rail fill mirrors travel through the pinned track.
  const railScale = useTransform(scrollYProgress, [0, 1], [1 / COUNT, 1]);

  /** Scroll so that panel `i` is centred in its hold. The track is
   *  `COUNT * PANEL_VH` tall and the sticky child is one viewport, so panel i
   *  sits at fraction i/(COUNT-1) of the scrollable run (track minus viewport). */
  const jumpTo = useCallback((i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const run = el.offsetHeight - window.innerHeight;
    scrollToY(top + (run * i) / (COUNT - 1), { duration: 1.1 });
  }, []);

  // Arrow keys step the panels while the plate is pinned. Gated on the plate
  // covering the viewport, so the keys mean nothing anywhere else on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = trackRef.current;
      if (!el || e.altKey || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      const r = el.getBoundingClientRect();
      // Some slack either way: a jump lands on the last panel with the
      // track's bottom a fraction of a pixel above the fold, and the nav's
      // Services link stops a few pixels short of pinning. Without it the
      // keys give up exactly where the visitor has just arrived, and the
      // first ArrowDown scrolls the page instead of stepping a panel.
      if (r.top > 24 || r.bottom < window.innerHeight - 24) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        if (active >= COUNT - 1) return; // let the page scroll on
        e.preventDefault();
        jumpTo(active + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        if (active <= 0) return;
        e.preventDefault();
        jumpTo(active - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, jumpTo]);

  return (
    <Plate id="services" tone="night" bare pinned>
      {/* Without JS the titles would stay behind their wipes. */}
      <noscript
        dangerouslySetInnerHTML={{
          __html:
            "<style>.gt-wipe,.gt-wipe-in,.gt-g,.gt-dim-rule{transform:none!important}.gt-wipe-outline,.gt-headtrack{display:none!important}.gt-dim-label{opacity:1!important}</style>",
        }}
      />

      {/* ── md and up, on a screen tall enough to hold a panel (`.svc-pin`,
          services.css): the plate pins and the panels advance ── */}
      <div
        ref={trackRef}
        data-svc-track
        className="svc-pin relative"
        style={{ height: `${COUNT * PANEL_VH}vh` }}
      >
        <div className="svc-stage sticky top-0 h-dvh flex flex-col">
          <div className="svc-atmos" aria-hidden />
          <MotifStage
            trackRef={trackRef}
            count={COUNT}
            hold={MOTIF_HOLD}
            fadeEnd={MOTIF_FADE_END}
            titleHold={HOLD}
            titleFadeEnd={FADE_END}
          />

          {/* Header rail — persists across every panel */}
          <div className="svc-head-rail relative z-[4] px-6 md:px-10 pt-28 shrink-0">
            <div data-svc-head className="max-w-[1440px] mx-auto">
              <div
                className="flex items-baseline justify-between gap-6 pb-4"
                style={{ borderBottom: "1px solid var(--tone-line)" }}
              >
                <span className="mono-label" style={{ color: "var(--schem)" }}>
                  02 / Services
                </span>
                <span
                  className="mono-label hidden lg:block"
                  style={{ color: "var(--tone-fg-4)" }}
                >
                  A small number of engagements per quarter. Depth over volume.
                </span>
                <div className="flex items-center gap-1 shrink-0" role="tablist" aria-label="Practices">
                  {SERVICES.map((s, i) => (
                    <button
                      key={s.num}
                      type="button"
                      role="tab"
                      aria-selected={i === active}
                      aria-label={`${s.num} ${s.title}`}
                      onClick={() => jumpTo(i)}
                      className="svc-tab flex h-6 items-center px-1"
                    >
                      <span
                        className="svc-tab-dash block h-[2px]"
                        style={{ width: i === active ? 28 : 12 }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Panel stage */}
          <div className="relative z-[3] flex-1">
            {SERVICES.map((s, i) => (
              <Panel
                key={s.num}
                service={s}
                index={i}
                progress={scrollYProgress}
                isActive={active === i}
              />
            ))}
          </div>

          {/* Footer rail. The bottom-left corner belongs to the ScrollHUD, so
              the progress rule sits with the "Next" control on the right. */}
          <div className="relative z-[4] px-6 md:px-10 pb-10 shrink-0">
            <div data-svc-foot className="max-w-[1440px] mx-auto">
              <div
                className="flex items-center justify-end gap-6 pt-5"
                style={{ borderTop: "1px solid var(--tone-line)" }}
              >
                <span className="mono-label hidden lg:block" style={{ color: "var(--tone-fg-4)" }}>
                  {SERVICES[active].num} / 0{COUNT}
                </span>
                <div
                  className="relative h-[2px] w-[160px] lg:w-[220px] shrink-0"
                  style={{ background: "var(--tone-line)" }}
                >
                  <motion.span
                    className="svc-rail-fill absolute inset-y-0 left-0 w-full origin-left block"
                    style={{ scaleX: railScale }}
                  />
                </div>
                {active < COUNT - 1 ? (
                  <button
                    type="button"
                    onClick={() => jumpTo(active + 1)}
                    className="svc-next group/next mono-label flex items-center gap-2"
                  >
                    Next: {SERVICES[active + 1].title}
                    <span aria-hidden className="inline-block transition-transform duration-300 group-hover/next:translate-x-1">→</span>
                  </button>
                ) : (
                  <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
                    Keep scrolling
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Phones, and screens too short to pin (a phone held sideways): no
          pinning; the panels simply stack ── */}
      <div className="svc-stack svc-mobile px-6 py-24">
        <div
          className="flex items-baseline justify-between gap-6 pb-4"
          style={{ borderBottom: "1px solid var(--tone-line)" }}
        >
          <span className="mono-label" style={{ color: "var(--schem)" }}>
            02 / Services
          </span>
          <span className="mono-label" style={{ color: "var(--tone-fg-4)" }}>
            NIXE
          </span>
        </div>

        <p
          className="mt-8 mb-14 max-w-[34ch]"
          style={{ fontSize: "1.05rem", color: "var(--tone-fg-2)" }}
        >
          A small number of engagements per quarter. Depth over volume.
        </p>

        <div className="flex flex-col gap-20">
          {SERVICES.map((s, i) => (
            <div key={s.num} style={{ borderTop: "1px solid var(--tone-line)" }} className="pt-8">
              <div className="mono-label svc-num mb-6">{s.num} / Practice</div>
              <GiantTitle text={s.title} em={s.em} label={`${s.num} · ${s.title.toUpperCase()}`} cap={STACK_CAP} />
              <div className="svc-motif-bleed -mx-6 my-6">
                <Motif index={i} />
              </div>
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="svc-lede mb-4">{s.lede}</p>
                <p className="svc-body mb-7">{s.body}</p>
                <Closer service={s} />
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </Plate>
  );
}
