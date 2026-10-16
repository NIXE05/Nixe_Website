"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";

/**
 * A real Pico capture in an iPhone's frame.
 *
 * The capture is never touched: it is the light-mode screenshot as taken.
 * The frame is what changes with the plate (app/pico/pico.css, .pk-device):
 * on night and ink it is a black bezel with a lit edge, bright where the
 * light comes from (upper left) and teal where it rims round (lower right),
 * plus a soft teal rim light and a shadow deeper than the night; on paper
 * and bone the same bezel sits on a shadow tinted by the theme.
 *
 * The bezel is drawn OUTSIDE the box (::before, ::after): the box is the
 * screen itself, exactly the size and shape the old phones had, so a lens
 * drawing measured against the screen (PicoHeroSchematic) still registers.
 */

export const SCREEN_RATIO = "1206 / 2622";
const EASE = [0.22, 1, 0.36, 1] as const;

type Props = {
  src: string;
  alt: string;
  /** CSS width of the screen; the bezel adds a little outside it. */
  width?: number | string;
  sizes?: string;
  priority?: boolean;
  /** Opens the lightbox: a phone with one is a real button. */
  onClick?: () => void;
  /** Hover lift. Off under a lens, whose drawing would not follow it. */
  lift?: boolean;
  /** Bezel thickness in px. */
  bezel?: number;
  className?: string;
  style?: CSSProperties;
  /** Drawn over the screen, inside its rounded clip (the hero's wireframe). */
  overlay?: ReactNode;
  /** Drawn around the device, outside the clip (construction marks). */
  marks?: ReactNode;
  /** Wraps the capture, inside the clip (the hero's exposure). */
  wrapImage?: (img: ReactNode) => ReactNode;
};

export function Device({
  src,
  alt,
  width = 250,
  sizes,
  priority = false,
  onClick,
  lift = true,
  bezel = 7,
  className,
  style,
  overlay,
  marks,
  wrapImage,
}: Props) {
  const box: CSSProperties = {
    width,
    aspectRatio: SCREEN_RATIO,
    "--bz": `${bezel}px`,
    ...style,
  } as CSSProperties;
  const img = (
    <Image
      src={src}
      alt={alt}
      fill
      preload={priority}
      loading={priority ? "eager" : undefined}
      className="object-cover object-top"
      sizes={sizes ?? (typeof width === "number" ? `${width}px` : "250px")}
    />
  );
  const screen = (
    <span className="pk-device-screen">
      {wrapImage ? wrapImage(img) : img}
      {overlay}
    </span>
  );

  if (!onClick) {
    return (
      <div className={`pk-device ${className ?? ""}`} style={box}>
        {screen}
        {marks}
      </div>
    );
  }
  return (
    <motion.button
      type="button"
      className={`pk-device is-button ${className ?? ""}`}
      style={box}
      aria-label={`${alt}, full size`}
      data-cursor="Expand"
      whileHover={lift ? { y: -10, scale: 1.015 } : undefined}
      transition={{ duration: 0.5, ease: EASE }}
      onClick={onClick}
    >
      {screen}
      {marks}
    </motion.button>
  );
}
