#!/usr/bin/env node
/**
 * Prova del flusso «pezzi → I tuoi dati» di «La tua richiesta» (23/12/2026), a 1440 e 390 px.
 * Avvio del sito:  QUOTE_TEST_MODE=1 npx next start --port 3311   (nessuna email vera)
 * Poi:             BASE=http://it.localhost:3311 BASE_COM=http://com.localhost:3311 node scripts/prova-flusso-richiesta.mjs
 *
 * Per ogni larghezza:
 *  A. dal configuratore, «Continua» porta a …/shop/richiesta#dati: passo 2 aperto, riepilogo dei pezzi sopra,
 *     fuoco sul primo campo, campo dentro lo schermo;
 *  B. «Modifica» torna ai pezzi, si cambia la quantità, «Continua» riporta ai dati con il riepilogo aggiornato;
 *  C. il tasto Indietro del browser dal passo 2 torna ai pezzi (non esce dalla pagina);
 *  D. invio a vuoto: errori in italiano, fuoco sul primo campo sbagliato;
 *  E. invio compilato: pagina «inviata»;
 *  F. richiesta vuota aperta su #dati: si resta sui pezzi, «Continua» spento;
 *  G. pezzo su disegno senza descrizione: «Continua» non passa e mostra l'errore;
 *  H. le 5 lingue: etichette dei passi e messaggi di errore tradotti (nessuna chiave a vista);
 *  I. dalla scheda di una flangia, «Richiedi preventivo» porta al passo 2.
 * In più: la home ha una sola sezione del configuratore, in tutte le lingue.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE ?? "http://it.localhost:3311";
/** Le lingue estere stanno sull'altro dominio (docs/due-domini.md). */
const BASE_COM = process.env.BASE_COM ?? "http://com.localhost:3311";
// Sul sito vero (LIVE=1) l'invio parte davvero: UNA volta sola (a 1440 px), con «TEST LIMITLESS – ignorare»
// in azienda, nome e note. A 390 px l'invio viene saltato. EMAIL = dove arriva la conferma al cliente.
const LIVE = process.env.LIVE === "1";
const TEST = "TEST LIMITLESS – ignorare";
const AZIENDA = LIVE ? TEST : "Prova Limitless Srl";
const NOME = LIVE ? TEST : "Prova Limitless";
const EMAIL = process.env.EMAIL ?? "prova@example.test";
const OUT = join(process.cwd(), "screenshots", LIVE ? "23-12-online/dal-vivo" : "23-12-online");
mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (cond, msg) => {
  if (cond) console.log("  ✓", msg);
  else {
    failures++;
    console.error("  ✗", msg);
  }
};

const LINGUE = {
  it: { home: "/", req: "/shop/richiesta", dati: "I tuoi dati", continua: "Continua: i tuoi dati", errore: "Inserisci il nome dell’azienda.", modifica: "Modifica" },
  en: { home: "/", req: "/shop/request", dati: "Your details", continua: "Continue: your details", errore: "Enter the company name.", modifica: "Edit" },
  de: { home: "/de", req: "/de/shop/anfrage", dati: "Ihre Daten", continua: "Weiter: Ihre Daten", errore: "Geben Sie den Firmennamen ein.", modifica: "Ändern" },
  es: { home: "/es", req: "/es/shop/solicitud", dati: "Sus datos", continua: "Continuar: sus datos", errore: "Introduzca el nombre de la empresa.", modifica: "Modificar" },
  zh: { home: "/zh", req: "/zh/shop/request", dati: "您的信息", continua: "下一步：您的信息", errore: "请输入公司名称。", modifica: "修改" },
};
const PEZZO = [{ id: "prova-1", kind: "configured", code: "CURVA-H · WR-90 · 90°", detail: "Curva piano H · WR-90", qty: 1, notes: "" }];

const browser = await chromium.launch({ args: process.env.GPU === "1" ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

for (const vp of [
  { nome: "1440", width: 1440, height: 900, mobile: false },
  { nome: "390", width: 390, height: 844, mobile: true },
  // VP=1440 o VP=390: una larghezza sola, per lanciarle insieme in due processi
].filter((v) => !process.env.VP || process.env.VP === v.nome)) {
  console.log(`\n===== ${vp.nome} px =====`);
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: vp.mobile ? 2 : 1 });
  await ctx.addInitScript(() => localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  const stepNow = () => page.getAttribute("form[data-step]", "data-step");
  const continua = () => page.locator(vp.mobile ? "[data-continue-mobile]" : "[data-continue]");
  const invia = () => page.locator(vp.mobile ? "[data-submit-mobile]" : "[data-submit]");
  const inSchermo = async (sel) => {
    const b = await page.locator(sel).boundingBox();
    return b && b.y >= 0 && b.y + b.height <= vp.height;
  };
  const semina = (items) => page.evaluate((v) => localStorage.setItem("tl-request-v1", JSON.stringify(v)), items);

  try {
    /* ---------------------------------------------------------------- A */
    console.log("A. Dal configuratore al passo «I tuoi dati»");
    await page.goto(`${BASE}/configuratore?tipo=curva&piano=H&wr=90&ang=90&l1=100&l2=100&f1=UBR100&f2=CPR90G&fin=brillantata`, { waitUntil: "load" });
    await page.waitForSelector("[data-premium-configurator]", { timeout: 60000 });
    for (let i = 0; i < 9 && !(await page.locator("[data-continue-request]").isVisible().catch(() => false)); i++) {
      await page.locator("[data-next]").first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    await page.locator("[data-continue-request]").scrollIntoViewIfNeeded();
    check(await page.locator("[data-continue-request]").isEnabled(), "pulsante «Continua» del configuratore attivo");
    await page.locator("[data-continue-request]").click();
    await page.waitForURL(/\/shop\/richiesta#dati$/, { timeout: 30000 });
    await page.waitForFunction(() => document.querySelector("form[data-step]")?.getAttribute("data-step") === "data", null, { timeout: 15000 });
    check(true, `arrivo su ${page.url().replace(BASE, "")} con il passo 2 aperto`);
    await page.waitForFunction(() => document.activeElement?.getAttribute("name") === "company", null, { timeout: 8000 }).catch(() => {});
    check((await page.evaluate(() => document.activeElement?.getAttribute("name"))) === "company", "fuoco sul primo campo (Azienda)");
    await page.waitForTimeout(900);
    check(await inSchermo("input[name=company]"), "il campo Azienda è dentro lo schermo senza scorrere");
    check(await page.locator("[data-step-summary]").isVisible(), "riepilogo dei pezzi sopra i dati");
    check((await page.locator("[data-step-summary] li").count()) === 1, "1 pezzo nel riepilogo");
    check(!(await page.locator("[data-step-panel=items]").isVisible()), "il passo dei pezzi è chiuso");
    check((await page.getAttribute("[data-step-tab=data]", "aria-current")) === "step", "indicatore: passo 2 attivo");
    await page.screenshot({ path: join(OUT, `flusso-${vp.nome}-1-dati.png`) });

    /* ---------------------------------------------------------------- B */
    console.log("B. «Modifica» e ritorno");
    await page.locator("[data-edit-items]").click();
    check((await stepNow()) === "items", "«Modifica» torna ai pezzi");
    check(!page.url().includes("#dati"), "indirizzo senza #dati");
    check(await page.locator("[data-request-item]").first().isVisible(), "lista dei pezzi visibile");
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUT, `flusso-${vp.nome}-2-pezzi.png`) });
    await page.locator("[data-qty]").first().fill("3");
    if (LIVE) await page.locator("[data-notes]").first().fill(`${TEST}. Prova tecnica del sito dopo la messa online: non è una richiesta vera.`);
    check(await continua().isVisible(), "pulsante «Continua: i tuoi dati» visibile");
    check(((await continua().textContent()) ?? "").trim() === LINGUE.it.continua, "testo del pulsante");
    await continua().click();
    check((await stepNow()) === "data", "«Continua» apre i dati");
    check(((await page.locator("[data-step-summary]").textContent()) ?? "").includes("× 3"), "riepilogo aggiornato (× 3)");

    /* ---------------------------------------------------------------- C */
    console.log("C. Tasto Indietro del browser");
    await page.goBack();
    await page.waitForTimeout(400);
    check(/\/shop\/richiesta$/.test(page.url()) && (await stepNow()) === "items", "Indietro dal passo 2 torna ai pezzi, stessa pagina");
    await page.goForward();
    await page.waitForTimeout(400);
    check((await stepNow()) === "data", "Avanti riapre i dati");

    /* ---------------------------------------------------------------- D */
    console.log("D. Invio a vuoto");
    await invia().click();
    await page.waitForTimeout(300);
    check(await page.locator("[id$=company-error]").isVisible(), "errore sul campo Azienda");
    check(((await page.locator("[id$=company-error]").textContent()) ?? "").trim() === LINGUE.it.errore, "messaggio in italiano");
    check((await page.locator(".field-error:visible").count()) >= 5, "errori su tutti i campi obbligatori e riepilogo errori");
    check((await page.evaluate(() => document.activeElement?.getAttribute("name"))) === "company", "fuoco sul primo campo da correggere");
    check((await stepNow()) === "data", "si resta sul passo dei dati");
    await page.screenshot({ path: join(OUT, `flusso-${vp.nome}-3-errori.png`) });
    // un campo solo sbagliato: fuoco lì
    await page.locator("input[name=company]").fill(AZIENDA);
    await page.locator("input[name=name]").fill(NOME);
    await page.locator("input[name=email]").fill("non-è-una-email");
    await page.locator("[data-country]").fill("Italia");
    await page.locator("[data-privacy]").check();
    await invia().click();
    check((await page.evaluate(() => document.activeElement?.getAttribute("name"))) === "email", "email non valida: fuoco sull'email");
    check(await page.locator("[id$=email-error]").isVisible(), "errore dell'email mostrato");

    /* ---------------------------------------------------------------- E */
    console.log("E. Invio compilato (modalità prova, nessuna email vera)");
    if (LIVE && vp.mobile) {
      console.log("  – invio saltato a 390 px sul sito vero (un solo invio di prova, già fatto a 1440)");
    } else {
      await page.locator("input[name=email]").fill(EMAIL);
      await page.waitForTimeout(3200);
      await invia().click();
      const esito = await Promise.race([
        page.waitForURL(/\/shop\/richiesta\/inviata/, { timeout: 90000 }).then(() => "inviata"),
        page.locator("[data-send-error]:visible").first().waitFor({ timeout: 90000 }).then(() => "errore"),
      ]);
      if (esito === "errore") {
        check(false, `invio NON riuscito: «${((await page.locator("[data-send-error]:visible").first().textContent()) ?? "").trim()}»`);
        await page.screenshot({ path: join(OUT, `flusso-${vp.nome}-4-errore-invio.png`) });
      } else {
        const numero = ((await page.locator("[data-request-number]").textContent()) ?? "").trim();
        check(/^TL-\d{6}-\d{4}$/.test(numero), `pagina «inviata» con numero ${numero}`);
        await page.screenshot({ path: join(OUT, `flusso-${vp.nome}-4-inviata.png`) });
      }
    }

    /* ---------------------------------------------------------------- F */
    console.log("F. Richiesta vuota aperta su #dati");
    await page.goto(`${BASE}/shop/richiesta#dati`, { waitUntil: "load" });
    await page.waitForTimeout(800);
    check((await stepNow()) === "items", "senza pezzi si resta sul passo 1");
    check(await continua().isDisabled(), "«Continua» spento");
    check(!(await page.locator("input[name=company]").isVisible()), "i dati non sono mostrati");

    /* ---------------------------------------------------------------- G */
    console.log("G. Pezzo su disegno senza descrizione");
    await semina([{ id: "prova-c", kind: "custom", code: "SU DISEGNO", qty: 1, notes: "" }]);
    await page.goto(`${BASE}/shop/richiesta#dati`, { waitUntil: "load" });
    await page.reload({ waitUntil: "load" }); // stesso indirizzo di prima: senza ricaricare la pagina non riparte
    await page.waitForSelector("[data-request-item]");
    check((await stepNow()) === "items", "pezzo incompleto: si resta sui pezzi anche con #dati");
    await continua().click();
    check((await stepNow()) === "items" && (await page.locator("[data-request-item] .field-error").isVisible()), "«Continua» non passa e mostra l'errore sul pezzo");
    await page.locator("[data-notes]").first().fill("Curva piano H a 45° con flange UG-39/U");
    await continua().click();
    check((await stepNow()) === "data", "con la descrizione si passa ai dati");

    /* ---------------------------------------------------------------- H */
    console.log("H. Le 5 lingue");
    for (const [l, d] of Object.entries(LINGUE)) {
      await page.goto(`${d === LINGUE.it ? BASE : BASE_COM}${d.req}`, { waitUntil: "load" });
      await semina(PEZZO); // la lista sta nel browser, separata per dominio
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector("[data-request-item]");
      const pulsante = ((await continua().textContent()) ?? "").trim();
      await continua().click();
      const titolo = ((await page.locator("[data-step-panel=data] h2").nth(1).textContent()) ?? "").trim();
      const modifica = ((await page.locator("[data-edit-items]").textContent()) ?? "").trim();
      await invia().click();
      const errore = ((await page.locator("[id$=company-error]").textContent()) ?? "").trim();
      const testo = await page.locator("form[data-step]").innerText();
      const scorr = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(pulsante === d.continua && titolo === d.dati && modifica === d.modifica && errore === d.errore, `${l}: «${pulsante}» · «${titolo}» · «${modifica}» · «${errore}»`);
      check(!/request\.[a-zA-Z]+/.test(testo), `${l}: nessuna chiave di traduzione a vista`);
      check(scorr <= 1, `${l}: nessuno scorrimento orizzontale (${scorr})`);
      if (l !== "it") await page.screenshot({ path: join(OUT, `flusso-${vp.nome}-lingua-${l}.png`) });
    }

    /* ---------------------------------------------------------------- I */
    console.log("I. Dalla scheda di una flangia");
    await page.evaluate(() => localStorage.removeItem("tl-request-v1"));
    await page.goto(`${BASE}/flange/UBR-100`, { waitUntil: "load" });
    await page.locator("[data-richiedi-pezzo]").first().click();
    await page.waitForURL(/\/shop\/richiesta#dati$/, { timeout: 30000 });
    await page.waitForFunction(() => document.querySelector("form[data-step]")?.getAttribute("data-step") === "data", null, { timeout: 15000 });
    check(((await page.locator("[data-step-summary]").textContent()) ?? "").includes("UBR-100"), "passo 2 aperto con UBR-100 nel riepilogo");

    /* ---------------------------------------------------------------- home */
    console.log("Home: una sola sezione del configuratore");
    for (const [l, d] of Object.entries(LINGUE)) {
      await page.goto(`${d === LINGUE.it ? BASE : BASE_COM}${d.home}`, { waitUntil: "load" });
      const r = await page.evaluate(() => ({
        vecchia: document.querySelectorAll(".hv-config, #hv-config").length,
        nuova: document.querySelectorAll(".hw-onda").length,
        h2: [...document.querySelectorAll("main h2, .hv h2")].map((h) => h.textContent.trim()),
        ancore: [...document.querySelectorAll('a[href*="#"]')].map((a) => a.getAttribute("href")).filter((h) => /hv-config/.test(h)),
      }));
      check(r.vecchia === 0 && r.nuova === 1 && r.ancore.length === 0 && new Set(r.h2).size === r.h2.length, `${l}: sezione vecchia assente, nuova presente, nessun titolo doppio (${r.h2.length} titoli)`);
    }
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    await page.screenshot({ path: join(OUT, `home-${vp.nome}.jpg`), fullPage: true, type: "jpeg", quality: 70 });
  } catch (e) {
    failures++;
    console.error("  ✗ interrotto:", String(e).slice(0, 400));
    await page.screenshot({ path: join(OUT, `flusso-${vp.nome}-ERRORE.png`) }).catch(() => {});
  }
  check(errors.length === 0, `nessun errore in console${errors.length ? `: ${errors.slice(0, 3).join(" · ")}` : ""}`);
  await ctx.close();
}
await browser.close();
console.log(failures ? `\n${failures} controlli falliti` : "\nTutti i controlli superati");
process.exit(failures ? 1 : 0);
