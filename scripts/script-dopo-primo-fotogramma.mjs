// Dopo `next build`: nelle pagine già scritte (HTML prerenderizzato) il JavaScript parte DOPO il primo
// fotogramma invece che insieme alla pagina.
//
// Perché: Next mette nell'<head> una decina di <script async> e un preload. Su un telefono lento si scaricano
// e si eseguono in gara con il primo disegno: testo e poster, che sono già nell'HTML (CSS e poster in linea),
// restano ad aspettare. Qui i tag vengono tolti e al loro posto resta un piccolo script in linea che li
// reinserisce appena il browser segnala il primo disegno (first-contentful-paint). Niente viene tolto dalla
// pagina: menu, banner, animazioni, 3D partono come prima, un attimo dopo il primo fotogramma.
//
// I clic sui pulsanti fatti nell'attimo fra il primo disegno e l'idratazione non si perdono: lo script in
// linea li ricorda e li ripete quando la pagina è pronta (src/components/ui/ClickTracker.tsx chiama __tlPronta).
//
// Reti di sicurezza: scheda in secondo piano → subito; browser senza «paint timing» → dopo due fotogrammi;
// in ogni caso entro 3 secondi. Senza JavaScript non cambia nulla.
//
//   node scripts/script-dopo-primo-fotogramma.mjs            (cartella da NEXT_DIST_DIR, altrimenti .next)
//   node scripts/script-dopo-primo-fotogramma.mjs --check    solo conteggio, non scrive
//   SCRIPT_SUBITO=1 → non fa nulla (per confronti o in caso di problemi)
//
// Tocca gli HTML prerenderizzati: <dist>/server/app/**/*.html in locale e, su Vercel (dove Next scrive le
// pagine direttamente nella cartella di uscita), anche .vercel/output e /vercel/output.
// È idempotente: una pagina già trattata resta com'è.
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const DIST = process.env.NEXT_DIST_DIR || ".next";
const APP = join(DIST, "server", "app");
const SOLO_CONTA = process.argv.includes("--check");

if (process.env.SCRIPT_SUBITO === "1") {
  console.log("script-dopo-primo-fotogramma: spento (SCRIPT_SUBITO=1)");
  process.exit(0);
}
// cartelle dove possono stare le pagine già scritte: quella di Next e quelle di uscita di Vercel
const RADICI = [...new Set([APP, join(DIST, "server", "pages"), join(DIST, "output"), join(DIST, "adapter"), join(".vercel", "output"), "/vercel/output"])].filter((d) => existsSync(d));
if (!RADICI.length) {
  console.error(`script-dopo-primo-fotogramma: manca ${APP} (lanciare dopo next build)`);
  process.exit(1);
}

// Solo i tag che Next/React scrivono per i pezzi dell'app: src nei chunk, async, nessun altro attributo.
// Se un giorno avranno nonce/integrity/crossorigin non corrispondono più e la pagina resta com'è.
const TAG = /<script src="(\/_next\/static\/(?:immutable\/)?chunks\/[^"]+\.js)" async=""><\/script>/g;
const PRELOAD = /<link rel="preload" as="script" fetchPriority="low" href="\/_next\/static\/(?:immutable\/)?chunks\/[^"]+\.js"\/>/g;
const SEGNO = '<script id="tl-js">';
const GIA_FATTO = /<script id="tl-js">.*?\}\)\((\[[^\]]*\])\)<\/script>/;

/** Lo script in linea: reinserisce i <script async> (stessi indirizzi, stesso ordine) dopo il primo disegno. */
const caricatore = (lista) =>
  `${SEGNO}(function(u){var d=document,f=0,P=window.PerformanceObserver;function go(){if(f)return;f=1;for(var i=0;i<u.length;i++){var s=d.createElement("script");s.src=u[i];s.setAttribute("async","");d.head.appendChild(s)}}` +
  // clic sui pulsanti fatti prima che la pagina sia «viva» (menu, banner, tema): ricordati e ripetuti appena
  // React ha agganciato i gestori (window.__tlPronta, chiamata da ClickTracker). I link funzionano già da soli;
  // i pulsanti di invio dei moduli non si toccano.
  // Da quando React è in ascolto sul documento (proprietà _reactListening…) i clic li gestisce lui, anche a
  // idratazione in corso: da lì in poi non si ricordano più, così nessun clic viene ripetuto due volte.
  `var q=[];function r(){for(var p in d)if(p.indexOf("_reactListening")===0)return 1}function k(e){var b=e.target&&e.target.closest&&e.target.closest("button");if(b&&q.length<3&&q[q.length-1]!==b&&!(b.type==="submit"&&b.form)&&!r())q.push(b)}` +
  `d.addEventListener("click",k,true);` +
  `window.__tlPronta=function(){d.removeEventListener("click",k,true);setTimeout(function(){for(var i=0;i<q.length;i++)q[i].isConnected&&q[i].click();q=[]},0)};` +
  `if(d.visibilityState==="hidden")return go();` +
  `d.addEventListener("visibilitychange",function(){if(d.visibilityState==="hidden")go()});` +
  `setTimeout(go,3000);` +
  `if(P&&P.supportedEntryTypes&&P.supportedEntryTypes.indexOf("paint")>-1){try{new P(function(l,o){if(l.getEntriesByName("first-contentful-paint").length){o.disconnect();go()}}).observe({type:"paint",buffered:true})}catch(e){go()}}` +
  `else requestAnimationFrame(function(){requestAnimationFrame(go)})` +
  `})(${JSON.stringify(lista)})</script>`;

function* pagine(dir) {
  let voci;
  try {
    voci = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const v of voci) {
    const p = join(dir, v.name);
    if (v.isDirectory()) {
      if (v.name !== "node_modules") yield* pagine(p);
    } else if (v.name.endsWith(".html") || v.name.endsWith(".prerender-fallback")) yield p;
  }
}
function* tutte() {
  for (const r of RADICI) yield* pagine(r);
}

let fatte = 0, gia = 0, saltate = 0, tag = 0;
for (const file of tutte()) {
  const html = readFileSync(file, "utf8");
  if (html.includes(SEGNO)) {
    // già trattata: se il caricatore qui sopra è cambiato lo riscrive con la stessa lista, altrimenti la lascia
    const m = html.match(GIA_FATTO);
    const nuovo = m ? html.replace(GIA_FATTO, () => caricatore(JSON.parse(m[1]))) : html;
    if (nuovo !== html && !SOLO_CONTA) writeFileSync(file, nuovo);
    gia++;
    continue;
  }
  const lista = [...html.matchAll(TAG)].map((m) => m[1]);
  if (!lista.length) { saltate++; continue; }
  // il caricatore prende il posto dell'ultimo tag (quello di avvio, nel <body> dopo il contenuto)
  let n = 0;
  const nuovo = html.replace(TAG, () => (++n === lista.length ? caricatore([...new Set(lista)]) : "")).replace(PRELOAD, "");
  tag += lista.length;
  fatte++;
  if (!SOLO_CONTA) writeFileSync(file, nuovo);
}
console.log(`script-dopo-primo-fotogramma: ${fatte} pagine ${SOLO_CONTA ? "da trattare" : "trattate"} (${tag} tag script), ${gia} già fatte, ${saltate} senza script (${RADICI.join(", ")})`);
if (!fatte && !gia) {
  console.error("script-dopo-primo-fotogramma: nessuna pagina trovata con i tag attesi: Next ha cambiato formato? Le pagine restano come le ha scritte Next.");
  for (const r of [...RADICI, DIST, "/vercel", "."]) {
    try {
      console.error(`  ${r}: ${readdirSync(r).slice(0, 40).join(" ")}`);
    } catch {}
  }
}

// Diagnosi (solo su Vercel, finché le pagine dell'app non risultano trattate): dove sono gli HTML prerenderizzati?
if (process.env.VERCEL && fatte + gia < 10) {
  const { openSync, readSync, closeSync, statSync } = await import("node:fs");
  const trovati = [];
  const estensioni = {};
  const gira = (dir, liv) => {
    let voci;
    try { voci = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const v of voci) {
      const p = join(dir, v.name);
      if (v.isDirectory()) {
        if (!["node_modules", "cache", "static", ".git", "public", "src"].includes(v.name) && liv < 9) gira(p, liv + 1);
        continue;
      }
      try {
        if (statSync(p).size > 3e6) continue;
        const fd = openSync(p, "r");
        const b = Buffer.alloc(15);
        readSync(fd, b, 0, 15, 0);
        closeSync(fd);
        if (b.toString().startsWith("<!DOCTYPE html>")) {
          const e = v.name.includes(".") ? v.name.slice(v.name.indexOf(".")) : "(nessuna)";
          estensioni[e] = (estensioni[e] ?? 0) + 1;
          if (trovati.length < 14) trovati.push(p);
        }
      } catch {}
    }
  };
  for (const r of [DIST, ".vercel", "/vercel/output"]) gira(r, 0);
  console.error("diagnosi HTML:", JSON.stringify(estensioni), "\n  " + trovati.join("\n  "));
}
