#!/usr/bin/env node
/**
 * Datasheet PDF di esempio dal configuratore premium (sito avviato, BASE=http://localhost:3211):
 * apre tre configurazioni dal link condivisibile, preme "Scarica datasheet" e salva i PDF.
 * Uso: node scripts/datasheet-esempi.mjs [cartella di uscita]   (predefinita: test-output/datasheet)
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3320";
const OUT = process.argv[2] ?? join(process.cwd(), "test-output", "datasheet");
mkdirSync(OUT, { recursive: true });

const CASES = [
  // twistabile a catalogo, flange diverse (UBR + PBR), argentata, con guaina
  "tipo=twistabile&wr=90&l=600&f1=UBR100&f2=PBR100&fin=argentata&guaina=si",
  // curva piano E a 90°, flange diverse (UBR + PDR)
  "tipo=curva&piano=E&wr=90&ang=90&r=std&l1=50&l2=100&f1=UBR100&f2=PDR100&fin=brillantata",
  // tratto rigido in alluminio, flange diverse (PDR + UDR), surtec
  "tipo=tratto&wr=75&l=300&f1=PDR120&f2=UDR120&fin=surtec650&mat=alluminio",
  // transizione WR112 → WR90 con flange di famiglie diverse
  "tipo=transizione&wr=112&wr2=90&l=100&f1=UBR84&f2=PDR100&fin=argentata",
  // twist 90° con la stessa flangia sui due lati
  "tipo=twist&wr=62&rot=90&dir=orario&l=100&f1=UBR140&f2=UBR140&fin=grezza",
];

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failures = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await page.addInitScript(() => localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })));
  for (const q of CASES) {
    await page.goto(`${BASE}/configuratore?${q}`, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForSelector('.p3d-stage[data-stage-state="ready"]', { timeout: 90000 });
    await page.waitForTimeout(1500);
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 180000 }), page.click("[data-datasheet]")]);
    const file = join(OUT, download.suggestedFilename());
    await download.saveAs(file);
    console.log("  ✓", file);
  }
} catch (e) {
  failures++;
  console.error("  ✗", String(e).slice(0, 300));
} finally {
  await browser.close();
}
process.exit(failures ? 1 : 0);
