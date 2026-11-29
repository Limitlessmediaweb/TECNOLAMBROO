/**
 * Datasheet PDF del pezzo configurato (A4 verticale, 1 pagina), generato nel browser (29/11/2026).
 *
 * Struttura (ispirata a quella di APEX, vedi APEX-DATASHEET-NOTE.md, ma con grafica e testi nostri):
 *  1. intestazione: logo, «DATASHEET», nome del prodotto, codice di configurazione, numero e data;
 *  2. vista 3D grande (lib/part3d.ts → renderSheetView), con FLANGIA 1 / FLANGIA 2 indicate da
 *     etichette e linee di richiamo e le quote reali della configurazione;
 *  3. «Configurazione» e «Dati tecnici» affiancati: solo righe con un valore reale (lib/datasheet-fields.ts);
 *  4. una sola frase fissa in piccolo e piè di pagina con i dati dell'azienda.
 * Niente vista in sezione (tolta su richiesta del titolare) e nessun segnaposto per i dati mancanti.
 *
 * La pagina è composta in SVG e convertita in immagine ad alta risoluzione: funziona in tutte le lingue
 * del sito senza incorporare font.
 */
import { PRINT } from "@/data/brand";
import type { SheetData, SheetRow } from "./datasheet-fields";
import type { SheetView } from "./part3d";

/** L'unica frase fissa del datasheet (regola del titolare, 29/11/2026). */
export const SHEET_NOTE = "Dati riferiti alla configurazione standard. Valori definitivi confermati in offerta.";

export type SheetInput = {
  code: string;
  data: SheetData;
  /** numero del datasheet, es. DS-261129-1530 */
  number: string;
  date: string;
  /** etichette delle flange con la sigla ufficiale, es. ["FLANGIA 1 · IEC-UBR 100", …] */
  flangeLabels: [string, string | null];
  view: SheetView | null;
  company: { legalName: string; site: string; vat: string; address: string; contact: string };
};

/** Colori del logo (gli stessi di components/ui/LogoTecnolambro.tsx, tema chiaro). */
const LOGO = { blue: "#0070bd", ink: "#1e2128", stripe: "#c9d1d8", green: "#1a9440", red: "#e2231a", grey: "#a1adb7" } as const;

/**
 * Logo Tecnolambro vettoriale (stesso disegno di LogoTecnolambro.tsx, viewBox 540 × 190) in un gruppo
 * SVG, largo `w` punti: nitido a qualunque risoluzione, a differenza del PNG.
 */
function logoSvg(x: number, y: number, w: number): string {
  const k = w / 540;
  const flange = (cx: number, cy: number, size: number) => {
    const h = size / 2;
    const b = size * 0.27 * 1.35;
    return `<rect x="${cx - h}" y="${cy - h}" width="${size}" height="${size}" rx="${size * 0.08}" fill="#fff" stroke="${LOGO.blue}" stroke-width="4"/><circle cx="${cx}" cy="${cy}" r="${size * 0.2}" fill="#fff" stroke="${LOGO.blue}" stroke-width="4"/>${[[-b, -b], [b, -b], [-b, b], [b, b]].map(([dx, dy]) => `<circle cx="${cx + dx}" cy="${cy + dy}" r="${size * 0.045}" fill="${LOGO.blue}"/>`).join("")}`;
  };
  const letters = ["T", "E", "C", "N", "O", "L", "A", "M", "B", "R", "O"];
  const font = `font-family="'Arial Black', 'Archivo Black', Arial, sans-serif"`;
  return `<g transform="translate(${x} ${y}) scale(${k})">${Array.from({ length: 31 }, (_, n) => `<rect x="${20 + n * 16.2}" y="22" width="9" height="96" rx="4.5" fill="${LOGO.stripe}"/>`).join("")}<rect x="44" y="30" width="452" height="11" fill="${LOGO.blue}"/>${flange(30, 36, 34)}${flange(510, 36, 34)}${letters
    .map((l, n) => {
      const cx = 76 + n * 38.8;
      return l === "O" ? flange(cx, 83, 40) : `<text x="${cx}" y="105" text-anchor="middle" ${font} font-size="56" font-weight="900" fill="${LOGO.blue}" stroke="${LOGO.ink}" stroke-width="1.2" paint-order="stroke">${l}</text>`;
    })
    .join("")}<text x="18" y="138" textLength="504" lengthAdjust="spacingAndGlyphs" ${font} font-size="14" font-weight="800" fill="${LOGO.ink}">MANUFACTURER OF TWISTABLE FLEXIBLE AND SEAMLESS FLEXIBLE WAVEGUIDE</text><rect x="18" y="145" width="504" height="3" fill="${LOGO.blue}"/><text x="18" y="172" textLength="504" lengthAdjust="spacingAndGlyphs" ${font} font-size="24" font-weight="800"><tspan fill="${LOGO.green}">components </tspan><tspan fill="#fff" stroke="${LOGO.grey}" stroke-width="1">for microwave </tspan><tspan fill="${LOGO.red}">applications</tspan></text><rect x="18" y="180" width="504" height="3" fill="${LOGO.blue}"/></g>`;
}

const W = 595;
const H = 842;
const M = 34;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Spezza un testo in righe di al più `max` caratteri (si va a capo sugli spazi). */
function wrap(t: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of t.split(/\s+/)) {
    if (line && (line + " " + w).length > max) {
      out.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

export function datasheetSvg(i: SheetInput): string {
  // colori del logo Tecnolambro (blu #0070bd) su un blu notte per testata e piè di pagina
  const P = { ...PRINT, accent: LOGO.blue };
  const NAVY = "#0b1a2a";
  const o: string[] = [];
  type T = { size?: number; weight?: number; fill?: string; anchor?: string; mono?: boolean; spacing?: number };
  const text = (x: number, y: number, s: string, a: T = {}) =>
    o.push(
      `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${a.size ?? 8}" font-weight="${a.weight ?? 400}" fill="${a.fill ?? P.ink}" text-anchor="${a.anchor ?? "start"}"${a.mono ? ` font-family="Consolas, 'JetBrains Mono', 'Courier New', monospace"` : ""}${a.spacing ? ` letter-spacing="${a.spacing}"` : ""}>${esc(s)}</text>`,
    );
  const approxW = (s: string, size: number, mono = false) => s.length * size * (mono ? 0.56 : 0.52);

  o.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Segoe UI', 'Helvetica Neue', Arial, sans-serif">`);
  o.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);

  /* ------------------------------------------------------------ intestazione */
  o.push(`<rect x="0" y="0" width="${W}" height="5" fill="${P.accent}"/>`);
  o.push(logoSvg(M, 16, 168));
  text(W - M, 32, "DATASHEET", { size: 9, weight: 700, fill: P.accent, anchor: "end", spacing: 3.2, mono: true });
  text(W - M, 46, `N. ${i.number}`, { size: 7.5, fill: P.muted, anchor: "end", mono: true });
  text(W - M, 57, i.date, { size: 7.5, fill: P.muted, anchor: "end", mono: true });

  // nome del prodotto e codice di configurazione
  const top = 80;
  text(M, top + 22, i.data.product.it, { size: 22, weight: 800, fill: NAVY, spacing: -0.3 });
  text(M, top + 36, i.data.product.en, { size: 9, fill: P.muted });
  const codeSize = i.code.length > 30 ? 9.5 : 11;
  const cw = approxW(i.code, codeSize, true) + 22;
  const cx = W - M - cw;
  text(W - M, top + 8, "CODICE DI CONFIGURAZIONE / CONFIGURATION CODE", { size: 5.6, weight: 700, fill: P.muted, anchor: "end", spacing: 1 });
  o.push(`<rect x="${cx}" y="${top + 15}" width="${cw}" height="22" rx="3" fill="${NAVY}"/>`);
  text(cx + 11, top + 30, i.code, { size: codeSize, weight: 700, fill: "#ffffff", mono: true, spacing: 0.3 });
  o.push(`<line x1="${M}" y1="${top + 48}" x2="${W - M}" y2="${top + 48}" stroke="${P.line}" stroke-width="0.6"/>`);

  /* ------------------------------------------------------------- vista 3D */
  const vx = M;
  const vy = top + 58;
  const vw = W - 2 * M;
  const v = i.view;
  const vh = v ? Math.round((vw * v.height) / v.width) : 280;
  o.push(`<clipPath id="vclip"><rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" rx="6"/></clipPath>`);
  o.push(`<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" rx="6" fill="#f3f5f7"/>`);
  if (v) {
    o.push(`<image x="${vx}" y="${vy}" width="${vw}" height="${vh}" clip-path="url(#vclip)" preserveAspectRatio="xMidYMid slice" xlink:href="${v.image}" href="${v.image}"/>`);
    const X = (p: { x: number }) => vx + p.x * vw;
    const Y = (p: { y: number }) => vy + p.y * vh;
    // quote reali (lunghezza, gambe, angolo)
    for (const [a, b] of v.dims.lines) o.push(`<line x1="${X(a).toFixed(2)}" y1="${Y(a).toFixed(2)}" x2="${X(b).toFixed(2)}" y2="${Y(b).toFixed(2)}" stroke="${P.accent}" stroke-width="0.7"/>`);
    for (const l of v.dims.labels) {
      const lw = approxW(l.text, 7, true) + 10;
      const x = Math.min(Math.max(X(l) - lw / 2, vx + 4), vx + vw - lw - 4);
      const y = Math.min(Math.max(Y(l) - 7, vy + 4), vy + vh - 18);
      o.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${lw.toFixed(2)}" height="14" rx="7" fill="#ffffff" stroke="${P.accent}" stroke-width="0.7"/>`);
      text(x + lw / 2, y + 9.8, l.text, { size: 7, weight: 700, fill: P.accent, anchor: "middle", mono: true });
    }
    // FLANGIA 1 / FLANGIA 2: etichetta nella fascia alta della vista, linea di richiamo fino alla flangia
    const tags = ([0, 1] as const)
      .map((k) => ({ k, p: v.flanges[k], label: i.flangeLabels[k] }))
      .filter((t): t is { k: 0 | 1; p: { x: number; y: number }; label: string } => Boolean(t.p && t.label));
    const boxes = tags.map((t) => {
      const [title, ...rest] = t.label.split(" · ");
      const sigla = rest.join(" · ");
      const w = Math.max(approxW(title, 6.4) + title.length * 1.2, approxW(sigla, 8.4, true)) + 20;
      return { ...t, title, sigla, w, x: X(t.p) - w / 2 };
    });
    boxes.sort((a, b) => a.x - b.x);
    for (const b of boxes) b.x = Math.min(Math.max(b.x, vx + 10), vx + vw - b.w - 10);
    if (boxes.length === 2 && boxes[0].x + boxes[0].w + 12 > boxes[1].x) {
      const mid = (boxes[0].x + boxes[0].w + boxes[1].x) / 2;
      boxes[0].x = Math.max(vx + 10, mid - 6 - boxes[0].w);
      boxes[1].x = Math.min(vx + vw - boxes[1].w - 10, mid + 6);
    }
    for (const b of boxes) {
      const by = vy + 14;
      const ax = X(b.p);
      const ay = Y(b.p);
      const lx = Math.min(Math.max(ax, b.x + 8), b.x + b.w - 8);
      o.push(`<path d="M${lx.toFixed(2)} ${(by + 30).toFixed(2)} L${lx.toFixed(2)} ${(by + 38).toFixed(2)} L${ax.toFixed(2)} ${(ay - 4).toFixed(2)}" fill="none" stroke="${NAVY}" stroke-width="0.7"/>`);
      o.push(`<circle cx="${ax.toFixed(2)}" cy="${(ay - 2).toFixed(2)}" r="2.2" fill="#ffffff" stroke="${NAVY}" stroke-width="0.9"/>`);
      o.push(`<rect x="${b.x.toFixed(2)}" y="${by}" width="${b.w.toFixed(2)}" height="30" rx="3" fill="#ffffff" stroke="${NAVY}" stroke-width="0.8"/>`);
      o.push(`<rect x="${b.x.toFixed(2)}" y="${by}" width="3" height="30" fill="${P.accent}"/>`);
      text(b.x + 10, by + 11.5, b.title, { size: 6.4, weight: 700, fill: P.accent, spacing: 1.2 });
      text(b.x + 10, by + 23.5, b.sigla, { size: 8.4, weight: 700, fill: NAVY, mono: true });
    }
  }
  text(vx + vw - 10, vy + vh - 9, "VISTA 3D / 3D VIEW", { size: 5.6, weight: 700, fill: P.muted, anchor: "end", spacing: 1.2 });

  /* ------------------------------------------------- configurazione e dati */
  const ty = vy + vh + 22;
  const colW = (vw - 18) / 2;
  const table = (x: number, title: string, en: string, rows: SheetRow[]) => {
    text(x, ty, title.toUpperCase(), { size: 7.4, weight: 800, fill: NAVY, spacing: 1.6 });
    text(x + colW, ty, en.toUpperCase(), { size: 5.6, weight: 600, fill: P.muted, anchor: "end", spacing: 1.2 });
    o.push(`<rect x="${x}" y="${ty + 5}" width="${colW}" height="1.6" fill="${P.accent}"/>`);
    let y = ty + 8;
    const labelW = colW * 0.46;
    rows.forEach((r, n) => {
      const lines = wrap(r.value, Math.floor((colW - labelW - 8) / (7.3 * 0.5)));
      const labels = wrap(r.it, Math.floor((labelW - 8) / (6.7 * 0.5)));
      const h = Math.max(8 + labels.length * 7.6 + 5, 6 + lines.length * 8.8, 17);
      if (n % 2 === 0) o.push(`<rect x="${x}" y="${y}" width="${colW}" height="${h}" fill="#f4f6f8"/>`);
      labels.forEach((l, k) => text(x + 5, y + 8.2 + k * 7.6, l, { size: 6.7, weight: 600, fill: NAVY }));
      text(x + 5, y + 8.2 + labels.length * 7.6 - 0.8, r.en, { size: 5.1, fill: P.muted });
      lines.forEach((l, k) => text(x + labelW, y + 10.4 + k * 8.8, l, { size: 7.3, weight: 600, fill: P.ink, mono: /^(Flangia|Guida)/.test(r.it) }));
      y += h;
    });
    return y;
  };
  table(M, "Configurazione", "Configuration", i.data.config);
  table(M + colW + 18, "Dati tecnici", "Technical data", i.data.tech);

  /* ------------------------------------------------------------ piè di pagina */
  const fy = H - 64;
  text(M, fy - 10, SHEET_NOTE, { size: 6.4, fill: P.muted });
  o.push(`<rect x="0" y="${fy}" width="${W}" height="${H - fy}" fill="${NAVY}"/>`);
  o.push(`<rect x="0" y="${fy}" width="${W}" height="2" fill="${P.accent}"/>`);
  text(M, fy + 20, i.company.legalName, { size: 8.6, weight: 700, fill: "#ffffff" });
  text(M, fy + 32, i.company.address, { size: 6.6, fill: "#b9c6d3" });
  text(M, fy + 43, `${i.company.contact} · P.IVA ${i.company.vat}`, { size: 6.6, fill: "#b9c6d3" });
  text(W - M, fy + 20, i.company.site, { size: 8.6, weight: 700, fill: "#ffffff", anchor: "end" });
  text(W - M, fy + 32, i.code, { size: 6.6, fill: "#b9c6d3", anchor: "end", mono: true });
  text(W - M, fy + 43, `${i.number} · 1/1`, { size: 6.6, fill: "#b9c6d3", anchor: "end", mono: true });
  o.push(`</svg>`);
  return o.join("");
}

async function rasterize(svg: string, w: number, h: number, scale: number): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2D non disponibile");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) throw new Error("PNG non generato");
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** PDF A4 del datasheet: la pagina SVG convertita a 4× (≈ 290 dpi). */
export async function datasheetPdf(input: SheetInput, scale = 4): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const png = await rasterize(datasheetSvg(input), W, H, scale);
  const doc = await PDFDocument.create();
  doc.setTitle(`${input.code} – Datasheet`);
  doc.setAuthor(input.company.legalName);
  doc.setSubject(input.data.product.it);
  const page = doc.addPage([W, H]);
  page.drawImage(await doc.embedPng(png), { x: 0, y: 0, width: W, height: H });
  return doc.save();
}
