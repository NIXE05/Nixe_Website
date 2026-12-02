import { DIRECTORS, director, vcard } from "@/app/clavis/_components/team/directors";

/* "Save contact" on a director's page: their vCard, made once at build from the same list as the page. */

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return DIRECTORS.map((d) => ({ slug: d.slug }));
}

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const d = director((await params).slug);
  if (!d) return new Response("Not found", { status: 404 });
  return new Response(vcard(d), {
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      // Saved under the person's name where the phone downloads it (Android); iPhone opens its contact sheet either way.
      "Content-Disposition": `attachment; filename="${d.name}.vcf"`,
      // The page that links here is noindex; so is the file with the numbers in it.
      "X-Robots-Tag": "noindex",
    },
  });
}
