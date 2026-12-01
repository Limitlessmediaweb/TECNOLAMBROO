/**
 * Controllo del configuratore semplice (parte A): una configurazione completa per ogni prodotto a 390 px,
 * screenshot di ogni step (telefono + PC), 5 lingue, schede famiglia e /flange senza errori in console.
 * Uso: BASE=http://localhost:3107 node scripts/configuratore-a-e2e.mjs [cartella screenshot]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3107";
const OUT = process.argv[2] ?? "screenshots/configuratore-a";
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const results = [];

const browser = await chromium.launch();
async function page(width, height, isMobile = false) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, deviceScaleFactor: isMobile ? 2 : 1 });
  // niente banner cookie negli screenshot: scelta già fatta (solo necessari)
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() }));
    } catch {}
  });
  const p = await ctx.newPage();
  p.on("console", (m) => m.type() === "error" && errors.push(`${p.url()} · ${m.text()}`));
  p.on("pageerror", (e) => errors.push(`${p.url()} · ${e.message}`));
  return p;
}

async function avanti(p) {
  const b = p.locator("[data-avanti]");
  if (await b.isDisabled()) throw new Error(`Avanti disabilitato allo step ${await p.locator("[data-configuratore]").getAttribute("data-passo")}`);
  await b.click();
  await p.waitForTimeout(150);
}

// 1) ogni prodotto, da telefono
const phone = await page(390, 844, true);
await phone.goto(`${BASE}/configuratore`, { waitUntil: "networkidle" });
await phone.waitForSelector("[data-configuratore]");
const prodotti = await phone.locator("button[data-prodotto]").evaluateAll((els) => els.map((e) => e.getAttribute("data-prodotto")));
for (const id of prodotti) {
  await phone.goto(`${BASE}/configuratore`, { waitUntil: "networkidle" });
  await phone.waitForSelector("[data-configuratore]");
  await phone.locator(`button[data-prodotto="${id}"]`).click();
  const barra = await phone.locator("[data-barra-passi]").boundingBox();
  const fissa = barra && barra.y + barra.height <= 844 + 1 && barra.y > 700;
  for (let i = 0; i < 4; i++) await avanti(phone);
  const codice = await phone.locator("[data-codice]").textContent();
  const ok = await phone.locator("[data-richiedi]").isEnabled();
  const avantiTesto = "";
  results.push({ id, codice, richiedi: ok, barraFissa: Boolean(fissa) });
  void avantiTesto;
}

// 2) screenshot di ogni step: telefono e PC (twist: c'è anche il verso)
const shots = async (p, tag) => {
  await p.goto(`${BASE}/configuratore`, { waitUntil: "networkidle" });
  await p.waitForSelector("[data-configuratore]");
  await p.locator(`button[data-prodotto="twist"]`).click();
  for (let i = 0; i < 5; i++) {
    await p.locator("[data-configuratore]").scrollIntoViewIfNeeded();
    await p.evaluate(() => window.scrollTo(0, document.querySelector("[data-configuratore]").getBoundingClientRect().top + window.scrollY - 70));
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(OUT, `${tag}-step${i + 1}.png`) });
    if (i < 4) await avanti(p);
  }
};
await shots(phone, "telefono");
const pc = await page(1440, 900);
await shots(pc, "pc");

// 3) testo dell'Avanti e lingue: nessuna chiave mancante ("cfg.")
const lingue = { it: "/configuratore", en: "/en/configurator", es: "/es/configurador", de: "/de/konfigurator", zh: "/zh/configurator" };
const avantiPerLingua = {};
for (const [l, u] of Object.entries(lingue)) {
  await pc.goto(`${BASE}${u}`, { waitUntil: "networkidle" });
  await pc.waitForSelector("[data-configuratore]");
  const txt = await pc.locator("main").innerText();
  if (/\bcfg\.|schede\.|flangePage\./.test(txt)) errors.push(`${u}: chiave di traduzione mancante`);
  avantiPerLingua[l] = (await pc.locator("[data-avanti]").innerText()).trim();
}

// 4) schede famiglia e /flange
const pagine = ["/prodotti/guida-rigida", "/prodotti/curve", "/prodotti/twist", "/prodotti/disassati", "/prodotti/guida-flessibile-twistabile", "/prodotti/guida-flessibile-seamless", "/prodotti/transizioni", "/prodotti/terminazioni", "/prodotti/pressurizzatori", "/prodotti/spessori", "/flange", "/en/flanges", "/en/products/terminations", "/prodotti"];
const stato = {};
for (const u of pagine) {
  const r = await pc.goto(`${BASE}${u}`, { waitUntil: "networkidle" });
  stato[u] = { status: r?.status(), schede: await pc.locator("[data-scheda]").count(), viewer: await pc.locator("[data-viewer3d-placeholder]").count(), img: await pc.locator("main img").count() };
  const txt = await pc.locator("main").innerText();
  if (/\bcfg\.|schede\.|flangePage\./.test(txt)) errors.push(`${u}: chiave di traduzione mancante`);
}
await pc.goto(`${BASE}/prodotti/twist`, { waitUntil: "networkidle" });
await pc.screenshot({ path: path.join(OUT, "pc-scheda-twist.png"), fullPage: false });
await pc.goto(`${BASE}/flange`, { waitUntil: "networkidle" });
await pc.screenshot({ path: path.join(OUT, "pc-flange.png") });

await browser.close();
const report = { prodotti: results, avantiPerLingua, pagine: stato, erroriConsole: errors };
fs.writeFileSync(path.join(OUT, "risultati.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(errors.length || results.some((r) => !r.richiedi || !r.barraFissa) ? 1 : 0);
