"use client";

import { motion } from "framer-motion";
import Link from "next/link";

import { PLATE_PAD, Plate, PlateInner, SectionHead } from "@/components/Plate";
import { Exposure } from "@/components/schematic/Exposure";
import { ExplodedStack } from "@/components/sections/ExplodedStack";
import { FOUNDERS_LIVE, TEAM_PAGE_LIVE } from "@/lib/flags";

/**
 * What NIXE sells, by layer. Three items a group: ExplodedStack spaces its
 * labels for three, and the 3D hero's bill of materials staggers three.
 * The first item of each is also the tag the hero shows on phones, so it is
 * the one to sell (security consulting, websites).
 *
 * Mirrored, word for word and in order, by LAYER_ITEMS in
 * components/three/model.ts. The cold open labels its layers with a subset
 * of it in capitals (components/intro/system.ts: no credential, and its
 * portrait layout runs two intelligence tags on one line), so a word changed
 * here is changed there too.
 */
const CAPABILITIES = [
  [
    "Security",
    ["Security Consulting", "Master's, Cybersecurity", "AWS / Cloud Security"],
  ],
  [
    "Intelligence",
    ["AI Strategy", "LLM Integration", "Apache Iceberg / Trino"],
  ],
  [
    "Product",
    ["Websites & Web Apps", "iOS / Swift / SwiftUI", "Concept to App Store"],
  ],
] as const;

const FOUNDERS = [
  ["Akash Lakshmipathy", "Co-founder"],
  ["Harish Sivaram", "Co-founder"],
] as const;

const FACTS = [
  ["Founded", "2024"],
  ["Bases", "Bangalore · Markham, ON"],
  ["Engagements", "Remote, worldwide"],
] as const;

export function About() {
  return (
    <Plate id="about" tone="bone" index="04" frame className="ground-grid">
      <PlateInner className="relative z-10">
        <SectionHead
          index="04"
          label="About NIXE"
          headline={["Boutique", "consulting,", "engineered."]}
          kicker="We're not here to check boxes. We're here to understand your system, identify what matters, and build solutions that last."
          className="mb-16 md:mb-24"
        />

        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-14 lg:gap-24 items-start">
          {/* Statement */}
          <div className="flex flex-col gap-7">
            {/* pretty: without it, "scale." sits alone on a sixth line at
                360px. */}
            <motion.p
              className="leading-relaxed"
              style={{
                fontSize: "clamp(1.15rem, 1.7vw, 1.5rem)",
                color: "var(--tone-fg)",
                textWrap: "pretty",
              }}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            >
              We engineer trust into intelligent systems. From security
              consulting and AI to apps and websites, we help teams build
              software that works responsibly, reliably and at scale.
            </motion.p>

            <motion.p
              className="leading-relaxed max-w-[52ch]"
              style={{ fontSize: "1rem", color: "var(--tone-fg-2)" }}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{
                duration: 0.8,
                ease: [0.22, 1, 0.36, 1],
                delay: 0.12,
              }}
            >
              Small by design. Every engagement is run by the people who do the
              work, which is why we take on a handful at a time rather than a
              pipeline of them.
            </motion.p>

            {/* Facts ledger */}
            <dl
              className="grid grid-cols-1 sm:grid-cols-3 gap-y-5 gap-x-8 mt-6 pt-8"
              style={{ borderTop: "1px solid var(--tone-line)" }}
            >
              {FACTS.map(([k, v], i) => (
                <motion.div
                  key={k}
                  className="flex flex-col gap-1.5"
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.5, delay: 0.1 + i * 0.08 }}
                >
                  <dt
                    className="mono-label"
                    style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}
                  >
                    {k}
                  </dt>
                  <dd
                    className="m-0"
                    style={{ fontSize: "0.95rem", color: "var(--tone-fg)" }}
                  >
                    {v}
                  </dd>
                </motion.div>
              ))}
            </dl>
          </div>

          {/* Capability index. On wide screens it is drawn: an exploded
              assembly with security at the base. Below lg, the plain list. */}
          <div className="hidden lg:block lg:-mt-6">
            <ExplodedStack
              layers={CAPABILITIES.map(([name, items], i) => ({
                n: String(i + 1).padStart(2, "0"),
                name,
                items,
              }))}
            />
          </div>
          <div className="flex flex-col lg:sr-only">
            {CAPABILITIES.map(([group, items], gi) => (
              <motion.div
                key={group}
                className="py-7"
                style={{ borderTop: "1px solid var(--tone-line)" }}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{
                  duration: 0.6,
                  delay: gi * 0.1,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <div
                  className="mono-label mb-4"
                  style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem" }}
                >
                  {String(gi + 1).padStart(2, "0")} / {group}
                </div>
                <ul className="list-none p-0 m-0 flex flex-col gap-2.5">
                  {items.map((item) => (
                    <li key={item} className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="block h-px w-4 shrink-0"
                        style={{ background: "var(--tone-fg-4)" }}
                      />
                      <span
                        style={{
                          fontSize: "0.95rem",
                          color: "var(--tone-fg-2)",
                        }}
                      >
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Founders teaser. Full profiles live on /team. Hidden for now; see lib/flags.ts. */}
        {FOUNDERS_LIVE && (
          <motion.div
            className="mt-16 md:mt-24 pt-10"
            style={{ borderTop: "1px solid var(--tone-line)" }}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-col gap-8 sm:flex-row sm:gap-16">
                {FOUNDERS.map(([name, role]) => (
                  <div key={name}>
                    <div
                      className="uppercase mb-1.5"
                      style={{
                        fontFamily:
                          "var(--font-jakarta), system-ui, sans-serif",
                        fontSize: "clamp(1.05rem, 1.6vw, 1.4rem)",
                        fontWeight: 800,
                        letterSpacing: "-0.02em",
                        color: "var(--tone-fg)",
                      }}
                    >
                      {name}
                    </div>
                    <div
                      className="mono-label"
                      style={{ color: "var(--tone-fg-3)" }}
                    >
                      {role}
                    </div>
                  </div>
                ))}
              </div>

              {/* Hidden until the founder copy is real. See lib/flags.ts. */}
              {TEAM_PAGE_LIVE && (
                <Link
                  href="/team"
                  className="mono-label no-underline inline-flex items-center gap-2 shrink-0 transition-opacity duration-200 hover:opacity-60"
                  style={{ color: "var(--tone-fg)" }}
                >
                  Meet the team <span aria-hidden>→</span>
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </PlateInner>

      {/* Contact's ink rises into this plate's foot as Contact comes up. */}
      <Exposure edge="bottom" tone="ink" depth={`calc(${PLATE_PAD} - 18px)`} seed={5} />
    </Plate>
  );
}
