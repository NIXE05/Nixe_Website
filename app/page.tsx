import type { Viewport } from "next";
import { Footer } from "@/components/Footer";
import { ColdOpen } from "@/components/intro/ColdOpen";
import { Nav } from "@/components/Nav";
import { ScrollHUD } from "@/components/ScrollHUD";
import { SmoothScroll } from "@/components/SmoothScroll";
import { About } from "@/components/sections/About";
import { Contact } from "@/components/sections/Contact";
import { FeaturedProjects } from "@/components/sections/FeaturedProjects";
import { Hero } from "@/components/sections/Hero";
import { Services } from "@/components/sections/Services";
import { Shipped } from "@/components/sections/Shipped";

/**
 * The page is a stack of opaque PLATES that alternate tone — paper, bone, ink,
 * night — with hard edges between them. Each one owns its background and its
 * layout; nothing bleeds across a boundary.
 *
 *   hero      NIGHT   pinned 3D system + headline, lede, CTAs
 *   01 work   bone    project cards
 *   02 svcs   NIGHT   pinned panels (80vh of scroll each)
 *   03 shipd  paper   carousel (Pico, Regia, Courtsy) + datasheet
 *   04 about  bone    statement + capability index
 *   05 cntct  INK     form + direct lines
 *   footer    INK     continues the contact plate
 */

/**
 * The homepage opens on the navy cold open and the night hero (--th-night,
 * app/globals.css), so the browser's chrome takes that rather than the paper
 * the root layout gives every other NIXE page.
 */
export const viewport: Viewport = { themeColor: "#050A1C" };

export default function Home() {
  return (
    <>
      <ColdOpen />
      <SmoothScroll />
      <ScrollHUD />
      <Nav />
      <main className="relative">
        <Hero />
        <FeaturedProjects />
        <Services />
        <Shipped />
        <About />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
