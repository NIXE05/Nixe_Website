import type { Metadata } from "next";

import { Footer } from "@/components/Footer";

import { ClavisBook } from "../_components/BookPlate";
import { ClavisNav } from "../_components/ClavisNav";

export const metadata: Metadata = {
  title: "Book a Clavis demo · NIXE",
  description: "Pick a time for a Clavis demo on a working hotel, from the front desk to the accounts. The Google Meet invite arrives straight away.",
  alternates: { canonical: "https://nixe.in/clavis/demo" },
};

/* /clavis/demo: the booking plate on its own, the link to put in emails. The same plate closes /clavis. */
export default function ClavisDemoPage() {
  return (
    <>
      <ClavisNav />
      <main className="relative">
        <ClavisBook index="01" />
      </main>
      <Footer sheet="02 / 02" />
    </>
  );
}
