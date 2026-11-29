// Screenshot di singole sezioni (card prodotti, flange, capitoli del percorso).
// Uso: node scripts/shots-elementi.mjs <base> <cartella>
import { chromium, devices } from "playwright";
const base = process.argv[2] ?? "http://localhost:3330";
const dir = process.argv[3] ?? "screenshots/immagini-29-11";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const jobs = [
  ["1440", { viewport: { width: 1440, height: 900 } }],
  ["390", { ...devices["iPhone 13"] }],
];
for (const [vw, opts] of jobs) {
  const ctx = await browser.newContext({ ...opts, locale: "it-IT" });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("tl-intro-seen", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  const shot = async (path, sel, name) => {
    await page.goto(base + path, { waitUntil: "load", timeout: 30000 });
    const no = page.getByRole("button", { name: /Rifiuta/ });
    if (await no.count()) await no.first().click().catch(() => {});
    const ok = await page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return false;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70);
      return true;
    }, sel);
    if (!ok) return console.log("manca", sel);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/el-${name}-${vw}.png`, timeout: 20000 });
    console.log("ok", name, vw);
  };
  await shot("/", "section[aria-labelledby=hx-products]", "home-prodotti");
  await shot("/prodotti", "#flange", "prodotti-flange");
  await shot("/prodotti", "[data-family-block=straight]", "prodotti-rigida");
  if (vw === "390") await shot("/", ".sj-photo--clip", "percorso-flessibile");
  await ctx.close();
}
await browser.close();
