#!/usr/bin/env node
/**
 * Segnaposto e note interne nelle pagine già costruite (.next/server/app/**.html), senza browser:
 * stesse diciture di check-placeholders.mjs, cercate nel testo visibile (script, stili e attributi esclusi).
 * Uso: build di produzione (NEXT_PUBLIC_DEMO=false), poi  node scripts/controllo-segnaposto-html.mjs
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(process.cwd(), ".next", "server", "app");
const PATTERNS = [/DA COMPLETARE/i, /TO BE COMPLETED/i, /Versione demo/i, /Demo version/i, /\bmanca:/i, /\bmissing:/i, /Dati dimostrativi/i, /Demo data/i, /\[DA /, /segnaposto/i, /placeholder/i, /●/, /Bozza da far revisionare/i, /Valori da verificare/i, /da confermare con l.ufficio tecnico/i, /to be confirmed by the engineering office/i, /%[a-zA-Z]+%/, /\bESEMPIO\b/, /\bEXAMPLE: not published/i, /Bozza: non pubblicata/i, /lorem ipsum/i, /\bTODO\b/, /\bXXX\b/];
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
for (const f of readdirSync(join(process.cwd(), "messages")).filter((n) => /^[a-z]{2}\.json$/.test(n))) {
  const m = JSON.parse(readFileSync(join(process.cwd(), "messages", f), "utf8"));
  const c = m.common ?? {};
  for (const v of [c.todo, c.demoBadge, c.demoData, c.draftNote, c.photoPlaceholder, m.tables?.verify, (c.missing ?? "").split("{")[0].trim()]) if (v && v.length > 2) PATTERNS.push(new RegExp(escRe(v), "i"));
}
const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n.endsWith(".html")) files.push(p);
  }
};
walk(ROOT);
const testo = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<template[\s\S]*?<\/template>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ");
let problemi = 0;
const robots = { index: 0, noindex: 0 };
for (const f of files) {
  const html = readFileSync(f, "utf8");
  const nome = relative(ROOT, f).replace(/\\/g, "/");
  if (/\/dev\/|^_/.test(nome)) continue;
  /<meta name="robots" content="noindex/.test(html) ? robots.noindex++ : robots.index++;
  const t = testo(html);
  for (const re of PATTERNS) {
    const m = t.match(re);
    if (m) {
      problemi++;
      const i = m.index ?? 0;
      console.log(`✗ ${nome}: ${re} → «…${t.slice(Math.max(0, i - 50), i + 70).replace(/\s+/g, " ")}…»`);
    }
  }
}
console.log(`${files.length} pagine HTML lette · indicizzabili ${robots.index} · noindex ${robots.noindex} · ${problemi} segnaposto trovati`);
process.exit(problemi ? 1 : 0);
