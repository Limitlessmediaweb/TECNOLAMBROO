#!/usr/bin/env node
/**
 * Fase 6 (05/12/2026): giro completo del sito a 375, 768 e 1440 px su una build di produzione.
 *   BASE=http://localhost:3150 node scripts/fase6-e2e.mjs
 * Il server va avviato con QUOTE_TEST_MODE=1: l'invio del preventivo è VERO (passa da /api/quote) ma le
 * email finiscono in test-output/quote/<numero>/ invece di partire.
 * Controlla: errori in console e richieste fallite su ogni pagina, ogni famiglia prodotto, configuratore
 * con combinazioni diverse fino all'invio con allegato, menu da telefono, scroll con rotella e tastiera,
 * tutti i link interni (PDF delle certificazioni compresi), i 3 numeri di telefono, la pagina 404.
 * Screenshot in test-output/fase6/.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3150").replace(/\/$/, "");
const OUT = join(process.cwd(), "test-output", "fase6");
mkdirSync(OUT, { recursive: true });
const WIDTHS = [375, 768, 1440];
const PHONES = ["tel:+39038275385", "tel:+393759894224", "tel:+393755771084"];

let failures = 0;
const fail = (m) => (failures++, console.error("  ✗", m));
const ok = (m) => console.log("  ✓", m);
const check = (c, m) => (c ? ok(m) : fail(m));

const browser = await chromium.launch();
const ctxFor = (w) => browser.newContext({ viewport: { width: w, height: w < 768 ? 812 : w < 1024 ? 1024 : 900 }, isMobile: w < 768, hasTouch: w < 768 });

/** apre una pagina raccogliendo errori di console e richieste fallite (stesso sito) */
async function visit(page, path, errors) {
  const onConsole = (m) => m.type() === "error" && errors.push(`${path} console: ${m.text().slice(0, 200)}`);
  const onPageErr = (e) => errors.push(`${path} pageerror: ${String(e).slice(0, 200)}`);
  const onResp = (r) => r.url().startsWith(BASE) && r.status() >= 400 && !r.url().includes("/pagina-che-non-esiste") && errors.push(`${path} ${r.status()} ${r.url().replace(BASE, "")}`);
  page.on("console", onConsole);
  page.on("pageerror", onPageErr);
  page.on("response", onResp);
  const res = await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(600);
  page.off("console", onConsole);
  page.off("pageerror", onPageErr);
  page.off("response", onResp);
  return res;
}

// ---------------------------------------------------------------- pagine e link (a 1440)
console.log("\n# Pagine, famiglie, link");
const ctx = await ctxFor(1440);
await ctx.addInitScript(() => {
  localStorage.setItem("tl-intro-seen", "1");
  localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() }));
});
const page = await ctx.newPage();
const errors = [];
await visit(page, "/prodotti", errors);
const families = [...new Set(await page.$$eval('a[href^="/prodotti/"]', (as) => as.map((a) => a.getAttribute("href").split("#")[0])))].filter((h) => h.split("/").length === 3);
// le famiglie senza misure confermate (oggi i disassati) non compaiono nell'elenco ma hanno la pagina
check(families.length >= 9, `famiglie in /prodotti: ${families.length}`);
const PAGES = ["/", "/prodotti", ...families, "/prodotti/disassati", "/configuratore", "/flange", "/su-misura", "/azienda", "/contatti", "/privacy", "/cookie", "/termini", "/shop/richiesta", "/en", "/en/products", "/de", "/es", "/zh"];
const links = new Set();
const tels = new Set();
for (const p of PAGES) {
  const res = await visit(page, p, errors);
  if (!res || res.status() !== 200) fail(`${p} → ${res?.status()}`);
  const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")));
  for (const h of hrefs) {
    if (h.startsWith("tel:")) tels.add(h);
    else if (h.startsWith("/") && !h.startsWith("//")) links.add(h.split("#")[0] || "/");
  }
  const noAlt = await page.$$eval("img:not([alt])", (i) => i.length);
  if (noAlt) fail(`${p}: ${noAlt} immagini senza alt`);
}
ok(`${PAGES.length} pagine visitate`);
for (const t of PHONES) check(tels.has(t), `numero ${t} presente e cliccabile`);
const bad = [];
for (const h of links) {
  const r = await page.request.get(BASE + h, { maxRedirects: 5 });
  if (r.status() >= 400) bad.push(`${h} → ${r.status()}`);
}
check(bad.length === 0, `${links.size} link interni (PDF certificazioni compresi) senza errori${bad.length ? ": " + bad.join(", ") : ""}`);
const pdfs = [...links].filter((h) => h.endsWith(".pdf"));
check(pdfs.some((h) => /cert|iso/i.test(h)), `PDF certificazioni trovati: ${pdfs.filter((h) => /cert|iso/i.test(h)).join(", ") || "nessuno"}`);
const r404 = await page.goto(BASE + "/pagina-che-non-esiste");
check(r404.status() === 404 && (await page.locator("h1").count()) > 0, "pagina 404 con stato 404 e titolo");
await page.screenshot({ path: join(OUT, "404.png") });

// ---------------------------------------------------------------- scroll rotella e tastiera
console.log("\n# Scroll");
await page.goto(BASE + "/azienda");
await page.mouse.move(700, 450);
await page.mouse.wheel(0, 900);
await page.waitForTimeout(700);
const yWheel = await page.evaluate(() => scrollY);
check(yWheel > 300, `rotella: scrollY ${yWheel}`);
for (const [key, label] of [["PageDown", "PagGiù"], ["ArrowDown", "freccia giù"], ["Space", "spazio"]]) {
  const before = await page.evaluate(() => scrollY);
  await page.locator("body").press(key);
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => scrollY);
  check(after > before, `${label}: ${before} → ${after}`);
}
await page.keyboard.press("Home");
await page.waitForTimeout(700);
check((await page.evaluate(() => scrollY)) < 50, "Home torna in cima");
await ctx.close();

// ---------------------------------------------------------------- a 375 / 768 / 1440
const COMBOS = [
  "tipo=twistabile&wr=90&l=600&f1=UBR100&f2=PBR100&fin=argentata&fint=brillantata",
  "tipo=curva&wr=112&piano=H&ang=90&r=std&l1=100&l2=100&f1=CPR112F&f2=UBR84&fin=verniciata&fint=argentata",
  "tipo=twist&wr=75&rot=90&dir=sinistrorso&l=100&f1=UBR120&f2=UBR120&fin=stagnata&fint=stagnata",
  "tipo=tratto&wr=62&l=300&f1=UBR140&f2=PBR140&fin=surtec650&fint=surtec650",
  "tipo=transizione&wr=90&wr2=75&l=100&f1=UBR100&f2=UBR120&fin=grezza&fint=grezza",
  "tipo=terminazione&wr=42&l=70&f1=UG595&fin=altro&fint=argentata",
];
for (const w of WIDTHS) {
  console.log(`\n# ${w} px`);
  const c = await ctxFor(w);
  await c.addInitScript(() => {
    localStorage.setItem("tl-intro-seen", "1");
    localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() }));
  });
  const p = await c.newPage();
  const errs = [];
  for (const path of ["/", "/prodotti", "/configuratore", "/flange", "/contatti", "/azienda"]) {
    await visit(p, path, errs);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 1) fail(`${path}: la pagina sborda di ${over}px`);
    await p.screenshot({ path: join(OUT, `${w}${path.replace(/\//g, "_") || "_home"}.png`) });
  }
  // menu da telefono
  if (w < 1024) {
    await p.goto(BASE + "/");
    const btn = p.getByRole("button", { name: /apri il menu/i });
    await btn.click();
    await p.waitForTimeout(500);
    const nav = p.locator('dialog[open] a[href="/configuratore"], [role="dialog"] a[href="/configuratore"]').first();
    check(await nav.isVisible(), `${w}: menu aperto con il link al configuratore`);
    check((await p.locator('a[href^="tel:"]:visible').count()) >= 3, `${w}: 3 telefoni nel menu`);
    await p.screenshot({ path: join(OUT, `${w}_menu.png`) });
    await p.keyboard.press("Escape");
  }
  // configuratore: combinazioni diverse fino alla richiesta
  for (const q of COMBOS.slice(0, w === 1440 ? COMBOS.length : 2)) {
    await visit(p, `/configuratore?${q}`, errs);
    const steps = p.locator('[aria-label="Passi del configuratore"] button');
    await steps.nth((await steps.count()) - 1).click();
    await p.waitForTimeout(400);
    const add = p.locator("[data-add-premium]");
    if (!(await add.isEnabled())) {
      fail(`${w}: ${q} non aggiungibile`);
      continue;
    }
    await add.click();
    await p.waitForTimeout(300);
  }
  const items = await p.evaluate(() => JSON.parse(localStorage.getItem("tl-request-v1") || "[]").length);
  check(items === (w === 1440 ? COMBOS.length : 2), `${w}: ${items} pezzi nella richiesta`);
  // invio vero (modalità prova) con allegato, solo a 1440 e 375
  if (w !== 768) {
    await visit(p, "/shop/richiesta", errs);
    await p.locator('input[name="company"]').fill("Prova Srl");
    await p.locator('input[name="name"]').fill("Mario Prova");
    await p.locator('input[name="email"]').fill("prova@example.com");
    const country = p.locator('[name="country"]');
    if ((await country.evaluate((e) => e.tagName)) === "SELECT") await country.selectOption({ index: 1 });
    else await country.fill("Italia");
    await p.locator('input[type="file"]').first().setInputFiles({ name: "disegno-prova.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% prova\n") });
    await p.locator("[data-privacy]").check();
    await p.waitForTimeout(3200); // il modulo scarta gli invii più veloci di 3 s (antispam)
    const [resp] = await Promise.all([p.waitForResponse((r) => r.url().includes("/api/quote") && r.request().method() === "POST"), p.locator('button[type="submit"]:visible').first().click()]);
    const body = await resp.json().catch(() => ({}));
    check(resp.status() === 200 && body.ok && body.number, `${w}: invio preventivo con allegato → ${resp.status()} ${body.number ?? JSON.stringify(body)}`);
    await p.waitForURL(/inviata|sent/, { timeout: 10000 }).catch(() => fail(`${w}: nessuna pagina di conferma`));
    if (body.number) {
      const dir = join(process.cwd(), "test-output", "quote", body.number);
      check(existsSync(dir) && readdirSync(dir).some((f) => f.startsWith("ufficio")), `${w}: email per l'ufficio scritta in test-output/quote/${body.number}`);
    }
    await p.screenshot({ path: join(OUT, `${w}_inviata.png`) });
  }
  errors.push(...errs.map((e) => `[${w}] ${e}`));
  await c.close();
}

// ---------------------------------------------------------------- antispam: invio troppo veloce
console.log("\n# Antispam");
const c2 = await browser.newContext();
const quick = await c2.request.post(BASE + "/api/quote", { headers: { origin: BASE }, multipart: { payload: JSON.stringify({ website: "http://spam.example", elapsedMs: 100, items: [], customer: {} }) } });
const qb = await quick.json().catch(() => ({}));
check(quick.status() === 200 && !existsSync(join(process.cwd(), "test-output", "quote", String(qb.number ?? "x"))), "honeypot pieno: risposta finta, nessuna email");
await c2.close();

console.log("\n# Errori raccolti");
const uniq = [...new Set(errors)];
uniq.forEach((e) => fail(e));
if (!uniq.length) ok("nessun errore in console né richieste fallite");
writeFileSync(join(OUT, "errori.json"), JSON.stringify(uniq, null, 2));
await browser.close();
console.log(failures ? `\n${failures} problemi` : "\nTutto pulito");
process.exit(failures ? 1 : 0);
