"use client";

import "./stage.css";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Plate, PlateInner } from "@/components/Plate";
import { CLAVIS_DEMO_HREF } from "@/lib/booking";

import { CARDS } from "./cards";
import { CAPTIONS, HERO, NOTE } from "./copy";
import { occupancyLine, tonight } from "./hotel";
import { Exterior } from "./model/Exterior";

/**
 * Clavis Hotel without motion (prefers-reduced-motion): no pin and no
 * moves. The model, tonight's read, then each moment of the night as its
 * caption and its screen at their end state, stacked like any plate.
 */
export function MarinaStatic() {
  const order = ["desk", "room", "request", "close", "morning"] as const;
  return (
    <Plate id="marina" tone="night" className="overflow-hidden">
      <PlateInner>
        <span className="mr-chip">{HERO.chip}</span>
        <h1 className="mr-name">
          {/* eslint-disable-next-line @next/next/no-img-element -- the brand kit's outline logo */}
          <img src="/apps/clavis/brand/clavis-logo-reversed.svg" alt="Clavis" className="mr-logo mt-6" width={3086} height={695} />
        </h1>
        <p className="mr-tagline">{HERO.tagline}</p>
        <div className="mt-8">
          <ClavisWaitlistButton href={CLAVIS_DEMO_HREF} />
        </div>
        <figure className="m-0 mt-14">
          <div className="mr-static-model">
            <Exterior variant="night" />
          </div>
          <figcaption className="mr-static-read">{occupancyLine(tonight("night"))}</figcaption>
        </figure>
        <ol className="mr-static-list">
          {order.map((k) => {
            const Card = CARDS[k];
            const c = CAPTIONS[k];
            return (
              <li key={k}>
                <div>
                  <p className="mr-log">{c.log}</p>
                  <h2 className="mr-title">{c.title}</h2>
                  <p className="mr-sub">{c.sub}</p>
                </div>
                <div className="mr-static-card">
                  <Card active reduced />
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mr-static-note">{NOTE.long}</p>
      </PlateInner>
    </Plate>
  );
}
