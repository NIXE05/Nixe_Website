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
  // The browser's chrome takes the theme's paper (--th-paper, globals.css); a
  // product layout restates it with its own, and the homepage, which opens on
  // the night hero, with --th-night (app/page.tsx). Dark plates opt themselves
  // into dark form controls locally via `color-scheme: dark` on .plate-ink/-night.
  themeColor: "#F4F6FA",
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
        <XrayLayer />
        <PlotMarks />
        <Cursor />
      </body>
      <GoogleAnalytics gaId={GA_ID} />
    </html>
  );
}
