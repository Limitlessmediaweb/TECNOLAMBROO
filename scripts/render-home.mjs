#!/usr/bin/env node
/**
 * npm run render:home — render 3D del configuratore per le card della home delle famiglie SENZA foto vera
 * (guida rigida, transizioni, terminazioni) → public/render/home-<tipo>.webp (960 × 720).
 * Usa lo stesso motore 3D del configuratore: serve il sito avviato.
 * Uso: npm run build && npx next start -p 3330, poi  BASE=http://localhost:3330 npm run render:home
 */
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3330";
const OUT = join(process.cwd(), "public", "render");
const JOBS = [
  ["straight", "tipo=tratto&wr=90&l=300"],
  ["transition", "tipo=transizione&wr=112&wr2=90&l=100"],
  ["termination", "tipo=terminazione&wr=90"],
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  await page.addInitScript(() => localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })));
  for (const [key, q] of JOBS) {
    await page.goto(`${BASE}/configuratore?${q}`, { waitUntil: "networkidle", timeout: 120000 });
    const stage = page.locator('.p3d-stage[data-stage-state="ready"]').first();
    await stage.waitFor({ timeout: 90000 });
    await stage.scrollIntoViewIfNeeded();
    // solo il pezzo: niente etichette, quote o pulsanti sopra al canvas
    const dimsOn = page.locator('button[aria-pressed="true"]:has(svg.lucide-ruler)').first();
    if (await dimsOn.count()) await dimsOn.click();
    await page.addStyleTag({ content: "body * { visibility: hidden !important } .p3d-stage canvas { visibility: visible !important }" });
    await page.waitForTimeout(2500);
    const canvas = stage.locator("canvas").first();
    const png = await canvas.screenshot({ omitBackground: true });
    const file = join(OUT, `home-${key}.webp`);
    // le stanghette azzurre delle etichette FLANGIA 1/2 sono disegnate nel 3D: si coprono col fondo accanto
    // (il pezzo è rame/ottone, quindi un pixel con il blu molto sopra il rosso è solo una stanghetta)
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width, channels } = info;
    for (let i = 0; i < data.length; i += channels) {
      if (data[i + 2] - data[i] > 28) {
        const x = (i / channels) % width;
        const j = i - Math.min(x, 10) * channels;
        data[i] = data[j];
        data[i + 1] = data[j + 1];
        data[i + 2] = data[j + 2];
      }
    }
    await sharp(data, { raw: info }).resize(960, 720, { fit: "cover" }).webp({ quality: 80, effort: 6 }).toFile(file);
    console.log(`render/home-${key}.webp  ${(statSync(file).size / 1024).toFixed(0)} kB`);
  }
} finally {
  await browser.close();
}
