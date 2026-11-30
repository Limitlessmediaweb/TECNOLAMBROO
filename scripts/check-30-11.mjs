// Controllo rapido: altezza home, errori console, testi segnaposto, header, link interni.
import { chromium } from "playwright";
const BASE = process.env.BASE ?? "http://localhost:3210";
const OUT = process.env.OUT ?? ".";
const shots = process.env.SHOTS === "1";
const pages = ["/", "/prodotti", "/configuratore", "/azienda", "/contatti", "/su-misura", "/en", "/en/products", "/de/produkte", "/es/productos", "/zh"];
const BAD = /in arrivo|non confermat|da definire|video in arrivo|coming soon|to be confirmed|TODO|lorem|\[FAMIGLIA/i;
const browser = await chromium.launch();
const links = new Set();
for (const w of [390, 768, 1024, 1440]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 800 ? 844 : 900 }, isMobile: w < 800, hasTouch: w < 800, deviceScaleFactor: 1 });
  for (const p of w === 390 || w === 1440 ? pages : ["/", "/prodotti"]) {
    const page = await ctx.newPage();
    const errs = [];
    page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
    page.on("pageerror", (e) => errs.push("PAGEERR " + e.message.slice(0, 160)));
    const r = await page.goto(BASE + p, { waitUntil: "networkidle" });
    await page.evaluate(() => document.documentElement.dataset.intro && window.dispatchEvent(new Event("tl:intro-end")));
    await page.waitForTimeout(400);
    const info = await page.evaluate((bad) => {
      const txt = document.body.innerText;
      const m = txt.match(new RegExp(bad, "i"));
      const logo = document.querySelector("header a");
      const nav = document.querySelector("header nav");
      const vids = document.querySelectorAll("video").length;
      const hrefs = [...document.querySelectorAll("a[href^='/']")].map((a) => a.getAttribute("href").split("#")[0]);
      return { h: document.documentElement.scrollHeight, bad: m ? m[0] : null, logoW: logo?.scrollWidth + "/" + logo?.clientWidth, navH: nav && getComputedStyle(nav).display !== "none" ? nav.getBoundingClientRect().height : 0, vids, hrefs, sw: document.documentElement.scrollWidth };
    }, BAD.source);
    info.hrefs.forEach((h) => links.add(h));
    console.log(w, p, r.status(), "h", info.h, "sw", info.sw, "logo", info.logoW, "navH", info.navH, "video", info.vids, info.bad ? "SEGNAPOSTO:" + info.bad : "", errs.length ? "ERR " + errs.join(" | ") : "");
    if (shots) await page.screenshot({ path: `${OUT}/${w}${p.replace(/\//g, "_") || "_home"}.png`, fullPage: false });
    await page.close();
  }
  await ctx.close();
}
const ctx = await browser.newContext();
const req = ctx.request;
for (const h of links) {
  const r = await req.get(BASE + h, { maxRedirects: 5 });
  if (r.status() >= 400) console.log("LINK ROTTO", h, r.status());
}
for (const h of ["/configuratore?tipo=transizione", "/en/configurator?tipo=pressurizzatore", "/prodotti/terminazione"]) {
  const r = await req.get(BASE + h, { maxRedirects: 0 });
  console.log("redirect", h, r.status(), r.headers()["location"]);
}
console.log("link controllati", links.size);
await browser.close();
