#!/usr/bin/env node
/**
 * Prova dei due domini (tecnolambro.it / tecnolambro.com) su un server avviato, con l'host vero nella richiesta.
 *  1. ogni pagina delle due sitemap: 200, canonical su se stessa, hreflang uguali alla sitemap e reciproci, lang,
 *     og:url / og:locale, indicizzabile, dati strutturati sul dominio giusto, immagini con alt;
 *  2. nessun indirizzo italiano risponde 200 sul .com (e nessuna lingua estera sul .it);
 *  3. tutti gli indirizzi vecchi, chiesti su entrambi i domini: un solo 301 e una pagina che risponde 200.
 * Uso: npm start -- -p 3480, poi  PORTA=3480 node scripts/prova-domini.mjs
 *      Le parti (pagine di ogni lingua, indirizzi vecchi, doppioni) girano insieme in processi separati.
 * Scrive la tabella in docs/domini/indirizzi.csv.
 */
import http from "node:http";
import { spawn } from "node:child_process";
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// più server della stessa build (PORTA=3480,3481,…) si dividono le richieste
const PORTE = (process.env.PORTA ?? "3480").split(",").map(Number);
let giro = 0;
const ROOT = process.cwd();
mkdirSync(join(ROOT, "test-output"), { recursive: true });
const TMP = join(ROOT, "test-output", `prova-domini-dati-${process.env.PARTE ?? "tutte"}.mjs`);
await build({
  stdin: { contents: 'export * from "@/i18n/domini"; export { LOCALES, LOCALE_META, codiceAlternate } from "@/i18n/locales"; export { vecchiPercorsi } from "@/i18n/vecchi-indirizzi";', resolveDir: ROOT, loader: "ts" },
  bundle: true, platform: "node", format: "esm", outfile: TMP, alias: { "@": join(ROOT, "src") }, logLevel: "warning",
});
const { LINGUA_RADICE, DOMINI, SITI, sitoDi, lingueDi, LOCALES, LOCALE_META, codiceAlternate, vecchiPercorsi } = await import(pathToFileURL(TMP).href);

/* Senza PARTE: lancia tutte le parti insieme e somma gli esiti. */
const PARTE = process.env.PARTE;
if (!PARTE) {
  const esiti = await Promise.all([...LOCALES, "vecchi", "doppioni"].map((parte) => new Promise((ok) => {
    const p = spawn(process.execPath, [process.argv[1]], { env: { ...process.env, PARTE: parte }, stdio: ["ignore", "pipe", "inherit"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    p.on("close", (codice) => { console.log(`[${parte}] ${out.trim()}`); ok(codice); });
  })));
  const male = esiti.filter((c) => c !== 0).length;
  console.log(male ? `✗ ${male} parti con problemi` : "✓ tutte le parti a posto");
  process.exit(male ? 1 : 0);
}

const agent = new http.Agent({ keepAlive: true, maxSockets: 12 });
const una = (indirizzo, method = "GET") =>
  new Promise((ok, ko) => {
    const u = new URL(indirizzo);
    http.request({ method, host: "127.0.0.1", port: PORTE[giro++ % PORTE.length], path: u.pathname + u.search, headers: { Host: u.host }, agent }, (r) => {
      const parti = [];
      r.on("data", (c) => parti.push(c)).on("end", () => ok({ stato: r.statusCode, verso: r.headers.location ? new URL(r.headers.location, indirizzo).toString() : null, testo: Buffer.concat(parti).toString("utf8") }));
    }).on("error", ko).end();
  });
// una connessione riusata può essere già chiusa dal server: si riprova, l'errore vero resta tale
const chiedi = (u, m) => una(u, m).catch(() => una(u, m)).catch(() => una(u, m));
/**
 * Esito (stato, dove rimanda, lingua) di un indirizzo, chiesto una volta sola. Delle pagine in sitemap qui si guarda
 * solo lo stato: la lingua la controlla sull'HTML la parte della loro lingua, nella stessa prova.
 */
const visti = new Map();
const linguaDi = new Map();
const esito = (u) => {
  const nota = linguaDi.get(norm(u));
  if (!visti.has(u) && nota) visti.set(u, chiedi(u, "HEAD").then(({ stato, verso }) => ({ stato, verso, html: true, lang: LOCALE_META[nota].hreflang })));
  if (!visti.has(u)) visti.set(u, chiedi(u).then(({ stato, verso, testo }) => ({ stato, verso, html: /^<!DOCTYPE html/i.test(testo), lang: testo.match(/<html lang="([^"]+)"/)?.[1] ?? "" })));
  return visti.get(u);
};
/** Percorso mandato così com'è, senza le correzioni di new URL. */
const grezza = (origine, path) =>
  new Promise((ok, ko) => {
    http.request({ host: "127.0.0.1", port: PORTE[0], path, headers: { Host: new URL(origine).host } }, (r) => {
      r.resume().on("end", () => ok({ stato: r.statusCode, verso: r.headers.location ? new URL(r.headers.location, origine).toString() : null }));
    }).on("error", ko).end();
  });
const gruppo = async (lista, fai, n = 8 * PORTE.length) => {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < lista.length) await fai(lista[i++]); }));
};
const norm = (u) => u.replace(/\/$/, "").replace(/#.*$/, "");
const lingua = (html) => html.match(/<html lang="([^"]+)"/)?.[1] ?? "";
const errori = [];
const no = (dove, cosa) => errori.push(`${dove}: ${cosa}`);
const deco = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");

/* ---------------------------------------------------------- 1. sitemap */
const mappa = new Map();
for (const sito of SITI) {
  const r = await chiedi(`${DOMINI[sito]}/sitemap.xml`);
  const robots = await chiedi(`${DOMINI[sito]}/robots.txt`);
  if (!robots.testo.includes(`Sitemap: ${DOMINI[sito]}/sitemap.xml`) || /Disallow: \/\s*$/m.test(robots.testo)) no(`${sito} robots.txt`, robots.testo);
  const voci = [...r.testo.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
  for (const v of voci) {
    const loc = deco(v.match(/<loc>([^<]+)/)[1]);
    if (!loc.startsWith(DOMINI[sito])) no(loc, `nella sitemap di ${sito}`);
    if (mappa.has(loc)) no(loc, "doppio nelle sitemap");
    mappa.set(loc, { sito, alt: Object.fromEntries([...v.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], deco(m[2])])) });
  }
  if (sitoDi(PARTE) === sito && LINGUA_RADICE[sito] === PARTE) console.log(`${DOMINI[sito]}/sitemap.xml: ${voci.length} indirizzi`);
}
for (const [u, { sito }] of mappa) {
  const p = new URL(u).pathname;
  linguaDi.set(norm(u), lingueDi(sito).find((x) => p === `/${x}` || p.startsWith(`/${x}/`)) ?? LINGUA_RADICE[sito]);
}
if (mappa.size !== 1515) no("sitemap", `${mappa.size} indirizzi, attesi 1515`);
const titoli = new Map();
const mie = [...mappa].filter(([u]) => linguaDi.get(norm(u)) === PARTE);
await gruppo(mie, async ([url, { sito, alt }]) => {
  const { stato, testo } = await chiedi(url);
  if (stato !== 200) return no(url, `stato ${stato}`);
  const testa = testo.slice(0, testo.indexOf("</head>"));
  const l = LOCALES.find((x) => LOCALE_META[x].hreflang === lingua(testo));
  if (!l || !lingueDi(sito).includes(l)) no(url, `lang ${lingua(testo)}`);
  const link = Object.fromEntries([...testo.matchAll(/<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], deco(m[2])]));
  const canonical = deco(testo.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "");
  if (norm(canonical) !== norm(url)) no(url, `canonical ${canonical}`);
  const attesi = [...LOCALES.map(codiceAlternate), "x-default"].sort().join();
  if (Object.keys(alt).sort().join() !== attesi) no(url, `hreflang in sitemap: ${Object.keys(alt)}`);
  if (JSON.stringify(Object.entries(link).sort()) !== JSON.stringify(Object.entries(alt).sort())) no(url, "hreflang diversi tra pagina e sitemap");
  if (norm(alt[codiceAlternate(l)] ?? "") !== norm(url)) no(url, "hreflang non cita se stessa");
  if (!alt["x-default"]?.startsWith(DOMINI.com) || alt["x-default"] !== alt.en) no(url, `x-default ${alt["x-default"]}`);
  for (const x of LOCALES) {
    const b = mappa.get(alt[codiceAlternate(x)]);
    if (!b) no(url, `hreflang ${x} fuori dalle sitemap: ${alt[codiceAlternate(x)]}`);
    else if (JSON.stringify(b.alt) !== JSON.stringify(alt)) no(url, `hreflang non reciproco con ${x}`);
  }
  const meta = (n) => deco(testo.match(new RegExp(`<meta (?:property|name)="${n}" content="([^"]*)"`))?.[1] ?? "");
  if (norm(meta("og:url")) !== norm(url)) no(url, `og:url ${meta("og:url")}`);
  if (meta("og:locale") !== LOCALE_META[l].og) no(url, `og:locale ${meta("og:locale")}`);
  for (const n of ["og:image", "twitter:image"]) if (!meta(n).startsWith(`${DOMINI[sito]}/`)) no(url, `${n} ${meta(n)}`);
  if (!/index, follow/.test(meta("robots")) || /noindex/.test(meta("robots"))) no(url, `robots ${meta("robots")}`);
  const titolo = testa.match(/<title>([^<]*)/)?.[1] ?? "";
  if (!titolo || !meta("description")) no(url, "title o description mancanti");
  const chiave = `${l}|${titolo}`;
  if (titoli.has(chiave)) no(url, `title uguale a ${titoli.get(chiave)}`);
  titoli.set(chiave, url);
  const ld = [...testo.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap((m) => { try { return [JSON.parse(m[1])].flat(); } catch { no(url, "JSON-LD non valido"); return []; } });
  const giro = (o, k = "") => {
    if (typeof o === "string") { const altro = DOMINI[sito === "it" ? "com" : "it"]; if (k !== "sameAs" && o.startsWith(altro)) no(url, `JSON-LD ${k}: ${o}`); }
    else if (o && typeof o === "object") for (const [c, v] of Object.entries(o)) giro(v, Array.isArray(o) ? k : c);
  };
  giro(ld);
  const org = ld.find((x) => x["@type"] === "Organization");
  if (org?.sameAs?.[0] !== DOMINI[sito === "it" ? "com" : "it"]) no(url, "sameAs mancante");
  if (/<img(?![^>]*\salt=)[^>]*>/.test(testo)) no(url, "immagine senza alt");
  // il selettore della lingua porta alla stessa pagina, non alla home
  for (const m of testo.matchAll(/<a hrefLang="([^"]+)"[^>]*?href="([^"]+)"/g)) {
    const x = LOCALES.find((y) => LOCALE_META[y].hreflang === m[1]);
    if (norm(new URL(deco(m[2]), url).toString()) !== norm(alt[codiceAlternate(x)])) no(url, `selettore ${x} → ${m[2]}`);
  }
  // link interni con il prefisso sbagliato: farebbero un redirect inutile
  for (const m of testo.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)) if (/^\/(it|en)(\/|$)/.test(m[1])) no(url, `link interno ${m[1]}`);
});

/* -------------------------------------------- 2 e 3. indirizzi vecchi */
const online = readFileSync(join(ROOT, "scripts", "dati", "indirizzi-23-12.txt"), "utf8").split(/\r?\n/).filter(Boolean);
const extra = LOCALES.flatMap((l) => [...vecchiPercorsi(l), "/opengraph-image"].map((p) => (l === "it" ? p : `/${l}${p}`)));
const richieste = ["/shop/richiesta", "/shop/richiesta/inviata", "/en/shop/request", "/en/shop/request/sent", "/es/shop/solicitud", "/es/shop/solicitud/enviada", "/zh/shop/request", "/zh/shop/request/sent", "/de/shop/anfrage", "/de/shop/anfrage/gesendet"];
const schede = LOCALES.flatMap((l) => [`/schede/${l}/wr-90.pdf`, `/schede/${l}/bends.pdf`]);
const gruppi = [["pagina online il 23/12", online], ["pagina fuori sitemap", richieste], ["indirizzo già rimosso o del vecchio sito", extra], ["scheda PDF", schede]];
const righe = [];
if (PARTE === "vecchi") for (const [tipo, percorsi] of gruppi)
  await gruppo([...new Set(percorsi)].flatMap((p) => SITI.map((s) => [s, p])), async ([sito, p]) => {
    const da = DOMINI[sito] + p;
    const uno = await esito(da);
    let fine = uno, dove = da, salti = 0;
    while (fine.verso && salti < 5) { dove = fine.verso; salti++; fine = await esito(dove.replace(/#.*$/, "").replace(/^(https:\/\/[^/]+)\/$/, "$1")); }
    righe.push([tipo, da, uno.stato, uno.verso ?? "", fine.stato, salti]);
    if (fine.stato !== 200) no(da, `finisce in ${fine.stato} (${dove})`);
    if (salti > 1) no(da, `${salti} redirect di fila`);
    if (uno.verso && uno.stato !== 301) no(da, `redirect ${uno.stato}`);
    if (fine.html) {
      const l = fine.lang;
      if ((l === "it") !== dove.startsWith(DOMINI.it)) no(da, `lingua ${l} su ${dove}`);
    }
  });
// ogni pagina di ogni lingua, chiesta sull'altro dominio e con il prefisso esplicito della sua lingua: mai 200
const doppi = [...mappa].flatMap(([url, { sito }]) => {
  const p = new URL(url).pathname;
  const l = lingueDi(sito).find((x) => p === `/${x}` || p.startsWith(`/${x}/`)) ?? (sito === "it" ? "it" : "en");
  const nudo = p.replace(new RegExp(`^/${l}(?=/|$)`), "") || "/";
  const conL = `/${l}${nudo === "/" ? "" : nudo}`;
  const altro = DOMINI[sito === "it" ? "com" : "it"];
  return [[altro + conL, url], ...(conL === p ? [] : [[DOMINI[sito] + conL, url]]), [`${DOMINI[sito].replace("//", "//www.")}${p}`, url], ...(p === "/" ? [] : [[`${altro}${conL}/`, url]])];
});
if (PARTE === "doppioni") await gruppo(doppi, async ([da, atteso]) => {
  const r = await esito(da);
  if (r.stato !== 301 || norm(r.verso) !== norm(atteso)) no(da, `${r.stato} → ${r.verso}, atteso 301 → ${atteso}`);
});
const ital = [...mappa].filter(([, v]) => v.sito === "it").map(([u]) => new URL(u).pathname);
let itaSulCom = 0;
if (PARTE === "doppioni") await gruppo(ital.flatMap((p) => [DOMINI.com + p, `${DOMINI.com}/it${p === "/" ? "" : p}`]), async (u) => {
  const r = await esito(u);
  if (r.stato === 200 && r.lang === "it") { itaSulCom++; no(u, "pagina italiana con 200 sul .com"); }
});
if (PARTE === "doppioni") {
// 404 vere (la lingua della pagina si compone nel browser: la guarda prova-domini-browser.mjs)
for (const u of [`${DOMINI.it}/non-esiste`, `${DOMINI.com}/non-esiste`, `${DOMINI.com}/de/non-esiste`, `${DOMINI.com}/seo/it/sitemap`]) {
  const r = await chiedi(u);
  if (r.stato !== 404) no(u, `404 attesa: ${r.stato}`);
}
// nessun indirizzo costruito ad arte porta fuori dai due domini
for (const p of ["//evil.example", "/en//evil.example", "/it//evil.example/", "/en/\\evil.example", "/en/%5Cevil.example", "/en/%2F%2Fevil.example", "/en/@evil.example", "/prodotti//evil.example"])
  for (const s of SITI) {
    const r = await grezza(DOMINI[s], p);
    if (r.verso && !SITI.some((x) => new URL(r.verso).origin === DOMINI[x])) no(DOMINI[s] + p, `porta fuori: ${r.verso}`);
  }
const q = await chiedi(`${DOMINI.com}/prodotti?utm_source=prova`);
if (q.verso !== `${DOMINI.it}/prodotti?utm_source=prova`) no("query", q.verso);
}

if (PARTE === "vecchi") {
  mkdirSync(join(ROOT, "docs", "domini"), { recursive: true });
  righe.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  writeFileSync(join(ROOT, "docs", "domini", "indirizzi.csv"), ["tipo;indirizzo vecchio;risposta;va a;stato finale;redirect", ...righe.map((r) => r.join(";"))].join("\n") + "\n");
  console.log(`indirizzi vecchi provati: ${righe.length} (200 diretti ${righe.filter((r) => r[2] === 200).length}, 301 ${righe.filter((r) => r[2] === 301).length}, 404 ${righe.filter((r) => r[4] === 404).length})`);
} else if (PARTE === "doppioni") console.log(`doppioni provati: ${doppi.length}; pagine italiane con 200 sul .com: ${itaSulCom}`);
else console.log(`${mie.length} pagine lette`);
console.log(errori.length ? `✗ ${errori.length} problemi\n${errori.slice(0, 40).join("\n")}` : "✓");
process.exit(errori.length ? 1 : 0);
