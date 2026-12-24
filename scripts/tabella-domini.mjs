#!/usr/bin/env node
/** Da docs/domini/indirizzi.csv (scripts/prova-domini.mjs) alla tabella leggibile docs/domini/INDIRIZZI.md. */
import { readFileSync, writeFileSync } from "node:fs";
const righe = readFileSync("docs/domini/indirizzi.csv", "utf8").trim().split(/\r?\n/).slice(1).map((r) => r.split(";"));
const breve = (u) => decodeURI(u.replace("https://", ""));
const esito = ([, , stato, verso, fine]) => (verso ? `${stato} → ${breve(verso)} (${fine})` : `${stato}`);
const per = new Map();
for (const r of righe) {
  const u = new URL(r[1]);
  const k = `${r[0]}|${u.pathname}`;
  per.set(k, { ...(per.get(k) ?? {}), [u.host.endsWith(".it") ? "it" : "com"]: r });
}
const flangia = /^(\/(en|es|zh|de))?\/(flange|flanges|bridas|flansche)\/./;
const out = [
  "# Dove finisce ogni indirizzo",
  "",
  `${righe.length} indirizzi provati (${per.size} percorsi, ognuno chiesto sui due domini). Risposta finale diversa da 200: **${righe.filter((r) => r[4] !== "200").length}**. Redirect di fila: al massimo **${Math.max(...righe.map((r) => Number(r[5])))}**.`,
  "",
  "«200» = la pagina si apre a quell'indirizzo. «301 → …» = rimanda lì, e tra parentesi c'è la risposta della pagina di arrivo. L'elenco completo, flange comprese, è in `indirizzi.csv`.",
];
for (const tipo of ["pagina online il 23/12", "pagina fuori sitemap", "indirizzo già rimosso o del vecchio sito", "scheda PDF"]) {
  const voci = [...per].filter(([k]) => k.startsWith(`${tipo}|`)).map(([k, v]) => [k.split("|")[1], v]);
  const mostra = voci.filter(([p]) => !flangia.test(p));
  out.push("", `## ${tipo[0].toUpperCase()}${tipo.slice(1)}`, "", "| Percorso | su tecnolambro.it | su tecnolambro.com |", "|---|---|---|");
  for (const [p, v] of mostra) out.push(`| \`${p}\` | ${esito(v.it)} | ${esito(v.com)} |`);
  if (voci.length > mostra.length) {
    out.push(`| **Schede flangia: ${voci.length - mostra.length} percorsi**, per esempio: | | |`);
    for (const [p, v] of voci.filter(([p]) => /UBR-100$/.test(p))) out.push(`| \`${p}\` | ${esito(v.it)} | ${esito(v.com)} |`);
  }
}
writeFileSync("docs/domini/INDIRIZZI.md", out.join("\n") + "\n");
console.log(out.slice(0, 40).join("\n"));
