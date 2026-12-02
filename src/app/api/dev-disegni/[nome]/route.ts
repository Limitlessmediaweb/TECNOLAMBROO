import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { DISEGNI } from "@/3d/disegni-interni";

/**
 * Immagini dei disegni originali per /dev/confronto. Stanno in docs/disegni-interni/png (NON in public/):
 * escono solo da qui, solo in sviluppo e nelle anteprime. In produzione: 404.
 */
const NOMI = new Set(DISEGNI.map((d) => d.fonte.anteprima.split("/").pop()));

export async function GET(_req: Request, { params }: { params: Promise<{ nome: string }> }) {
  if (process.env.VERCEL_ENV === "production") return new Response("Not found", { status: 404 });
  const { nome } = await params;
  if (!NOMI.has(nome)) return new Response("Not found", { status: 404 });
  try {
    const png = await readFile(join(process.cwd(), "docs", "disegni-interni", "png", `${nome}.png`));
    return new Response(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "private, max-age=3600", "x-robots-tag": "noindex" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
