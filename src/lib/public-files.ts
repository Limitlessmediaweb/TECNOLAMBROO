import "server-only";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * File in public/ letti al momento della build: i blocchi con foto e PDF compaiono da soli
 * quando i file vengono aggiunti, senza toccare il codice.
 */
const PUBLIC = join(process.cwd(), "public");
const IMAGE_RE = /\.(jpe?g|png|webp|avif)$/i;

export function publicExists(path: string): boolean {
  return existsSync(join(PUBLIC, path.replace(/^\//, "")));
}

/**
 * Foto «a nome fisso» con versione: in `dir` cerca `<nome>.v<numero>.<ext>` (la versione più alta) e poi
 * `<nome>.<ext>`. Una foto sostituita prende un nome nuovo (es. collaudo.v1812.webp) perché l'ottimizzatore
 * di immagini (in locale e su Vercel) tiene in cache per indirizzo: con lo stesso nome mostrerebbe la vecchia.
 */
export function publicVersioned(dir: string, name: string): string | null {
  const abs = join(PUBLIC, dir);
  if (!existsSync(abs)) return null;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^${esc}(?:\\.v(\\d+))?\\.(?:webp|jpe?g|png)$`, "i");
  const found = readdirSync(abs)
    .map((f) => ({ f, m: re.exec(f) }))
    .filter((x) => x.m)
    .sort((a, b) => Number(b.m![1] ?? -1) - Number(a.m![1] ?? -1));
  return found.length ? `/${dir}/${found[0].f}` : null;
}

/** Immagini di una cartella di public/ (es. "foto/officina"), in ordine alfabetico, come percorsi pubblici. */
export function publicImages(dir: string): string[] {
  const abs = join(PUBLIC, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs)
    .filter((f) => IMAGE_RE.test(f) && !f.startsWith("."))
    .sort()
    .map((f) => `/${dir}/${f}`);
}
