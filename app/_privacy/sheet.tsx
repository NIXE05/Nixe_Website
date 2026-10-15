import { Children, isValidElement, type ReactNode } from "react";

import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";

import { Contents, DrawnRule, HomeMark, ProductRow, SlideLink, type ContentsItem } from "./client";
import { MUTED, bodyStyle, labelStyle, noteStyle, sectionHeaderStyle } from "./tokens";

export * from "./tokens";

/* ─────────────────────────────────────────────────────────────
   The privacy policies as drawing sheets.

   One presentation for /courtsy/privacy, /clavis/privacy and
   /pico/privacy: a bone title plate (the drafted "Privacy Policy"
   headline over an engineering title block), then the copy on a
   paper plate beside a contents rail, then the product row and the
   site footer on ink.

   These pages are LEGAL COPY. Everything in this folder is
   presentation; the words live in each route's page.tsx and were
   carried over untouched. Change chrome here freely, but treat the
   children a page passes in as fixed text.
   ───────────────────────────────────────────────────────────── */

interface SectionProps {
  /** "01". Already part of the copy: other sections cite "Section 05". */
  num: string;
  title: string;
  /** Anchor. Product pages deep-link to some of these (e.g. /pico/privacy#capture). */
  id: string;
  children: ReactNode;
}

/** A numbered section: the label on a drafted rule, then the heading. */
export function Section({ num, title, id, children }: SectionProps) {
  return (
    <section id={id} className="mt-14 scroll-mt-8 md:mt-20">
      <div className="relative pb-3">
        <span className="mono-label" style={labelStyle}>
          SECTION {num}
        </span>
        <DrawnRule />
      </div>
      <h2 className="mb-6 mt-6 md:mb-8 md:mt-7" style={sectionHeaderStyle}>
        {title}
      </h2>
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  );
}

/**
 * A schedule. Scrolls sideways inside the column on narrow screens, which is
 * the one place a horizontal scroller is right: it is a strip, not a rail.
 */
export function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return (
    <div className="-mx-6 overflow-x-auto px-6 md:mx-0 md:px-0" style={{ scrollbarWidth: "thin" }}>
      <table
        className="w-full border-collapse text-left"
        style={{ fontSize: "0.92rem", minWidth: 560, borderTop: "1px solid var(--tone-fg)" }}
      >
        <thead>
          <tr style={{ borderBottom: "1px solid var(--tone-line)" }}>
            {headers.map((h) => (
              <th key={h} className="mono-label py-3 pr-4 align-bottom" style={{ ...labelStyle, fontWeight: 600 }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} style={{ borderBottom: "1px solid var(--tone-line-soft)" }}>
              {row.map((cell, j) => (
                <td key={j} className="py-4 pr-4 align-top" style={{ color: "var(--tone-fg-2)", lineHeight: 1.55 }}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Registration marks at a box's corners: the drawing showing at the edges of
 * the finished note. Place inside a `position: relative` box.
 */
export function Corners() {
  const mark = "absolute size-2";
  const c = { borderColor: "var(--schem-2)" };
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      <span className={`${mark} -left-[3px] -top-[3px] border-l border-t`} style={c} />
      <span className={`${mark} -right-[3px] -top-[3px] border-r border-t`} style={c} />
      <span className={`${mark} -bottom-[3px] -left-[3px] border-b border-l`} style={c} />
      <span className={`${mark} -bottom-[3px] -right-[3px] border-b border-r`} style={c} />
    </span>
  );
}

/** A boxed note with a mono title (Pico's callouts). */
export function Callout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="relative p-6 md:p-7" style={noteStyle}>
      <Corners />
      <div className="mono-label mb-3" style={labelStyle}>
        {title}
      </div>
      <div style={bodyStyle}>{children}</div>
    </div>
  );
}

/** Reads the contents off the page's own <Section> children. */
function contentsOf(children: ReactNode): ContentsItem[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<SectionProps>(child) && child.type === Section
      ? [{ num: child.props.num, title: child.props.title, id: child.props.id }]
      : [],
  );
}

interface PolicySheetProps {
  /** "Courtsy" */
  product: string;
  /** "/courtsy" */
  productHref: string;
  /** The line the policy has always opened with, e.g. "COURTSY · LEGAL". */
  kicker: string;
  effective: string;
  updated: string;
  /** The footer title block's sheet reference. */
  sheet: string;
  /** The product's wordmark, for the closing row. */
  wordmark: ReactNode;
  /** The policy: its preamble, its <Section>s, and any closing note. */
  children: ReactNode;
}

export function PolicySheet({
  product,
  productHref,
  kicker,
  effective,
  updated,
  sheet,
  wordmark,
  children,
}: PolicySheetProps) {
  const contents = contentsOf(children);
  const cells = [
    ["Product", product],
    ["Document", "Privacy Policy"],
    ["Effective", effective],
    ["Last updated", updated],
  ] as const;
  const back = { href: productHref, label: `← Back to ${product}` };

  return (
    <>
      <SmoothScroll />

      <main>
        {/* Title plate */}
        <header data-tone="bone" className="plate plate-bone">
          <div className="mx-auto max-w-[1440px] px-6 md:px-10" style={{ paddingTop: "clamp(24px, 4.5vh, 44px)" }}>
            <div className="relative flex items-center justify-between gap-6 pb-4">
              <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
                {kicker}
              </span>
              <HomeMark />
              <DrawnRule />
            </div>

            <DraftHeadline
              as="h1"
              lines={["Privacy", "Policy"]}
              lh={0.92}
              className="mt-14 uppercase md:mt-[clamp(64px,12vh,136px)]"
              style={{
                fontSize: "clamp(3rem, 7.4vw, 7.5rem)",
                fontWeight: 800,
                letterSpacing: "-0.04em",
                color: "var(--tone-fg)",
              }}
            />

            {/* Title block */}
            <div
              className="relative mt-[clamp(40px,7vh,80px)] grid grid-cols-2 md:grid-cols-[repeat(4,1fr)_auto]"
              style={{ borderTop: "1px solid var(--tone-line)" }}
            >
              <Corners />
              {cells.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1.5 py-5 pr-4">
                  <span className="mono-label" style={{ color: MUTED, fontSize: "0.56rem" }}>
                    {k}
                  </span>
                  <span className="mono-label" style={{ color: "var(--tone-fg)" }}>
                    {v}
                  </span>
                </div>
              ))}
              <div className="col-span-2 flex items-center pb-6 pt-1 md:col-span-1 md:justify-end md:py-5">
                <SlideLink href={back.href} label={back.label} />
              </div>
            </div>
          </div>
        </header>

        {/* The sheet */}
        <div
          data-tone="paper"
          className="plate plate-paper"
          style={{ paddingTop: "clamp(48px, 8vh, 96px)", paddingBottom: "clamp(88px, 13vh, 168px)" }}
        >
          <div className="mx-auto max-w-[1440px] px-6 md:px-10 lg:grid lg:grid-cols-[15rem_minmax(0,42.5rem)] lg:gap-x-16 xl:gap-x-24">
            <aside className="mb-12 lg:mb-0 print:hidden">
              <Contents items={contents} />
            </aside>
            {/* Running text is held to ~78 characters a line; schedules,
                notes and headings keep the full column. */}
            <article className="[&_blockquote]:max-w-[37rem] [&_code]:font-[family-name:var(--font-jetbrains)] [&_code]:text-[0.86em] [&_ol]:max-w-[37rem] [&_p]:max-w-[37rem] [&_strong]:text-[color:var(--tone-fg)] [&_ul]:max-w-[37rem]">
              {children}
            </article>
          </div>
        </div>
      </main>

      <ProductRow wordmark={wordmark} back={back} />
      <div className="print:hidden">
        <Footer sheet={sheet} />
      </div>
    </>
  );
}
