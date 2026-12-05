#!/usr/bin/env node
/**
 * Verifica del configuratore 3D premium (sito avviato, BASE=http://localhost:3211):
 * - i 7 passi si percorrono fino ad "Aggiungi alla richiesta" e il pezzo entra nella richiesta;
 * - ogni tipo di pezzo costruisce il modello 3D senza errori in console, entro 60.000 triangoli;
 * - si possono scegliere solo le flange della misura; la seamless non si fa in WR-34;
 * - vista esplosa e schermata per ogni tipo in test-output/premium/.
 * Uso: npm run test:premium
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3211";
const OUT = join(process.cwd(), "test-output", "premium");
mkdirSync(OUT, { recursive: true });

let failures = 0;
const fail = (msg) => {
  failures++;
  console.error("  ✗", msg);
};
const ok = (msg) => console.log("  ✓", msg);
const check = (cond, msg) => (cond ? ok(msg) : fail(msg));

const browser = await chromium.launch({ args: process.env.GL_SOFTWARE === "1" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));

// il 3D parte al tocco (pulsante sul poster): se c'è lo si preme, poi si aspetta il modello
const ready = async () => {
  const avvio = await page.waitForSelector('[data-stage-start], .p3d-stage[data-stage-state="ready"]', { timeout: 60000 });
  if (await avvio.getAttribute("data-stage-start") !== null) await avvio.click().catch(() => {});
  return page.waitForSelector('.p3d-stage[data-stage-state="ready"]', { timeout: 60000 });
};
const triangles = async () => Number(await page.getAttribute(".p3d-stage", "data-triangles"));
const step = () => page.getAttribute("[data-premium-configurator]", "data-step");
const next = () => page.click("[data-next]");
// schermata del solo palco 3D (senza aspettare che la pagina sia ferma: il modello ruota)
const shot = async (path) => page.screenshot({ path, clip: await page.locator(".p3d-stage").boundingBox(), animations: "disabled" });

try {
console.log("Percorso dei 7 passi");
await page.addInitScript(() => localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })));
await page.goto(`${BASE}/configuratore`, { waitUntil: "load" });
await ready();
check((await step()) === "type", "si parte dal passo Tipo");

const TILES = ["twistable", "seamless", "bendE", "bendH", "twist", "offset"];
for (const tile of TILES) {
  // in produzione i tipi con sole righe «da confermare» (es. disassato) non ci sono
  if (!(await page.$(`[data-tile="${tile}"]`))) {
    ok(`${tile}: non presente in questa build (solo righe da confermare)`);
    continue;
  }
  await page.click(`[data-tile="${tile}"]`, { force: true });
  await page.waitForTimeout(700);
  const n = await triangles();
  check(n > 500 && n <= 60000, `${tile}: modello 3D con ${n} triangoli`);
  await shot(join(OUT, `${tile}.png`));
}

// seamless: WR-34 non selezionabile
await page.click('[data-tile="seamless"]', { force: true });
await next();
check(await page.isDisabled('[data-size="WR-34"]'), "seamless: WR-34 non si può scegliere");
await page.click('[data-step-tab="type"]');
await page.click('[data-tile="twistable"]', { force: true });
await next();
check((await step()) === "size", "passo Misura WR");
await page.click('[data-size="WR-28"]', { force: true });
await next();
check((await step()) === "flange1", "passo Flangia 1");
const ids = await page.$$eval("[data-flange]", (els) => els.map((e) => e.getAttribute("data-flange")));
check(ids.includes("UG-599") && ids.includes("UBR320") && !ids.includes("UBR100"), `WR-28: solo le sue flange (${ids.join(", ")})`);
await page.click('[data-flange="CBR320"]', { force: true });
await page.waitForTimeout(1200);
check((await page.textContent(".p3d-tag span")) !== null, "etichetta della flangia nel 3D");
const tags = await page.$$eval(".p3d-tag:not(.p3d-tag-part)", (els) => els.map((e) => e.textContent));
// flange 1 e 2 indipendenti (b6a7785): la 2 resta la consigliata finché non si sceglie
check(tags.some((t) => /FLANGIA 1.*IEC-CBR 320/.test(t)) && tags.some((t) => /FLANGIA 2/.test(t)), `etichette: ${tags.join(" | ")}`);
await shot(join(OUT, "flangia-choke.png"));
await next();
check((await step()) === "flange2", "passo Flangia 2");
check(!(await page.isChecked("[data-same-flange]")), "Flangia 2 indipendente dalla 1 (non spuntato)");
await page.click('[data-flange="PBR320"]', { force: true });
await next();
check((await step()) === "length", "passo Lunghezza");
await page.click('[data-length="900"]');
// 04/12/2026: sul sito non si mostra nessuna quota, nemmeno nel 3D
await page.waitForTimeout(600);
const dim = await page.$$eval(".part3d-dim", (els) => els.map((e) => e.textContent));
check(dim.length === 0, `nessuna quota nel 3D${dim.length ? `: ${dim.join(" | ")}` : ""}`);
await next();
check((await step()) === "finish", "passo Finitura");
// ottone: niente Surtec (solo alluminio)
check(!(await page.$('[data-finish="surtec"]')), "Surtec non proposto sull’ottone");
for (const f of ["silver", "painted", "raw", "bright"]) await page.click(`[data-finish="${f}"]`, { force: true });
await page.click('[data-finish="silver"]', { force: true });
await page.click('[data-jacket="on"]');
await page.click("[data-explode]");
await page.waitForTimeout(1500);
await shot(join(OUT, "esploso.png"));
await page.click("[data-explode]");
await next();
check((await step()) === "final", "passo Quantità");
await page.fill('[data-field="qty"]', "25");
const code = await page.textContent("[data-part-code]");
check(code === "TFTG-320/900-CBR.GF" && /./.test(code ?? ""), `codice di configurazione: ${code}`);
  const [sheet] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click("[data-datasheet]")]);
  check(/^TFTG-320_900-CBR.GF.pdf$/.test(sheet.suggestedFilename()), `datasheet scaricato: ${sheet.suggestedFilename()}`);
await page.click("[data-add-premium]");
await page.waitForSelector("[data-added]");
const stored = await page.evaluate(() => JSON.parse(window.localStorage.getItem("tl-request-v1") ?? "[]"));
check(stored.length === 1 && stored[0].qty === 25 && stored[0].spec.finish === "silver" && stored[0].spec.jacket === 1, "pezzo nella richiesta con quantità, finitura e guaina");
const html = await page.content();
check(!/€|EUR\b/.test(html.replace(/<script[\s\S]*?<\/script>/g, "")), "nessun prezzo nella pagina");

console.log("Accessori e su richiesta");
  await page.click("[data-added] button");
  await page.click('[data-acc="cover"]', { force: true });
  await next();
  await page.waitForSelector("[data-acc-code]", { timeout: 15000 }).catch(() => {});
  const covers = await page.$$eval("[data-acc-code]", (els) => els.map((e) => e.getAttribute("data-acc-code")));
  check(covers.join() === "TCF-320,TCF-140,TCF-100,TCF-48", `coperture a catalogo: ${covers.join(", ")}`);
  await page.click('[data-acc-code="TCF-100"]', { force: true });
  await page.waitForTimeout(1200);
  const accTags = await page.$$eval(".p3d-tag", (els) => els.map((e) => e.textContent));
  check(accTags.some((t) => /TCF-100/.test(t)) && accTags.some((t) => /IEC-UBR 100/.test(t)), `copertura sulla sua flangia: ${accTags.join(" | ")}`);
  await next();
  await page.click("[data-add-premium]");
  await page.waitForSelector("[data-added]");
  const all = await page.evaluate(() => JSON.parse(window.localStorage.getItem("tl-request-v1") ?? "[]"));
  check(all.some((i) => i.code === "TCF-100" && i.kind === "ready"), "copertura nella richiesta");
  await page.click("[data-added] button");
  await page.click('[data-acc="castbend"]', { force: true });
  await next();
  check((await page.textContent("[data-part-code]"))?.startsWith("CAST BEND"), "cast bend su richiesta");
  await page.click('[data-step-tab="type"]');
  await page.click('[data-tile="twistable"]', { force: true });
  await next();
  await page.click('[data-size="WR-42"]', { force: true });
  await next();
  const recs = await page.$$eval("[data-flange]", (els) => els.filter((e) => /Consigliata/i.test(e.textContent)).map((e) => e.getAttribute("data-flange")));
  check(recs.sort().join() === "PBR220,UBR220", `twistabile WR-42: consigliate le flange a catalogo (${recs.join(", ")})`);

  console.log("Telefono");
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${BASE}/configuratore?tipo=curva&piano=H&wr=90&ang=90&l1=100&l2=100&f1=UBR100&f2=CPR90G&fin=brillantata`, { waitUntil: "load" });
await ready();
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check(overflow <= 1, `nessuno scorrimento orizzontale a 390 px (${overflow})`);
await page.screenshot({ path: join(OUT, "telefono.png") });

} catch (e) {
  fail(`interrotto: ${String(e).slice(0, 200)}`);
}
check(errors.length === 0, `nessun errore in console${errors.length ? `: ${errors.slice(0, 3).join(" · ")}` : ""}`);
await browser.close();
console.log(failures ? `\n${failures} problemi` : "\nTutto a posto");
process.exit(failures ? 1 : 0);
