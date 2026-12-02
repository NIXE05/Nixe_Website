import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Cursor } from "@/components/chrome/Cursor";
import { PlotMarks } from "@/components/chrome/PlotMarks";
import { XrayLayer } from "@/components/xray/XrayLayer";
import { INTRO_SCRIPT } from "@/lib/introScript";
import "./globals.css";

const GA_ID = "G-BHC142MH9X";


const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NIXE · Engineering trust into intelligent systems",
  // The hero's lede (HERO_LEDE, components/sections/HeroSchematic.tsx).
  description:
    "Websites built and looked after end to end, products we make in house, and cybersecurity consulting for organisations that can't afford to get it wrong.",
  metadataBase: new URL("https://nixe.in"),
  openGraph: {
    title: "NIXE · Engineering trust into intelligent systems",
    description:
      "Websites built and looked after end to end, products we make in house, and cybersecurity consulting, from a small team in Bangalore and Markham, Ontario.",
    url: "https://nixe.in",
    siteName: "NIXE",
    locale: "en_CA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "NIXE",
    description: "Websites, products we make in house, and cybersecurity consulting.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  // The browser's chrome takes the theme's paper (--th-paper, globals.css); a
  // product layout restates it with its own, and the homepage, which opens on
  // the night hero, with --th-night (app/page.tsx). Dark plates opt themselves
  // into dark form controls locally via `color-scheme: dark` on .plate-ink/-night.
  themeColor: "#F7F5F0",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${jetbrainsMono.variable}`}
      // The intro script and the cursor both write to <html> before hydration.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        {/* Drafted headlines start clipped and are revealed by JS. */}
        <noscript>
          <style>{`.draft-ink{clip-path:none!important}.draft-outline,.draft-scan,.draft-guides{display:none!important}.ds-up{opacity:1!important}.ds-ring,.ds-ink path{stroke-dashoffset:0!important}.ds-hand{clip-path:none!important}.ds-sign:after{transform:none!important}.cs-line,.cs-logo{opacity:1!important;transform:none!important}.cs-nixe path,.cs-plus line{stroke-dashoffset:0!important}`}</style>
        </noscript>
      </head>
      <body>
        {children}
        <XrayLayer />
        <PlotMarks />
        <Cursor />
      </body>
      <GoogleAnalytics gaId={GA_ID} />
    </html>
  );
}
