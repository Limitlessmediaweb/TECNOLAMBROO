#!/usr/bin/env node
/**
 * Audit SEO sull'HTML reale (20/12/2026). Legge la sitemap del server avviato e controlla ogni pagina:
 * <html lang>, title (50–60) e description (140–155), canonical, hreflang (5 lingue + x-default),
 * og:locale(:alternate), robots, JSON-LD (sintassi, campi vuoti, niente price), un solo H1, salti di livello
 * nei titoli, immagini senza alt, testi ripetuti («Passa sopra per il 3D»), link «Configura» senza nome.
 *
 * Uso: BASE_URL=http://localhost:3000 DOMINIO=it node scripts/seo-audit.mjs [--tutte] [--json=file]
 *   senza --tutte controlla un campione (tutte le pagine statiche e le famiglie, 3 WR e 3 flange per lingua).
 */
import { writeFileSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
// un dominio per volta: DOMINIO=it (italiano, tecnolambro.it) o DOMINIO=com (inglese, es, zh, de)
const DOMINIO = process.env.DOMINIO === "com" ? "com" : "it";
const SITE = `https://tecnolambro.${DOMINIO}`;
const RADICE = DOMINIO === "com" ? "en" : "it";
/** Su localhost e sulle anteprime il dominio si sceglie con questo cookie (src/i18n/domini.ts). */
const OPZIONI = { headers: { cookie: `tl-anteprima-dominio=${DOMINIO}` } };
const TUTTE = process.argv.includes("--tutte");
const JSON_OUT = process.argv.find((a) => a.startsWith("--json="))?.slice(7);
const HREFLANG = ["it-IT", "en", "es", "zh-Hans", "de", "x-default"];
const OG = ["it_IT", "en_GB", "es_ES", "zh_CN", "de_DE"];

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i"));
  return m ? decode(m[1]) : null;
};

const sitemap = await (await fetch(`${BASE}/sitemap.xml`, OPZIONI)).text();
let urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(SITE, "") || "/");
if (!TUTTE) {
  const conta = new Map();
  urls = urls.filter((u) => {
    const tipo = /\/(guida-flessibile|flexible-waveguide|guia-de-ondas-flexible|flexibler-hohlleiter)\//.test(u) ? "wr" : /\/(flange|flanges|bridas|flansche)\/./.test(u) ? "fl" : null;
    if (!tipo) return true;
    const lingua = u.match(/^\/(en|es|zh|de)\//)?.[1] ?? RADICE;
    const k = `${tipo}-${lingua}`;
    conta.set(k, (conta.get(k) ?? 0) + 1);
    return conta.get(k) <= 3;
  });
}

const problemi = [];
const titoli = new Map();
const descrizioni = new Map();
const righe = [];

function segnala(url, tipo, dettaglio) {
  problemi.push({ url, tipo, dettaglio });
}

function controllaLd(url, obj, percorso = "") {
  if (obj === null || obj === undefined || obj === "") return segnala(url, "jsonld-vuoto", percorso);
  if (Array.isArray(obj)) {
    if (!obj.length) segnala(url, "jsonld-vuoto", percorso);
    obj.forEach((v, i) => controllaLd(url, v, `${percorso}[${i}]`));
    return;
  }
  if (typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      if (/price|offers/i.test(k)) segnala(url, "jsonld-prezzo", `${percorso}.${k}`);
      controllaLd(url, v, `${percorso}.${k}`);
    }
  }
}

for (const url of urls) {
  // il server locale a volte chiude una connessione riusata: un secondo tentativo
  const res = await fetch(BASE + url, OPZIONI).catch(() => fetch(BASE + url, OPZIONI));
  const html = await res.text();
  if (res.status !== 200) {
    segnala(url, "status", res.status);
    continue;
  }
  const head = html.split("</head>")[0];
  const lang = attr(html.match(/<html[^>]*>/)[0], "lang");
  const lingua = url.match(/^\/(en|es|zh|de)(\/|$)/)?.[1] ?? RADICE;
  const atteso = lingua === "zh" ? "zh-Hans" : lingua;
  if (lang !== atteso) segnala(url, "lang", `${lang} ≠ ${atteso}`);

  const title = decode(head.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
  const desc = attr(head.match(/<meta name="description"[^>]*>/)?.[0] ?? "", "content") ?? "";
  // cinese: i caratteri CJK occupano circa il doppio dello spazio, soglie in caratteri più basse
  const [tmin, tmax, dmin, dmax] = lingua === "zh" ? [20, 46, 50, 100] : [50, 60, 140, 155];
  if (title.length < tmin || title.length > tmax) segnala(url, "title-lunghezza", `${title.length}: ${title}`);
  if (desc.length < dmin || desc.length > dmax) segnala(url, "desc-lunghezza", `${desc.length}: ${desc}`);
  if (/…$|\.\.\.$/.test(desc)) segnala(url, "desc-troncata", desc);
  if (!titoli.has(title)) titoli.set(title, []);
  titoli.get(title).push(url);
  if (!descrizioni.has(desc)) descrizioni.set(desc, []);
  descrizioni.get(desc).push(url);

  const canonical = attr(head.match(/<link rel="canonical"[^>]*>/)?.[0] ?? "", "href");
  if (canonical !== SITE + (url === "/" ? "" : url)) segnala(url, "canonical", canonical);
  const alt = [...head.matchAll(/<link rel="alternate" hrefLang="([^"]+)"/gi)].map((m) => m[1]);
  for (const h of HREFLANG) if (!alt.includes(h)) segnala(url, "hreflang-manca", h);
  const ogLoc = [...head.matchAll(/<meta property="og:locale(?::alternate)?" content="([^"]+)"/g)].map((m) => m[1]);
  for (const o of OG) if (!ogLoc.includes(o)) segnala(url, "og-locale-manca", o);
  const robots = attr(head.match(/<meta name="robots"[^>]*>/)?.[0] ?? "", "content") ?? "";
  if (/noindex/.test(robots)) segnala(url, "noindex", robots);
  if (/name="google-site-verification" content=""/.test(head)) segnala(url, "verifica-vuota", "");
  for (const k of ["og:title", "og:description", "og:image", "twitter:card"]) if (!head.includes(`"${k}"`)) segnala(url, "og-manca", k);

  const tipiLd = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) {
    try {
      const data = JSON.parse(m[1]);
      for (const d of [data].flat()) tipiLd.push(d["@type"]);
      controllaLd(url, data);
    } catch (e) {
      segnala(url, "jsonld-sintassi", e.message);
    }
  }
  if (url !== "/" && !/^\/(en|es|zh|de)$/.test(url) && !tipiLd.includes("BreadcrumbList")) segnala(url, "breadcrumb-ld-manca", "");

  const corpo = html.slice(html.indexOf("<body"));
  const heads = [...corpo.matchAll(/<h([1-6])\b[^>]*>(.*?)<\/h\1>/gs)].map((m) => ({ l: Number(m[1]), t: decode(m[2].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim() }));
  const h1 = heads.filter((h) => h.l === 1);
  if (h1.length !== 1) segnala(url, "h1", `${h1.length}`);
  for (let i = 1; i < heads.length; i++) if (heads[i].l > heads[i - 1].l + 1) segnala(url, "salto-titoli", `h${heads[i - 1].l} «${heads[i - 1].t.slice(0, 40)}» → h${heads[i].l} «${heads[i].t.slice(0, 40)}»`);

  const imgs = [...corpo.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  const senzaAlt = imgs.filter((t) => attr(t, "alt") === null);
  const altVuoti = imgs.filter((t) => attr(t, "alt") === "" && !/f3d-ultimo|aria-hidden/.test(t));
  if (senzaAlt.length) segnala(url, "img-senza-alt", senzaAlt.length);

  // testo visibile (senza script/style) e frasi ripetute
  const testo = decode(
    corpo
      .replace(/<script[\s\S]*?<\/script>/g, " ")
      .replace(/<style[\s\S]*?<\/style>/g, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
  const parole = testo.split(" ").length;
  for (const frase of ["Passa sopra per il 3D", "Tocca per il 3D", "Hover for 3D", "Tap for 3D"]) {
    const n = testo.split(frase).length - 1;
    if (n > 1) segnala(url, "rumore", `${n}× ${frase}`);
  }
  const configura = [...corpo.matchAll(/<a\b([^>]*)>\s*(Configura|Configure|Configurar|Konfigurieren|配置)\s*(<[^a][^>]*>\s*)*<\/a>/g)].filter((m) => !/aria-label=/.test(m[1]));
  if (configura.length > 1) segnala(url, "configura-senza-nome", configura.length);

  righe.push({ url, lang, title: title.length, desc: desc.length, h1: h1.map((h) => h.t).join(" | "), h2: heads.filter((h) => h.l === 2).length, h3: heads.filter((h) => h.l === 3).length, ld: tipiLd.join(","), img: imgs.length, altVuoti: altVuoti.length, parole });
}

for (const [t, lista] of titoli) if (lista.length > 1) segnala(lista.join(" "), "title-duplicato", t);
for (const [d, lista] of descrizioni) if (lista.length > 1) segnala(lista.join(" "), "desc-duplicata", d.slice(0, 80));

const perTipo = {};
for (const p of problemi) (perTipo[p.tipo] ??= []).push(p);
console.log(`Pagine controllate: ${righe.length}`);
for (const [tipo, lista] of Object.entries(perTipo)) {
  console.log(`\n## ${tipo}: ${lista.length}`);
  for (const p of lista.slice(0, 12)) console.log(`  ${p.url}  ${p.dettaglio}`);
}
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ righe, problemi }, null, 2));
console.log(`\nProblemi totali: ${problemi.length}`);
