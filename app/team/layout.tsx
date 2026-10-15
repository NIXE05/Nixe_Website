import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Team · NIXE",
  description:
    "NIXE is a two-person consultancy. Meet the co-founders behind the security architecture, AI work and applications we build.",
  openGraph: {
    title: "Team · NIXE",
    description:
      "NIXE is a two-person consultancy. Meet the co-founders behind the security architecture, AI work and applications we build.",
    url: "https://nixe.in/team",
    siteName: "NIXE",
    locale: "en_CA",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Team · NIXE",
    description: "The co-founders behind NIXE.",
  },
};

export default function TeamLayout({ children }: { children: ReactNode }) {
  return children;
}
