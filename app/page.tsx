import type { Viewport } from "next";
import { Footer } from "@/components/Footer";
import { ColdOpen } from "@/components/intro/ColdOpen";
import { Nav } from "@/components/Nav";
import { ScrollHUD } from "@/components/ScrollHUD";
import { SmoothScroll } from "@/components/SmoothScroll";
import { Contact } from "@/components/sections/Contact";
import { FeaturedProjects } from "@/components/sections/FeaturedProjects";
import { Hero } from "@/components/sections/Hero";
import { Security, Websites } from "@/components/sections/Offers";

/**
 * The page says three things and nothing else (the user, 2026-11-19): the websites we build and run for clients, the
 * products we built in house, and our cybersecurity work. A stack of opaque PLATES:
 *
 *   hero          NIGHT   pinned 3D system + headline, lede, CTAs
 *   01 websites   NIGHT   what we do, end to end (components/sections/Offers.tsx)
 *   02 work       bone    our products, at their real status
 *   03 security   NIGHT   consulting and case studies (Offers.tsx)
 *   contact       INK     form + direct lines
 *   footer        INK     continues the contact plate
 *
 * Removed the same day: the Shipped carousel (it repeated the products), About, and the AI and iOS practices.
 */

/**
 * The homepage opens on the near-black cold open and the night hero (--th-night,
 * app/globals.css), so the browser's chrome takes that rather than the paper
 * the root layout gives every other NIXE page.
 */
export const viewport: Viewport = { themeColor: "#0B0B0A" };

export default function Home() {
  return (
    <>
      <ColdOpen />
      <SmoothScroll />
      <ScrollHUD />
      <Nav />
      <main className="relative">
        <Hero />
        <Websites />
        <FeaturedProjects />
        <Security />
        <Contact />
      </main>
      <Footer sheet="05 / 05" />
    </>
  );
}
