#!/usr/bin/env node
/**
 * REVISIONE-PRODOTTI.pdf (nella radice del progetto): lista di revisione STAMPABILE, A4 verticale, per il
 * titolare. Tutti i prodotti e tutte le flange del sito, da controllare a penna prima della pubblicazione:
 * nomi, sigle, norme, misure WR, flange compatibili, trattamenti e finiture, con «OK / Da correggere» e note.
 *
 * REGOLA TASSATIVA: nel PDF non c'è NESSUNA quota (niente misure in mm) e nessun nome di aziende terze.
 * I campi `fonte` e `daVerificare` dei dati non vengono mai stampati. Lo script rilegge il PDF appena
 * scritto e si ferma con errore se trova «mm», «Ø» o un nome vietato, o se manca un prodotto o una flangia.
 *
 * I dati arrivano dal sito (src/lib/configurazione.ts, src/data/*, messages/it.json): niente è scritto a mano.
 *
 * Uso: node scripts/revisione-prodotti.mjs [--anteprime] [--pagine=3,12,40]
 *   --anteprime   salva in test-output/revisione/ le PNG di alcune pagine (copertina, prodotti, flange, cambio
 *                 di famiglia, ultima) per controllarle a occhio; --pagine=… ne aggiunge altre
 * File temporanei (dati impacchettati, testo estratto, anteprime): solo in test-output/revisione/.
 */
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const ROOT = process.cwd();
const TMP = join(ROOT, "test-output", "revisione");
const OUT = join(ROOT, "REVISIONE-PRODOTTI.pdf");
const ANTEPRIME = process.argv.includes("--anteprime");
const t0 = Date.now();

/* ------------------------------------------------------------------ dati del sito */

mkdirSync(TMP, { recursive: true });
const bundle = join(TMP, "dati.mjs");
await build({
  stdin: {
    contents: `
export { PRODOTTI_ATTIVI, FAMIGLIE_CON_PRODOTTI, misurePer, flangePer, finiturePer, unaSolaFlangia } from "@/lib/configurazione";
export { PRODOTTI, FAMIGLIE } from "@/data/prodotti";
export { FLANGE, flangiaUsabile } from "@/data/flange";
export { FINITURE } from "@/data/finiture";
export { WR } from "@/data/wr";
export { disegnoDi } from "@/3d/disegni-interni";
`,
    resolveDir: ROOT,
    sourcefile: "revisione-entry.ts",
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: bundle,
  alias: { "@": join(ROOT, "src") },
  logLevel: "warning",
});
const M = await import(`${pathToFileURL(bundle).href}?t=${t0}`);

const it = JSON.parse(readFileSync(join(ROOT, "messages", "it.json"), "utf8"));
const msg = it.cfg ?? {};
const nomiMancanti = [];
/** Nome italiano dai messaggi del sito; se manca, il nome nei dati (e lo segnala). */
const daMessaggi = (gruppo, id, riserva, cosa) => {
  const v = msg[gruppo]?.[id];
  if (typeof v === "string" && v.trim()) return v;
  nomiMancanti.push(`${cosa} «${id}» (messages/it.json → cfg.${gruppo}.${id}): usato «${riserva}»`);
  return riserva;
};

const WR_IDX = new Map(M.WR.map((w, i) => [w.id, i]));
const perWR = (a, b) => (WR_IDX.get(a.perWR[0]) ?? 999) - (WR_IDX.get(b.perWR[0]) ?? 999) || a.id.localeCompare(b.id, "it", { numeric: true });
const unici = (lista) => [...new Map(lista.map((x) => [x.id, x])).values()];
const nf = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 3 });
const banda = (w) => `${nf.format(w.fMin)}–${nf.format(w.fMax)} GHz`;

/** Sigle brevi dei prodotti nel codice del pezzo: copia della mappa SIGLA in src/lib/configurazione.ts (non esportata). */
const SIGLA = { dritto: "DR", "curva-e": "CE", "curva-h": "CH", twist: "TW", disassato: "DS", twistabile: "FT", seamless: "FS", terminazione: "TE", pressurizzatore: "PR", spessore: "SP" };
const corto = (s) => s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
const siglaProdotto = (id) => SIGLA[id] ?? (id.startsWith("transizione") ? "TT" : corto(id).slice(0, 4));

const PRODOTTI = M.PRODOTTI_ATTIVI;
const FAMIGLIE = M.FAMIGLIE_CON_PRODOTTI;
const FLANGE = M.FLANGE.filter(M.flangiaUsabile);
const FLANGE_ESCLUSE = M.FLANGE.filter((f) => !M.flangiaUsabile(f));
const nomeFamiglia = new Map(FAMIGLIE.map((f) => [f.id, daMessaggi("famiglie", f.id, f.nome, "famiglia")]));
const nomeProdotto = new Map(PRODOTTI.map((p) => [p.id, daMessaggi("prodotti", p.id, p.nome, "prodotto")]));
const nomeFinitura = new Map(M.FINITURE.map((f) => [f.id, daMessaggi("finiture", f.id, f.nome, "finitura")]));
/** Sigla «bella» della flangia: quella dei nostri disegni se c'è, altrimenti il nome nei dati. */
const nomeFlangia = (f) => M.disegnoDi(f.id)?.sigla ?? f.nome;
/** Tipo di flangia, dal campo `stile`: parole del sito (messages → flangePage.stili), in minuscolo. */
const TIPO = Object.fromEntries(Object.entries({ piana: "piana", gola: "con gola", choke: "choke" }).map(([k, v]) => [k, (it.flangePage?.stili?.[k] ?? v).toLowerCase()]));
const TIPO_DESC = Object.fromEntries(
  Object.entries({ piana: "faccia liscia, accoppiamento diretto", gola: "gola per la guarnizione", choke: "gola choke e gola per la guarnizione" }).map(([k, v]) => [k, (it.flangePage?.stiliDesc?.[k] ?? v).replace(/[.\s]+$/, "")]),
);

/** Gruppi delle finiture, come nella scheda del sito (src/components/schede/SchedaProdotto.tsx). */
const GRUPPI_FIN = [
  ["interno", "trattamento", "interno"],
  ["esterno", "trattamento", "esterno"],
  ["esterno", "verniciatura", "verniciatura"],
  ["esterno", "rivestimento", "rivestimento"],
];
const titoloFin = Object.fromEntries(
  GRUPPI_FIN.map(([, , k]) => {
    const v = msg.finiture?.titolo?.[k];
    if (!v) nomiMancanti.push(`titolo finiture «${k}» (messages/it.json → cfg.finiture.titolo.${k})`);
    return [k, v ?? k];
  }),
);
const REGOLA_FLANGE = msg.finiture?.regolaFlange ?? "Sulla flangia la verniciatura va solo all’esterno, mai all’interno e mai sulla faccia di accoppiamento.";

/** Finiture che si possono scegliere su un insieme di prodotti (unione), gruppo per gruppo, nell'ordine dei dati. */
function finitureDi(prodotti) {
  return GRUPPI_FIN.map(([zona, tipo, chiave]) => {
    const ids = new Set(prodotti.flatMap((p) => M.finiturePer(zona, tipo, p).map((o) => o.id)));
    const opzioni = M.FINITURE.filter((o) => ids.has(o.id));
    // trattamenti: tutte le scelte, anche «Nessun trattamento»; verniciatura e rivestimento: solo le scelte vere
    const vere = tipo === "trattamento" ? opzioni : opzioni.filter((o) => !/nessun/.test(o.id));
    const testo = vere.length ? vere.map((o) => nomeFinitura.get(o.id)).join(" · ") : tipo === "verniciatura" ? "non prevista" : tipo === "rivestimento" ? "non previsto" : "nessuna scelta";
    return { chiave, titolo: titoloFin[chiave], testo };
  });
}

/** Flange del prodotto, lato per lato (le transizioni hanno il lato B in un'altra misura). */
function latiDi(p) {
  const misure = M.misurePer(p);
  const a = unici(misure.flatMap((w) => M.flangePer(p, w.id)));
  const wr2 = typeof p.parametri.wr2 === "string" ? p.parametri.wr2 : null;
  if (!wr2) return [{ etichetta: null, flange: a }];
  return [
    { etichetta: `Lato A · guida ${misure.map((w) => w.id).join(", ")}`, flange: a },
    { etichetta: `Lato B · guida ${wr2}`, flange: M.flangePer(p, wr2) },
  ];
}

/* famiglie di flange: prima IEC / EIA nell'ordine dei dati, poi le MIL-DTL-3922 in ordine di numero */
const isMil = (g) => g.startsWith("MIL");
const gruppiVisti = [...new Set(FLANGE.map((f) => f.famigliaNorma))];
const ORDINE_GRUPPI = [...gruppiVisti.filter((g) => !isMil(g)), ...gruppiVisti.filter(isMil).sort((a, b) => a.localeCompare(b, "it", { numeric: true }))];
const perGruppo = (flange) =>
  ORDINE_GRUPPI.map((g) => ({ gruppo: g, flange: flange.filter((f) => f.famigliaNorma === g).sort(perWR) })).filter((x) => x.flange.length);
const FAMIGLIE_FLANGE = perGruppo(FLANGE);

/** Prodotti su cui la flangia si monta (lato A o lato B). */
const montataSu = new Map(FLANGE.map((f) => [f.id, []]));
for (const p of PRODOTTI) for (const id of new Set(latiDi(p).flatMap((l) => l.flange.map((f) => f.id)))) montataSu.get(id)?.push(p);

/* ------------------------------------------------------------------ stranezze nei dati (per il report) */

const stranezze = [];
for (const p of PRODOTTI) {
  const vuote = M.misurePer(p).filter((w) => !M.flangePer(p, w.id).length).map((w) => w.id);
  if (vuote.length) stranezze.push(`prodotto «${p.id}»: nessuna flangia compatibile in ${vuote.join(", ")}`);
  const sconosciute = p.misureWR.filter((w) => !WR_IDX.has(w));
  if (sconosciute.length) stranezze.push(`prodotto «${p.id}»: misure non presenti nella tabella WR: ${sconosciute.join(", ")}`);
  for (const l of latiDi(p)) if (!l.flange.length) stranezze.push(`prodotto «${p.id}»: nessuna flangia compatibile${l.etichetta ? ` (${l.etichetta})` : ""}`);
  if (!nomeFamiglia.has(p.famiglia)) stranezze.push(`prodotto «${p.id}»: famiglia «${p.famiglia}» non in elenco`);
  if (GRUPPI_FIN.slice(0, 2).some(([z, t]) => !M.finiturePer(z, t, p).length)) stranezze.push(`prodotto «${p.id}»: un gruppo di trattamenti senza scelte`);
}
const orfane = FLANGE.filter((f) => !montataSu.get(f.id).length).map((f) => f.id);
if (orfane.length) stranezze.push(`flange che non si montano su nessun prodotto (${orfane.length}): ${orfane.join(", ")}`);
const famVuote = M.FAMIGLIE.filter((f) => !FAMIGLIE.some((x) => x.id === f.id)).map((f) => f.id);
if (famVuote.length) stranezze.push(`famiglie senza prodotti attivi: ${famVuote.join(", ")}`);
const spenti = M.PRODOTTI.filter((p) => !PRODOTTI.includes(p)).map((p) => p.id);
if (spenti.length) stranezze.push(`prodotti nei dati ma non attivi (non stampati): ${spenti.join(", ")}`);
if (FLANGE_ESCLUSE.length) stranezze.push(`flange non usabili (dati incompleti, non stampate nelle tabelle): ${FLANGE_ESCLUSE.map((f) => f.id).join(", ")}`);
const wrSenzaFlange = M.WR.filter((w) => !FLANGE.some((f) => f.perWR.includes(w.id))).map((w) => w.id);
if (wrSenzaFlange.length) stranezze.push(`misure WR senza nessuna flangia usabile: ${wrSenzaFlange.join(", ")}`);
const piuWR = FLANGE.filter((f) => f.perWR.length !== 1).map((f) => f.id);
if (piuWR.length) stranezze.push(`flange con più di una guida (o nessuna): ${piuWR.join(", ")}`);
const perSigla = new Map();
for (const p of PRODOTTI) perSigla.set(siglaProdotto(p.id), [...(perSigla.get(siglaProdotto(p.id)) ?? []), p.id]);
const sigleDoppie = [...perSigla].filter(([, l]) => l.length > 1).map(([s, l]) => `${s} = ${l.join(" / ")}`);
if (sigleDoppie.length) stranezze.push(`stessa sigla nel codice per più prodotti: ${sigleDoppie.join("; ")}`);
const nomiDiversi = PRODOTTI.filter((p) => nomeProdotto.get(p.id) !== p.nome).map((p) => `${p.id}: sito «${nomeProdotto.get(p.id)}» / dati «${p.nome}»`);

/* ------------------------------------------------------------------ PDF: basi */

const MM = 72 / 25.4;
const PW = 595.28;
const PH = 841.89;
const MG = 15 * MM;
const W = PW - 2 * MG;
const TOP = MG + 24; // sotto l'intestazione
const BOTTOM = PH - MG - 20; // sopra il piè di pagina
const NERO = rgb(0, 0, 0);
const GRIGIO = rgb(0.38, 0.38, 0.38);
const FONDO = rgb(0.88, 0.88, 0.88);
const FONDO_CHIARO = rgb(0.94, 0.94, 0.94);
const BIANCO = rgb(1, 1, 1);

const pdf = await PDFDocument.create();
const F = {
  r: await pdf.embedFont(StandardFonts.Helvetica),
  b: await pdf.embedFont(StandardFonts.HelveticaBold),
  i: await pdf.embedFont(StandardFonts.HelveticaOblique),
  s: await pdf.embedFont(StandardFonts.Symbol), // solo per la freccia «→» dei nomi delle transizioni
};
const oggi = new Date();
const DATA = oggi.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
const TITOLO = "Revisione prodotti e flange – Tecnolambro";
pdf.setTitle(TITOLO);
pdf.setAuthor("Tecnolambro");
pdf.setCreator("scripts/revisione-prodotti.mjs");
pdf.setProducer("Tecnolambro");
pdf.setLanguage("it-IT");
pdf.setCreationDate(oggi);

const avvisi = new Set();
const codificabile = new Map();
const NBSP = String.fromCharCode(160);
/** Tiene solo i caratteri che Helvetica (WinAnsi) sa scrivere; «→» resta e va nel font Symbol. */
function sano(testo) {
  let out = "";
  for (const ch of String(testo).replace(/\s*→\s*/g, `${NBSP}→${NBSP}`).replace(/☐/g, "")) {
    if (ch === "→" || ch === NBSP || ch === " ") {
      out += ch;
      continue;
    }
    if (!codificabile.has(ch)) {
      try {
        F.r.encodeText(ch);
        codificabile.set(ch, ch);
      } catch {
        const sost = { "×": "x", "≤": "<=", "≥": ">=", "←": "<", "−": "-", "\t": " ", "\n": " " }[ch] ?? "?";
        codificabile.set(ch, sost);
        avvisi.add(`carattere non stampabile sostituito: «${ch}» → «${sost}»`);
      }
    }
    out += codificabile.get(ch);
  }
  return out;
}
/**
 * Larghezza vera del testo stampato. pdf-lib, quando misura, toglie il kerning («Tw», «AV»…) ma quando scrive
 * non lo applica: la sua misura è un po' più stretta del testo sulla carta. Qui si sommano le lettere una a una.
 */
const larghezzeLettere = new Map();
function largo(f, testo, size) {
  let tot = 0;
  for (const ch of testo) {
    const k = f + ch;
    if (!larghezzeLettere.has(k)) larghezzeLettere.set(k, F[f].widthOfTextAtSize(ch, 1000));
    tot += larghezzeLettere.get(k);
  }
  return (tot * size) / 1000;
}
/** Tiene unita una sigla con spazi dentro (es. «CPR 2300 F»): non va mai a capo a metà. */
const unita = (s) => String(s).replace(/ /g, NBSP);

/**
 * A capo automatico. `runs` = [[font, testo], …] (font: r normale, b grassetto, i corsivo).
 * Si va a capo solo sugli spazi normali: gli spazi «uniti» (NBSP) tengono insieme una sigla o «WR-137 → WR-112».
 * Ritorna le righe: { seg: [{ f, t, w }], w } con i pezzi già uniti per font.
 */
function componi(runs, size, maxW) {
  const sp = largo("r", " ", size);
  const blocchi = [];
  for (const [f, testo] of runs) {
    for (const grezza of sano(testo).split(/ +/)) {
      if (!grezza) continue;
      const seg = [];
      for (const pezzo of grezza.replaceAll(NBSP, " ").split(/(→)/)) {
        if (!pezzo) continue;
        const ff = pezzo === "→" ? "s" : f;
        seg.push({ f: ff, t: pezzo, w: largo(ff, pezzo, size) });
      }
      const w = seg.reduce((t, x) => t + x.w, 0);
      if (w > maxW + 0.01) avvisi.add(`testo più largo della colonna: «${grezza.replaceAll(NBSP, " ")}»`);
      blocchi.push({ seg, w });
    }
  }
  const gruppi = [];
  let riga = [];
  let larga = 0;
  for (const u of blocchi) {
    const piu = (riga.length ? sp : 0) + u.w;
    if (riga.length && larga + piu > maxW) {
      gruppi.push(riga);
      riga = [u];
      larga = u.w;
    } else {
      riga.push(u);
      larga += piu;
    }
  }
  if (riga.length) gruppi.push(riga);
  return gruppi.map((unitaRiga) => {
    const seg = [];
    unitaRiga.forEach((u, i) => {
      u.seg.forEach((x, k) => {
        let { f, t, w } = x;
        if (i > 0 && k === 0) {
          const ultimo = seg.at(-1);
          if (ultimo.f !== "s") {
            ultimo.t += " ";
            ultimo.w += sp;
          } else {
            t = ` ${t}`;
            w += sp;
          }
        }
        const ultimo = seg.at(-1);
        if (ultimo && ultimo.f === f) {
          ultimo.t += t;
          ultimo.w += w;
        } else seg.push({ f, t, w });
      });
    });
    return { seg, w: seg.reduce((t, x) => t + x.w, 0) };
  });
}
const larghezza = (riga) => riga?.w ?? 0;

/** Scrive le righe composte; yTop = bordo alto della prima riga (coordinate dall'alto della pagina). */
function scrivi(page, righe, x, yTop, size, lead, colore = NERO) {
  righe.forEach((riga, i) => {
    let cx = x;
    const yb = yTop + size * 0.78 + i * lead;
    for (const s of riga.seg) {
      page.drawText(s.t, { x: cx, y: PH - yb, font: F[s.f], size, color: colore });
      cx += s.w;
    }
  });
}
/** Paragrafo già misurato. */
const par = (runs, size, maxW, lead = size * 1.22) => {
  const righe = componi(runs, size, maxW);
  return { righe, size, lead, h: righe.length * lead };
};
/** Più paragrafi uno sotto l'altro. */
const pila = (paragrafi, spazio = 0) => ({
  h: paragrafi.reduce((s, p) => s + p.h, 0) + spazio * Math.max(0, paragrafi.length - 1),
  scrivi(page, x, yTop, colore) {
    let y = yTop;
    for (const p of paragrafi) {
      scrivi(page, p.righe, x, y, p.size, p.lead, colore);
      y += p.h + spazio;
    }
  },
});
/** Una riga sola, a sinistra o allineata a destra. */
function riga1(page, runs, x, yTop, size, { destra = false, colore = NERO } = {}) {
  const r = componi(runs, size, 1e6)[0];
  if (!r) return 0;
  scrivi(page, [r], destra ? x - larghezza(r) : x, yTop, size, size, colore);
  return larghezza(r);
}
const linea = (page, x1, y1, x2, y2, spessore = 0.5, colore = NERO, tratteggio) =>
  page.drawLine({ start: { x: x1, y: PH - y1 }, end: { x: x2, y: PH - y2 }, thickness: spessore, color: colore, ...(tratteggio ? { dashArray: tratteggio } : {}) });
const rett = (page, x, yTop, w, h, { fondo, bordo, spessore = 0.7 } = {}) =>
  page.drawRectangle({ x, y: PH - yTop - h, width: w, height: h, ...(fondo ? { color: fondo } : {}), ...(bordo ? { borderColor: bordo, borderWidth: spessore } : {}) });
/** Casella vuota da barrare (un rettangolo: il font standard non ha il simbolo). */
const casella = (page, x, yTop, lato = 9) => rett(page, x, yTop, lato, lato, { fondo: BIANCO, bordo: NERO, spessore: 0.9 });
/** Riga tratteggiata per scrivere a penna. */
const rigaNote = (page, x1, x2, y) => linea(page, x1, y, x2, y, 0.6, GRIGIO, [1.2, 2.2]);
/** «☐ OK   ☐ Da correggere» in orizzontale; ritorna la x dopo l'ultima scritta. */
function caselle(page, x, yTop, size = 9) {
  casella(page, x, yTop);
  let cx = x + 13;
  cx += riga1(page, [["b", "OK"]], cx, yTop + 0.5, size) + 16;
  casella(page, cx, yTop);
  cx += 13;
  cx += riga1(page, [["b", "Da correggere"]], cx, yTop + 0.5, size);
  return cx;
}

/* ------------------------------------------------------------------ PDF: pagine */

const pagine = []; // { page, sezione, voci: [] } — intestazione e piè di pagina si disegnano alla fine
let cur = null;
let y = TOP;
/** Prova di impaginazione: si contano le pagine senza disegnare niente (vedi la sezione delle flange). */
let prova = false;
let pagineFinte = 0;
const PAGINA_FINTA = { drawText() {}, drawLine() {}, drawRectangle() {} };
function nuovaPagina(sezione) {
  cur = { page: prova ? PAGINA_FINTA : pdf.addPage([PW, PH]), sezione, voci: [] };
  if (prova) pagineFinte++;
  else pagine.push(cur);
  y = TOP;
  return cur;
}
const resto = () => BOTTOM - y;
const PIENA = BOTTOM - TOP;
const segna = (voce) => {
  if (voce && !cur.voci.includes(voce)) cur.voci.push(voce);
};
const numeroPagina = () => pagine.length + pagineFinte;

/** Fascia nera con il nome della famiglia. */
function fascia(titolo, destra, { segue = false } = {}) {
  const h = 21;
  rett(cur.page, MG, y, W, h, segue ? { fondo: FONDO, bordo: NERO, spessore: 0.8 } : { fondo: NERO });
  riga1(cur.page, [["b", titolo], ...(segue ? [["i", "(segue)"]] : [])], MG + 8, y + 5.2, 11.5, { colore: segue ? NERO : BIANCO });
  if (destra) riga1(cur.page, [["r", destra]], MG + W - 8, y + 6.5, 8.5, { destra: true, colore: segue ? NERO : BIANCO });
  y += h;
}
const ALTEZZA_FASCIA = 21;

/** Titolo grande di sezione con due righe di spiegazione. */
function titoloSezione(titolo, paragrafi) {
  riga1(cur.page, [["b", titolo]], MG, y, 18);
  y += 24;
  linea(cur.page, MG, y, MG + W, y, 1.6);
  y += 7;
  for (const runs of paragrafi) {
    const p = par(runs, 9.5, W, 12.2);
    scrivi(cur.page, p.righe, MG, y, p.size, p.lead);
    y += p.h + 3;
  }
  y += 6;
}

/**
 * Mette un blocco fatto di righe indivisibili { h, draw(page, yTop) } dentro una cornice.
 * Il blocco non si spezza: se non ci sta va alla pagina dopo. Solo se è più alto di una pagina
 * intera continua sulla pagina seguente, con il titolo «(segue)».
 * `prima` = altezza di una fascia che deve restare attaccata al blocco (disegnata da `disegnaPrima`).
 */
function blocco(righe, { sezione, voce, prima = 0, disegnaPrima, titoloSegue }) {
  const tot = righe.reduce((s, r) => s + r.h, 0);
  if (prima + tot > resto() && (prima + tot <= PIENA || resto() < PIENA * 0.6)) nuovaPagina(sezione);
  if (disegnaPrima) disegnaPrima();
  segna(voce);
  let y0 = y;
  const cornice = () => rett(cur.page, MG, y0, W, y - y0, { bordo: NERO, spessore: 0.9 });
  for (const r of righe) {
    if (r.h > resto()) {
      cornice();
      nuovaPagina(sezione);
      segna(voce);
      y0 = y;
      if (titoloSegue) {
        rett(cur.page, MG, y, W, 18, { fondo: FONDO });
        riga1(cur.page, [...titoloSegue, ["i", "(segue)"]], MG + 7, y + 4.5, 10);
        y += 18;
      }
    }
    r.draw(cur.page, y);
    y += r.h;
  }
  cornice();
  y += 12;
}

/* ------------------------------------------------------------------ copertina (riempita alla fine) */

const copertina = nuovaPagina("copertina");
const SEZ_FINE = "Misure WR e note generali";
const indice = { wr: 0, prodotti: [0, 0], flange: [0, 0], note: 0, famiglie: new Map(), gruppi: new Map() };

/* ------------------------------------------------------------------ misure WR (tabella sull'ultima pagina) */

function tabellaMisureWR() {
  const colonne = 2;
  const perCol = Math.ceil(M.WR.length / colonne);
  const lc = W / colonne;
  const hr = 12.5;
  const cx = [8, 78, 128, 182]; // WR, IEC, WG, banda
  const righe = [];
  righe.push({
    h: 16,
    draw(page, yt) {
      rett(page, MG, yt, W, 16, { fondo: FONDO });
      for (let c = 0; c < colonne; c++) {
        const x = MG + c * lc;
        ["Misura", "IEC", "WG", "Banda"].forEach((t, i) => riga1(page, [["b", t]], x + cx[i], yt + 4, 8.5));
        if (c) linea(page, x, yt, x, yt + 16 + perCol * hr + 4, 0.5);
      }
    },
  });
  for (let r = 0; r < perCol; r++) {
    righe.push({
      h: hr + (r === perCol - 1 ? 4 : 0),
      draw(page, yt) {
        for (let c = 0; c < colonne; c++) {
          const w = M.WR[c * perCol + r];
          if (!w) continue;
          const x = MG + c * lc;
          riga1(page, [["b", w.id]], x + cx[0], yt + 3, 9);
          riga1(page, [["r", w.iec]], x + cx[1], yt + 3, 9);
          riga1(page, [["r", w.wg]], x + cx[2], yt + 3, 9);
          riga1(page, [["r", banda(w)]], x + cx[3], yt + 3, 9);
        }
        if (r) linea(page, MG, yt, MG + W, yt, 0.25, GRIGIO);
      },
    });
  }
  righe.push(rigaControllo(2));
  titoloSezione("MISURE WR", [[["r", `Le ${M.WR.length} misure di guida rettangolare usate nel sito, con le sigle IEC e WG e la banda di frequenza consigliata. Controllare che sigle e bande siano giuste.`]]]);
  y -= 2;
  blocco(righe, { sezione: SEZ_FINE, voce: null });
}

/** Riga finale di un blocco: caselle «OK / Da correggere» e righe tratteggiate per le note. */
function rigaControllo(nRighe, passo = 18) {
  const h = 22 + nRighe * passo + 5;
  return {
    h,
    draw(page, yt) {
      linea(page, MG, yt, MG + W, yt, 0.9);
      riga1(page, [["b", "Controllo:"]], MG + 7, yt + 7.5, 9);
      caselle(page, MG + 62, yt + 7);
      const xNote = MG + 7 + riga1(page, [["b", "Note:"]], MG + 7, yt + 22 + passo - 11, 9) + 5;
      for (let i = 0; i < nRighe; i++) rigaNote(page, i === 0 ? xNote : MG + 7, MG + W - 7, yt + 22 + (i + 1) * passo - 3);
    },
  };
}

/* ------------------------------------------------------------------ prodotti */

const LW = 116; // colonna delle etichette nei blocchi dei prodotti
function rigaCampo(etichetta, paragrafi, { sopra = 4, sotto = 3, filo = true } = {}) {
  const lab = par([["b", etichetta]], 8.5, LW - 14, 10.5);
  const val = pila(paragrafi, 1.5);
  const h = sopra + Math.max(lab.h, val.h) + sotto;
  return {
    h,
    draw(page, yt) {
      if (filo) linea(page, MG, yt, MG + W, yt, 0.25, GRIGIO);
      scrivi(page, lab.righe, MG + 7, yt + sopra + 0.4, lab.size, lab.lead);
      val.scrivi(page, MG + LW, yt + sopra);
    },
  };
}

/** Sigle di un gruppo. Le MIL hanno tutte lo stesso inizio: si scrive intero solo la prima volta («M3922/52-001, -002, …»). */
function sigleGruppo(flange) {
  let prefisso = null;
  return flange
    .map((f) => {
      const bella = nomeFlangia(f);
      const m = /^(M\d+\/\d+)(-\d+)$/.exec(f.nome);
      if (!m) return unita(bella);
      const base = m[1] === prefisso ? m[2] : f.nome;
      prefisso = m[1];
      return unita(bella !== f.nome ? `${base} (${bella})` : base);
    })
    .join(", ");
}

/** Tabella «gruppo di norma · sigle» dentro il blocco di un prodotto; `size` = corpo delle sigle. */
function righeFlange(p, size) {
  const lead = size * 1.17;
  const lati = latiDi(p);
  const tutte = unici(lati.flatMap((l) => l.flange));
  const wr2 = typeof p.parametri.wr2 === "string";
  const quante = M.unaSolaFlangia(p) ? "una sola flangia sul pezzo (l’altra estremità è chiusa)" : wr2 ? "due flange sul pezzo, una per ogni misura" : "due flange sul pezzo, A e B, scelte separatamente";
  const gruppi = lati.map((lato) =>
    perGruppo(lato.flange).map((g) => {
      const norme = [...new Set(g.flange.map((f) => f.standard))];
      // MIL: il nome del gruppo è l'inizio della norma, basta la norma
      const etichetta = norme.length === 1 && norme[0].startsWith(g.gruppo) ? [["b", unita(norme[0])], ["r", `(${g.flange.length})`]] : [["b", unita(g.gruppo)], ["r", unita(`· ${norme.join(", ")}`)], ["r", `(${g.flange.length})`]];
      return { etichetta, flange: g.flange };
    }),
  );
  const xG = MG + 7;
  const wG = Math.max(...gruppi.flat().map((g) => larghezza(componi(g.etichetta, size, 1e6)[0]))) + 10;
  const xS = xG + wG;
  const wS = MG + W - 7 - xS;
  const righe = [];
  righe.push({
    h: 17,
    draw(page, yt) {
      linea(page, MG, yt, MG + W, yt, 0.25, GRIGIO);
      rett(page, MG + 0.45, yt + 0.2, W - 0.9, 16.6, { fondo: FONDO_CHIARO });
      riga1(page, [["b", "Flange compatibili"], ["r", `·  ${tutte.length} flange in ${new Set(tutte.map((f) => f.famigliaNorma)).size} gruppi di norma  ·  ${quante}`]], xG, yt + 4.2, 8.5);
    },
  });
  lati.forEach((lato, il) => {
    if (lato.etichetta) {
      righe.push({
        h: 15,
        draw(page, yt) {
          linea(page, MG, yt, MG + W, yt, 0.5);
          riga1(page, [["b", lato.etichetta], ["r", `·  ${lato.flange.length} flange`]], xG, yt + 4, 8.5);
        },
      });
    }
    for (const g of gruppi[il]) {
      const pG = par(g.etichetta, size, wG - 4, lead);
      const pS = par([["r", sigleGruppo(g.flange)]], size, wS, lead);
      righe.push({
        h: Math.max(pG.h, pS.h) + 2.8,
        draw(page, yt) {
          linea(page, MG, yt, MG + W, yt, 0.25, GRIGIO);
          scrivi(page, pG.righe, xG, yt + 1.8, size, lead);
          scrivi(page, pS.righe, xS, yt + 1.8, size, lead);
        },
      });
    }
  });
  return righe;
}

function bloccoProdotto(p, n, size) {
  const nome = nomeProdotto.get(p.id);
  const misure = M.misurePer(p);
  const wr2 = typeof p.parametri.wr2 === "string" ? p.parametri.wr2 : null;
  const wV = W - LW - 7;
  const righe = [];
  righe.push({
    h: 25,
    draw(page, yt) {
      rett(page, MG, yt, W, 25, { fondo: FONDO });
      riga1(page, [["b", `${n}. ${nome}`]], MG + 7, yt + 6.5, 12.5);
      riga1(page, [["r", "Riferimento:"], ["b", p.id], ["r", " ·  Sigla nel codice:"], ["b", siglaProdotto(p.id)]], MG + W - 7, yt + 8.5, 8.5, { destra: true });
    },
  });
  const elenco = misure.map((w) => unita(w.id)).join(", ");
  let parMisure;
  if (wr2) {
    parMisure = [
      par([["r", "Lato A:"], ["b", elenco], ["r", ` ·  Lato B:`], ["b", wr2]], 9.5, wV, 11.8),
    ];
  } else if (misure.length > 4) {
    parMisure = [par([["b", unita(`${misure[0].id} … ${misure.at(-1).id}`)], ["r", unita(`(${misure.length} misure):`)], ["r", elenco]], 9.5, wV, 11.8)];
  } else {
    parMisure = [par([["b", elenco], ["r", `(${misure.length} ${misure.length === 1 ? "misura" : "misure"})`]], 9.5, wV, 11.8)];
  }
  righe.push(rigaCampo("Misure WR disponibili", parMisure, { filo: false }));
  righe.push(...righeFlange(p, size));
  finitureDi([p]).forEach((g, i) => {
    righe.push(rigaCampo(g.titolo, [par([["r", g.testo]], 9.5, wV, 11.8)], i === 0 ? { sopra: 5, sotto: 2 } : { filo: false, sopra: 1, sotto: 2 }));
  });
  righe[righe.length - 1].h += 2;
  righe.push(rigaControllo(3, 17));
  return righe;
}

nuovaPagina("Prodotti");
indice.prodotti[0] = numeroPagina();
// titolo di sezione basso, perché il primo prodotto (con tutte le flange) riempie la pagina
riga1(cur.page, [["b", "PRODOTTI"]], MG, y, 16);
riga1(cur.page, [["r", `${PRODOTTI.length} prodotti in ${FAMIGLIE.length} famiglie · misure WR, flange compatibili, trattamenti e finiture`]], MG + W, y + 5.5, 9, { destra: true });
y += 20;
linea(cur.page, MG, y, MG + W, y, 1.6);
y += 6;
const H_TITOLO_PRODOTTI = y - TOP;
/** Altezza massima di un prodotto perché stia in una pagina anche sotto il titolo di sezione e la fascia della famiglia. */
const LIMITE_PRODOTTO = PIENA - H_TITOLO_PRODOTTI - ALTEZZA_FASCIA - 5 - 1;
const CORPI_SIGLE = [9, 8.8, 8.6, 8.4, 8.2, 8, 7.8, 7.6, 7.4];
let nProdotto = 0;
const corpiUsati = [];
for (const fam of FAMIGLIE) {
  const prodotti = PRODOTTI.filter((p) => p.famiglia === fam.id);
  const nomeFam = nomeFamiglia.get(fam.id);
  prodotti.forEach((p, i) => {
    nProdotto++;
    // il corpo più grande con cui il prodotto sta in una pagina
    let righe;
    let corpo;
    for (corpo of CORPI_SIGLE) {
      righe = bloccoProdotto(p, nProdotto, corpo);
      if (righe.reduce((s, r) => s + r.h, 0) <= LIMITE_PRODOTTO) break;
    }
    corpiUsati.push(`${p.id} ${corpo}`);
    if (righe.reduce((s, r) => s + r.h, 0) > LIMITE_PRODOTTO) avvisi.add(`il prodotto «${p.id}» non sta in una pagina: continua sulla pagina dopo`);
    blocco(righe, {
      sezione: "Prodotti",
      voce: nomeFam,
      prima: i === 0 ? ALTEZZA_FASCIA + 5 : 0,
      disegnaPrima:
        i === 0
          ? () => {
              indice.famiglie.set(fam.id, numeroPagina());
              fascia(`Famiglia: ${nomeFam}`, `${prodotti.length} ${prodotti.length === 1 ? "prodotto" : "prodotti"}`);
              y += 5;
            }
          : undefined,
      titoloSegue: [["b", `${nProdotto}. ${nomeProdotto.get(p.id)}`]],
    });
  });
}
indice.prodotti[1] = numeroPagina();

/* ------------------------------------------------------------------ flange */

const COL = [18, 108, 128, 150, 0]; // n. · flangia · si monta su · trattamenti e finiture · controllo e note
COL[4] = W - COL[0] - COL[1] - COL[2] - COL[3];
const XC = COL.reduce((a, w, i) => [...a, a[i] + w], [MG]);
const TESTATA = ["N.", "Flangia", "Si monta su", "Trattamenti e finiture", "Controllo e note"];
const H_TESTATA = 15;
function testataFlange() {
  rett(cur.page, MG, y, W, H_TESTATA, { fondo: FONDO, bordo: NERO, spessore: 0.8 });
  TESTATA.forEach((t, i) => {
    riga1(cur.page, [["b", t]], XC[i] + (i === 0 ? 2.5 : 5), y + 4, 8);
    if (i) linea(cur.page, XC[i], y, XC[i], y + H_TESTATA, 0.5);
  });
  y += H_TESTATA;
}

const S_FL = 7.6; // corpo delle colonne fitte della tabella flange
const L_FL = 8.9;
const corta = (titolo) => {
  const t = titolo.replace(/^Trattamento\s+/i, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
};
function rigaFlangia(f, n, aria) {
  const prodotti = montataSu.get(f.id);
  const wc = COL[1] - 10;
  const c1 = pila(
    [
      par([["b", unita(nomeFlangia(f))]], 10, wc, 12),
      par([["r", "Sigla:"], ["b", unita(f.id)]], S_FL + 0.4, wc, L_FL + 0.3),
      par([["r", "Norma:"], ["r", unita(f.standard)]], S_FL + 0.4, wc, L_FL + 0.3),
      par([["r", `Tipo: ${TIPO[f.stile] ?? f.stile}`]], S_FL + 0.4, wc, L_FL + 0.3),
      par([["r", "Guida:"], ["b", f.perWR.map(unita).join(", ")]], S_FL + 0.4, wc, L_FL + 0.3),
    ],
    0.6,
  );
  const c2 = pila([par([["r", prodotti.length ? prodotti.map((p) => nomeProdotto.get(p.id)).join(", ") : "nessun prodotto"]], S_FL, COL[2] - 10, L_FL)]);
  const fin = finitureDi(prodotti);
  const stessi = fin[0].testo === fin[1].testo;
  const voci = stessi ? [{ titolo: `${corta(fin[0].titolo)} ed esterno`, testo: fin[0].testo }, fin[2], fin[3]] : [{ ...fin[0], titolo: corta(fin[0].titolo) }, { ...fin[1], titolo: corta(fin[1].titolo) }, fin[2], fin[3]];
  const c3 = pila(voci.map((g) => par([["b", `${g.titolo}:`], ["r", g.testo]], S_FL, COL[3] - 10, L_FL)), 1);
  const h = Math.max(c1.h, c2.h, c3.h, 44) + aria;
  return {
    h,
    draw(page, yt) {
      rett(page, MG, yt, W, h, { bordo: NERO, spessore: 0.6 });
      for (let i = 1; i < 5; i++) linea(page, XC[i], yt, XC[i], yt + h, 0.4);
      riga1(page, [["r", String(n)]], XC[0] + 2.5, yt + 6, 7, { colore: GRIGIO });
      c1.scrivi(page, XC[1] + 5, yt + 4);
      c2.scrivi(page, XC[2] + 5, yt + 5);
      c3.scrivi(page, XC[3] + 5, yt + 5);
      // controllo e note
      const x = XC[4] + 5;
      const xf = XC[5] - 5;
      casella(page, x, yt + 5.5, 8);
      const dopoOk = x + 11 + riga1(page, [["b", "OK"]], x + 11, yt + 6, 7.6) + 7;
      casella(page, dopoOk, yt + 5.5, 8);
      const fine = dopoOk + 11 + riga1(page, [["b", "Da correggere"]], dopoOk + 11, yt + 6, 7.6);
      if (fine > xf + 0.5) avvisi.add("tabella flange: «Da correggere» esce dalla colonna");
      riga1(page, [["r", "Note:"]], x, yt + 21, 7.5, { colore: GRIGIO });
      rigaNote(page, x + 22, xf, yt + 28.5);
      for (let yy = yt + 28.5 + 15.5; yy <= yt + h - 5; yy += 15.5) rigaNote(page, x, xf, yy);
    },
  };
}

const pRegola = par([["b", "Regola:"], ["i", REGOLA_FLANGE]], 8.6, W - 14, 10.6);
const H_REGOLA = pRegola.h + 9;
/** Tutta la sezione delle flange; `aria` = spazio bianco dentro ogni riga della tabella. */
function impaginaFlange(aria) {
  nuovaPagina("Flange");
  indice.flange[0] = numeroPagina();
  titoloSezione("FLANGE", [
    [["r", `${FLANGE.length} flange in ${FAMIGLIE_FLANGE.length} famiglie (gruppi di norma). Per ogni flangia: nome, sigla, norma, tipo, guida su cui va, prodotti su cui si monta, trattamenti e finiture disponibili (quelli dei prodotti su cui si monta).`]],
    [["b", "Tipi di flangia."], ...["piana", "gola", "choke"].flatMap((k, n) => [["b", `${TIPO[k].charAt(0).toUpperCase()}${TIPO[k].slice(1)}:`], ["r", `${TIPO_DESC[k]}${n < 2 ? ";" : "."}`]])],
  ]);
  let nFlangia = 0;
  for (const g of FAMIGLIE_FLANGE) {
    const norme = [...new Set(g.flange.map((f) => f.standard))].join(", ");
    const destra = `norma ${norme}  ·  ${g.flange.length} ${g.flange.length === 1 ? "flangia" : "flange"}`;
    const righe = g.flange.map((f) => rigaFlangia(f, ++nFlangia, aria));
    // la fascia resta attaccata alla testata e alla prima riga (e alla regola, se la famiglia ha una riga sola)
    const serve = ALTEZZA_FASCIA + H_TESTATA + righe[0].h + (righe.length === 1 ? H_REGOLA : 0);
    const stacco = cur.voci.length ? 9 : 0; // spazio dalla famiglia prima, sulla stessa pagina
    if (stacco + serve > resto()) nuovaPagina("Flange");
    else y += stacco;
    indice.gruppi.set(g.gruppo, numeroPagina());
    segna(g.gruppo);
    fascia(`Famiglia ${g.gruppo}`, destra);
    testataFlange();
    righe.forEach((r, i) => {
      const ultima = i === righe.length - 1;
      if (r.h + (ultima ? H_REGOLA : 0) > resto()) {
        nuovaPagina("Flange");
        segna(g.gruppo);
        fascia(`Famiglia ${g.gruppo}`, destra, { segue: true });
        testataFlange();
      }
      r.draw(cur.page, y);
      y += r.h;
    });
    // regola della verniciatura, in fondo a ogni famiglia
    rett(cur.page, MG, y, W, H_REGOLA, { fondo: FONDO_CHIARO, bordo: NERO, spessore: 0.6 });
    scrivi(cur.page, pRegola.righe, MG + 7, y + 4.5, pRegola.size, pRegola.lead);
    y += H_REGOLA;
  }
  if (FLANGE_ESCLUSE.length) {
    const p = par(
      [["b", "Flange non comprese in questo elenco"], ["r", `perché i loro dati non sono ancora completi (sul configuratore non si possono scegliere): ${FLANGE_ESCLUSE.map((f) => unita(nomeFlangia(f))).join(", ")}.`]],
      9,
      W,
      11.5,
    );
    if (p.h + 14 > resto()) nuovaPagina("Flange");
    else y += 12;
    scrivi(cur.page, p.righe, MG, y, p.size, p.lead);
    y += p.h;
  }
  indice.flange[1] = numeroPagina();
}
// L'ultima pagina delle flange non deve restare quasi vuota: si prova l'impaginazione con un po' più o un po'
// meno aria nelle righe e si tiene quella con meno pagine tra quelle che riempiono bene l'ultima.
{
  const stato = { cur, y };
  const prove = [8, 7.5, 7, 6.5, 6, 8.5, 9, 9.5, 10, 10.5, 11, 12].map((aria) => {
    prova = true;
    pagineFinte = 0;
    impaginaFlange(aria);
    const esito = { aria, pagine: pagineFinte, piena: (y - TOP) / PIENA };
    prova = false;
    pagineFinte = 0;
    ({ cur, y } = stato);
    return esito;
  });
  const buone = prove.filter((e) => e.piena >= 0.4);
  const scelta = (buone.length ? buone : prove).reduce((a, b) => (b.pagine < a.pagine ? b : a));
  impaginaFlange(scelta.aria);
  console.log(`flange: aria nelle righe ${scelta.aria} pt · ${scelta.pagine} pagine · ultima piena al ${Math.round(scelta.piena * 100)}%`);
}

/* ------------------------------------------------------------------ note generali, data e firma */

nuovaPagina(SEZ_FINE);
indice.wr = numeroPagina();
tabellaMisureWR();
y += 6;
indice.note = numeroPagina();
titoloSezione("NOTE GENERALI", [[["r", "Spazio libero per osservazioni che valgono per più prodotti o più flange, cose che mancano, cose da togliere."]]]);
{
  const yFirma = BOTTOM - 68;
  for (let yy = y + 22; yy <= yFirma - 30; yy += 23) rigaNote(cur.page, MG, MG + W, yy);
  rett(cur.page, MG, yFirma - 12, W, 74, { bordo: NERO, spessore: 0.9 });
  riga1(cur.page, [["b", "Revisione completata"]], MG + 10, yFirma - 3, 10.5);
  casella(cur.page, MG + 10, yFirma + 17);
  riga1(cur.page, [["r", "Tutto controllato: si può pubblicare con le correzioni segnate."]], MG + 24, yFirma + 17.5, 9.5);
  riga1(cur.page, [["b", "Data:"]], MG + 10, yFirma + 42, 10);
  rigaNote(cur.page, MG + 42, MG + 190, yFirma + 51);
  riga1(cur.page, [["b", "Firma:"]], MG + 215, yFirma + 42, 10);
  rigaNote(cur.page, MG + 252, MG + W - 10, yFirma + 51);
}

/* ------------------------------------------------------------------ copertina */

{
  const page = copertina.page;
  let yy = MG;
  linea(page, MG, yy + 2, MG + W, yy + 2, 3);
  yy += 22;
  riga1(page, [["b", "TECNOLAMBRO"]], MG, yy, 11);
  riga1(page, [["r", DATA]], MG + W, yy, 11, { destra: true });
  yy += 46;
  const tit = par([["b", TITOLO]], 22, W, 27);
  scrivi(page, tit.righe, MG, yy, tit.size, tit.lead);
  yy += tit.h + 6;
  const sotto = par([["r", "Lista di controllo da stampare: tutti i prodotti e tutte le flange del sito, da rivedere a penna prima della pubblicazione."]], 11, W, 14.5);
  scrivi(page, sotto.righe, MG, yy, sotto.size, sotto.lead);
  yy += sotto.h + 22;

  // istruzioni
  const istruzioni = [
    [["r", "Per ogni riga: barrare"], ["b", "OK"], ["r", "se è tutto giusto, oppure"], ["b", "Da correggere"], ["r", "e scrivere la correzione nelle note."]],
    [["r", "Si controllano nomi, sigle, norme, misure WR, flange compatibili, trattamenti e finiture."]],
    [["r", "In questo elenco non ci sono quote: i numeri sono solo sigle, norme, misure WR e bande di frequenza in GHz."]],
    [["r", "Nell’ultima pagina c’è lo spazio per le note generali, la data e la firma."]],
  ].map((runs) => par(runs, 10.5, W - 46, 13.6));
  const hIstr = 30 + istruzioni.reduce((s, p) => s + p.h + 6, 0) + 30;
  rett(page, MG, yy, W, hIstr, { fondo: FONDO_CHIARO, bordo: NERO, spessore: 0.9 });
  riga1(page, [["b", "Come si usa"]], MG + 12, yy + 10, 12.5);
  let yi = yy + 32;
  istruzioni.forEach((p, i) => {
    riga1(page, [["b", `${i + 1}.`]], MG + 14, yi, 10.5);
    scrivi(page, p.righe, MG + 32, yi, p.size, p.lead);
    yi += p.h + 6;
  });
  riga1(page, [["r", "Esempio:"]], MG + 32, yi + 4.5, 9.5, { colore: GRIGIO });
  caselle(page, MG + 82, yi + 4);
  yy += hIstr + 24;

  // riepilogo
  riga1(page, [["b", "Riepilogo"]], MG, yy, 12.5);
  yy += 19;
  const conti = [
    [String(FAMIGLIE.length), "famiglie di prodotti"],
    [String(PRODOTTI.length), "prodotti"],
    [String(FAMIGLIE_FLANGE.length), "famiglie di flange"],
    [String(FLANGE.length), "flange"],
    [String(M.WR.length), "misure WR"],
  ];
  const lc = W / conti.length;
  conti.forEach(([n, t], i) => {
    const x = MG + i * lc;
    rett(page, x + (i ? 3 : 0), yy, lc - (i ? 3 : 0), 46, { bordo: NERO, spessore: 0.9 });
    const r = componi([["b", n]], 20, 1e6)[0];
    scrivi(page, [r], x + (i ? 1.5 : 0) + (lc - larghezza(r)) / 2, yy + 6, 20, 20);
    const e = componi([["r", t]], 8.8, 1e6)[0];
    scrivi(page, [e], x + (i ? 1.5 : 0) + (lc - larghezza(e)) / 2, yy + 30, 8.8, 8.8);
  });
  yy += 46 + 24;

  // contenuto, con le pagine: una colonna per i prodotti, due per le flange
  const pag = ([a, b]) => (a === b ? `pagina ${a}` : `pagine ${a}–${b}`);
  const colonnaIndice = (x, larga, titolo, dove, voci) => {
    let yc = yy;
    if (titolo) riga1(page, [["b", titolo]], x, yc, 11.5);
    if (dove) riga1(page, [["r", dove]], x + larga, yc + 2, 9, { destra: true });
    yc += 16;
    linea(page, x, yc, x + larga, yc, 0.9);
    yc += 5;
    for (const [nome, np] of voci) {
      const wn = riga1(page, [["r", nome]], x, yc, 9);
      const wp = riga1(page, [["r", `pag. ${np}`]], x + larga, yc, 9, { destra: true });
      if (wn + wp + 10 > larga) avvisi.add(`copertina: voce dell'indice troppo lunga: «${nome}»`);
      linea(page, x + wn + 4, yc + 7.6, x + larga - wp - 4, yc + 7.6, 0.5, GRIGIO, [0.6, 2.4]);
      yc += 12.6;
    }
    return yc;
  };
  const spazio = 18;
  const lcol = (W - 2 * spazio) / 3;
  const vociProdotti = [...FAMIGLIE.map((f) => [nomeFamiglia.get(f.id), indice.famiglie.get(f.id)]), ["Tabella delle misure WR", indice.wr], ["Note generali, data e firma", indice.note]];
  const vociFlange = FAMIGLIE_FLANGE.map((g) => [`${g.gruppo} (${g.flange.length})`, indice.gruppi.get(g.gruppo)]);
  const meta = Math.ceil(vociFlange.length / 2);
  const y1 = colonnaIndice(MG, lcol, "Prodotti", pag(indice.prodotti), vociProdotti);
  const y2 = colonnaIndice(MG + lcol + spazio, lcol, "Flange", "", vociFlange.slice(0, meta));
  const y3 = colonnaIndice(MG + 2 * (lcol + spazio), lcol, "", pag(indice.flange), vociFlange.slice(meta));
  yy = Math.max(y1, y2, y3);
  if (yy > PH - MG - 62) avvisi.add("copertina: l'indice arriva troppo in basso");

  // chi ha fatto la revisione
  const yf = PH - MG - 44;
  riga1(page, [["b", "Revisione fatta da:"]], MG, yf, 10);
  rigaNote(page, MG + 96, MG + 300, yf + 9);
  riga1(page, [["b", "Data:"]], MG + 322, yf, 10);
  rigaNote(page, MG + 352, MG + W, yf + 9);
}

/* ------------------------------------------------------------------ intestazioni e piè di pagina */

pagine.forEach((pg, i) => {
  const page = pg.page;
  if (pg.sezione !== "copertina") {
    riga1(page, [["r", TITOLO]], MG, MG, 8.5, { colore: GRIGIO });
    const voci = pg.voci.length > 3 ? [pg.voci[0], "…", pg.voci.at(-1)] : pg.voci;
    const dove = !voci.length ? [] : [["r", `·  ${voci.join(pg.voci.length > 3 ? " " : ", ")}`]];
    riga1(page, [["b", pg.sezione.toUpperCase()], ...dove], MG + W, MG, 8.5, { destra: true });
    linea(page, MG, MG + 13, MG + W, MG + 13, 0.8);
  }
  linea(page, MG, PH - MG - 13, MG + W, PH - MG - 13, 0.5, GRIGIO);
  riga1(page, [["r", `Tecnolambro  ·  revisione del ${DATA}`]], MG, PH - MG - 9, 8.5, { colore: GRIGIO });
  riga1(page, [["b", `Pagina ${i + 1} di ${pagine.length}`]], MG + W, PH - MG - 9, 8.5, { destra: true });
});

const bytes = await pdf.save();
writeFileSync(OUT, bytes);

/* ------------------------------------------------------------------ controllo del PDF appena scritto */

const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const compito = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, verbosity: 0, standardFontDataUrl: `${join(ROOT, "node_modules", "pdfjs-dist", "standard_fonts").replaceAll("\\", "/")}/` });
const doc = await compito.promise;
const testi = [];
for (let n = 1; n <= doc.numPages; n++) {
  const page = await doc.getPage(n);
  testi.push((await page.getTextContent()).items.map((x) => x.str).join("\n"));
}
const tutto = testi.join("\n");
writeFileSync(join(TMP, "testo.txt"), testi.map((t, i) => `===== pagina ${i + 1} =====\n${t}`).join("\n\n"));
const errori = [];
// nessuna quota e nessun nome di terzi
const VIETATI = [/\bmm\b/i, /\d\s*mm\b/i, /millimetr/i, /Ø/, /⌀/, /\bapex\b/i, /flexiguide/i, /spinner/i];
for (const re of VIETATI) {
  testi.forEach((t, i) => {
    const m = t.match(re);
    if (m) errori.push(`testo vietato «${m[0]}» (${re}) a pagina ${i + 1}`);
  });
}
// i numeri con la virgola devono essere solo bande in GHz
for (const m of tutto.matchAll(/\d+[.,]\d+/g)) {
  const dopo = tutto.slice(m.index, m.index + 28).replace(/\n/g, " ");
  if (!/^\d+[.,]\d+(–[\d.,]+)? GHz/.test(dopo) && !/^\d+[.,]\d+\)? GHz/.test(dopo)) errori.push(`numero decimale che non è una banda in GHz: «${dopo}»`);
}
const parole = new Set(tutto.split(/[\s,;()]+/));
for (const p of PRODOTTI) if (!parole.has(p.id)) errori.push(`il prodotto «${p.id}» non compare nel PDF`);
for (const f of FLANGE) if (!parole.has(f.id)) errori.push(`la flangia «${f.id}» non compare nel PDF`);
for (const f of FLANGE) if (!tutto.includes(nomeFlangia(f))) errori.push(`il nome della flangia «${nomeFlangia(f)}» non compare nel PDF`);

/* ------------------------------------------------------------------ anteprime PNG (solo con --anteprime) */

if (ANTEPRIME) {
  const scelte = new Set([1, indice.prodotti[0], indice.prodotti[0] + 1, indice.famiglie.get(FAMIGLIE.at(-1).id), indice.famiglie.get(FAMIGLIE.at(-4).id), indice.flange[0], indice.flange[0] + 1, indice.gruppi.get(FAMIGLIE_FLANGE.at(-2).gruppo), indice.flange[1], doc.numPages]);
  for (const a of process.argv.filter((x) => /^--pagine=/.test(x))) for (const n of a.slice(9).split(",")) scelte.add(Number(n));
  for (const n of [...scelte].filter((x) => x >= 1 && x <= doc.numPages).sort((a, b) => a - b)) {
    const page = await doc.getPage(n);
    const viewport = page.getViewport({ scale: 2 });
    const tela = doc.canvasFactory.create(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvasContext: tela.context, canvas: tela.canvas, viewport }).promise;
    const file = join(TMP, `pagina-${String(n).padStart(2, "0")}.png`);
    writeFileSync(file, tela.canvas.toBuffer("image/png"));
    console.log(`anteprima: ${file}`);
  }
}
await compito.destroy();

/* ------------------------------------------------------------------ riepilogo a fine corsa */

console.log(
  `revisione-prodotti · ${pagine.length} pagine · ${FAMIGLIE.length} famiglie di prodotti · ${PRODOTTI.length} prodotti · ${FAMIGLIE_FLANGE.length} famiglie di flange · ${FLANGE.length} flange · ${M.WR.length} misure WR · ${(bytes.length / 1024).toFixed(0)} kB · ${((Date.now() - t0) / 1000).toFixed(1)} s`,
);
console.log(`scritto: ${OUT}`);
console.log(`pagine: prodotti ${indice.prodotti.join("–")} · flange ${indice.flange.join("–")} · misure WR ${indice.wr} · note generali ${indice.note}`);
console.log(`corpo delle sigle nei prodotti: ${corpiUsati.join(", ")}`);
if (nomiDiversi.length) console.log(`\nNomi dei prodotti: sul sito (e nel PDF) quello dei messaggi, diverso dal nome nei dati:\n  - ${nomiDiversi.join("\n  - ")}`);
console.log(nomiMancanti.length ? `\nNomi italiani mancanti (${nomiMancanti.length}):\n  - ${nomiMancanti.join("\n  - ")}` : "\nNomi italiani: nessuno mancante.");
console.log(stranezze.length ? `\nStranezze nei dati (${stranezze.length}):\n  - ${stranezze.join("\n  - ")}` : "\nStranezze nei dati: nessuna.");
if (avvisi.size) console.log(`\nAvvisi di impaginazione (${avvisi.size}):\n  - ${[...avvisi].join("\n  - ")}`);
if (errori.length) {
  console.error(`\nCONTROLLO DEL PDF FALLITO (${errori.length}):\n  - ${errori.slice(0, 40).join("\n  - ")}`);
  process.exit(1);
}
console.log("\nControllo del PDF: nessuna quota («mm», «Ø»), nessun nome di terzi, tutti i prodotti e tutte le flange presenti.");
