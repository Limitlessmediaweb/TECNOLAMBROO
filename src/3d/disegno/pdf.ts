/**
 * Scrittura delle tavole: PDF vettoriale con pdf-lib (linee e testi veri, non immagini) e SVG
 * (stesse primitive, per anteprime e controlli). Niente browser.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import type { Tavola } from "./tavola";

const MM = 72 / 25.4;

function colore(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** I font standard dei PDF hanno solo i caratteri WinAnsi: il resto viene sostituito. */
function winAnsi(s: string): string {
  return s
    .replace(/[−‐‑]/g, "-")
    .replace(/→/g, "->")
    .replace(/[≤]/g, "<=")
    .replace(/[≥]/g, ">=")
    .replace(/[^ -~ -ÿ–—‘’“”•…€]/g, "?");
}

/** Accorcia il testo (prima rimpicciolendo fino al 70%) perché stia nella larghezza. */
function adatta(font: PDFFont, testo: string, corpoPt: number, maxPt?: number): { testo: string; corpo: number } {
  if (!maxPt || font.widthOfTextAtSize(testo, corpoPt) <= maxPt) return { testo, corpo: corpoPt };
  const corpo = Math.max(corpoPt * 0.7, (corpoPt * maxPt) / font.widthOfTextAtSize(testo, corpoPt));
  let t = testo;
  while (t.length > 4 && font.widthOfTextAtSize(`${t}…`, corpo) > maxPt) t = t.slice(0, -1);
  return { testo: t === testo ? t : `${t.trimEnd()}…`, corpo };
}

export interface OpzioniPdf {
  /** PNG del logo (public/brand/tecnolambro-wordmark.png); senza, il nome viene scritto in grassetto */
  logo?: Uint8Array;
  /** data del documento (metadati) */
  data: Date;
}

export function tavolaInPdf(tavola: Tavola, opz: OpzioniPdf): Promise<Uint8Array> {
  return tavoleInPdf([tavola], opz);
}

/** Più tavole = più pagine dello stesso PDF. */
export async function tavoleInPdf(tavole: Tavola[], opz: OpzioniPdf): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(tavole[0]?.titolo ?? "Tecnolambro");
  doc.setAuthor("Tecnolambro S.r.l.");
  doc.setCreator("tecnolambro-site · npm run genera:pdf");
  doc.setProducer("pdf-lib");
  doc.setCreationDate(opz.data);
  doc.setModificationDate(opz.data);
  const normale = await doc.embedFont(StandardFonts.Helvetica);
  const grassetto = await doc.embedFont(StandardFonts.HelveticaBold);
  let logo: PDFImage | null = null;
  if (opz.logo) {
    try {
      logo = await doc.embedPng(opz.logo);
    } catch {
      logo = null;
    }
  }
  for (const tavola of tavole) disegnaPagina(doc, tavola, normale, grassetto, logo);
  return doc.save({ useObjectStreams: true });
}

function disegnaPagina(doc: PDFDocument, tavola: Tavola, normale: PDFFont, grassetto: PDFFont, logo: PDFImage | null) {
  const H = tavola.altezza;
  const page = doc.addPage([tavola.larghezza * MM, H * MM]);
  const Y = (y: number) => (H - y) * MM;

  for (const p of tavola.primitive) {
    if (p.t === "linea") {
      page.drawLine({ start: { x: p.x1 * MM, y: Y(p.y1) }, end: { x: p.x2 * MM, y: Y(p.y2) }, thickness: p.spessore * MM, color: colore(p.colore) });
    } else if (p.t === "rett") {
      page.drawRectangle({
        x: p.x * MM,
        y: Y(p.y + p.h),
        width: p.w * MM,
        height: p.h * MM,
        color: p.riempi ? colore(p.riempi) : undefined,
        borderColor: p.bordo ? colore(p.bordo) : undefined,
        borderWidth: p.bordo ? (p.spessore ?? 0.2) * MM : 0,
      });
    } else if (p.t === "logo") {
      if (logo) {
        const k = Math.min((p.w * MM) / logo.width, (p.h * MM) / logo.height);
        page.drawImage(logo, { x: p.x * MM, y: Y(p.y + p.h) + (p.h * MM - logo.height * k) / 2, width: logo.width * k, height: logo.height * k });
      } else {
        page.drawText("TECNOLAMBRO", { x: p.x * MM, y: Y(p.y + p.h * 0.85), size: p.h * MM * 0.95, font: grassetto, color: colore("#111820") });
      }
    } else {
      const font = p.grassetto ? grassetto : normale;
      const a = adatta(font, winAnsi(p.testo), p.corpo * MM * 1.35, p.larghezzaMax ? p.larghezzaMax * MM : undefined);
      const w = font.widthOfTextAtSize(a.testo, a.corpo);
      const x = p.x * MM - (p.allinea === "centro" ? w / 2 : p.allinea === "dx" ? w : 0);
      if (p.sfondo) page.drawRectangle({ x: x - 1.2, y: Y(p.y) - a.corpo * 0.22, width: w + 2.4, height: a.corpo * 1.05, color: rgb(1, 1, 1) });
      page.drawText(a.testo, { x, y: Y(p.y), size: a.corpo, font, color: colore(p.colore) });
    }
  }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Stessa tavola in SVG (larghezze dei testi stimate): anteprime e controlli visivi. */
export function tavolaInSvg(tavola: Tavola): string {
  const out: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tavola.larghezza} ${tavola.altezza}" font-family="Helvetica, Arial, sans-serif"><rect width="100%" height="100%" fill="#fff"/>`];
  for (const p of tavola.primitive) {
    if (p.t === "linea") out.push(`<line x1="${p.x1.toFixed(3)}" y1="${p.y1.toFixed(3)}" x2="${p.x2.toFixed(3)}" y2="${p.y2.toFixed(3)}" stroke="${p.colore}" stroke-width="${p.spessore}" stroke-linecap="round"/>`);
    else if (p.t === "rett") out.push(`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" fill="${p.riempi ?? "none"}" stroke="${p.bordo ?? "none"}" stroke-width="${p.spessore ?? 0.2}"/>`);
    else if (p.t === "logo") out.push(`<text x="${p.x}" y="${p.y + p.h * 0.85}" font-size="${p.h}" font-weight="800">TECNOLAMBRO</text>`);
    else {
      const corpo = p.corpo * 1.35;
      const w = p.testo.length * corpo * 0.5;
      const ancora = p.allinea === "centro" ? "middle" : p.allinea === "dx" ? "end" : "start";
      if (p.sfondo) out.push(`<rect x="${p.x - (p.allinea === "centro" ? w / 2 : 0) - 0.4}" y="${p.y - corpo * 0.82}" width="${w + 0.8}" height="${corpo * 1.05}" fill="#fff"/>`);
      out.push(`<text x="${p.x}" y="${p.y}" font-size="${corpo}" fill="${p.colore}" text-anchor="${ancora}"${p.grassetto ? ' font-weight="700"' : ""}>${esc(p.testo)}</text>`);
    }
  }
  out.push("</svg>");
  return out.join("");
}
