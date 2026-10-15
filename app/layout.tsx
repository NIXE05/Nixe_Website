import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Cursor } from "@/components/chrome/Cursor";
import { PlotMarks } from "@/components/chrome/PlotMarks";
import "./globals.css";

const GA_ID = "G-BHC142MH9X";

/**
 * Runs before first paint. Marks the visit for the homepage cold open
 * (components/intro/ColdOpen.tsx), whose CSS keys off html[data-intro]:
 * the homepage only, once per session, never under reduced motion, and never
 * on a deep link (a visitor arriving at /#contact wants the form, not a film).
 */
const INTRO_SCRIPT = `try{var d=document.documentElement;if(location.pathname==="/"&&!location.hash&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!sessionStorage.getItem("nixe-intro")){d.setAttribute("data-intro","play");window.__nixeIntroT0=performance.now();sessionStorage.setItem("nixe-intro","1")}}catch(e){}`;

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
  description:
    "Boutique cybersecurity, AI, and applied software consulting for teams who'd rather build it right the first time.",
  metadataBase: new URL("https://nixe.in"),
  openGraph: {
    title: "NIXE · Engineering trust into intelligent systems",
    description:
      "Boutique cybersecurity, AI, and applied software consulting based in Bangalore and Markham, Ontario.",
    url: "https://nixe.in",
    siteName: "NIXE",
    locale: "en_CA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "NIXE",
    description: "Boutique cybersecurity, AI, and applied software consulting.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  // The page opens on a paper plate. Ink plates opt themselves into dark form
  // controls locally via `color-scheme: dark` on .plate-ink.
  themeColor: "#FAFAF7",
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
          <style>{`.draft-ink{clip-path:none!important}.draft-outline,.draft-scan,.draft-guides{display:none!important}`}</style>
        </noscript>
      </head>
      <body>
        {children}
        <PlotMarks />
        <Cursor />
      </body>
      <GoogleAnalytics gaId={GA_ID} />
    </html>
  );
}
