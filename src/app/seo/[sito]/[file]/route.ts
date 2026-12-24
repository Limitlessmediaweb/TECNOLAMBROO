import { DOMINI, SITI, type Sito } from "@/i18n/domini";
import { ENV } from "@/data/site";
import { sitemapXml } from "@/lib/sitemap";
import { llmsTxt } from "@/lib/llms";

/**
 * robots.txt, sitemap.xml e llms.txt di ogni dominio, pre-generati alla build. src/proxy.ts porta qui
 * /robots.txt, /sitemap.xml e /llms.txt in base all'host; questi percorsi interni non rispondono da soli.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

const FILE = ["robots", "sitemap", "llms"] as const;

export function generateStaticParams() {
  return SITI.flatMap((sito) => FILE.map((file) => ({ sito, file })));
}

/** Fino al lancio (NEXT_PUBLIC_ALLOW_INDEXING=false) blocca tutto; al lancio apre e indica la sitemap del dominio. */
function robotsTxt(sito: Sito): string {
  if (!ENV.allowIndexing) return "User-Agent: *\nDisallow: /\n";
  // /dev/ = pagine di prova (es. /dev/3d): mai nei motori, in nessuna lingua
  return `User-Agent: *\nAllow: /\nDisallow: /dev/\nDisallow: /*/dev/\n\nSitemap: ${DOMINI[sito]}/sitemap.xml\n`;
}

export async function GET(_: Request, { params }: { params: Promise<{ sito: string; file: string }> }) {
  const { sito, file } = (await params) as { sito: Sito; file: (typeof FILE)[number] };
  if (file === "sitemap") return new Response(sitemapXml(sito), { headers: { "Content-Type": "application/xml; charset=utf-8" } });
  return new Response(file === "llms" ? llmsTxt(sito) : robotsTxt(sito), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
