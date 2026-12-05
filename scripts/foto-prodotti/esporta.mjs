#!/usr/bin/env node
/**
 * FOTO PRODOTTO, passo 1 di 3: esporta i modelli 3D veri del sito (src/3d/modello.ts) in OBJ.
 *   test-output/foto-prodotti/modelli/<id>.obj   millimetri, un oggetto per parte (corpo / flangia),
 *                                               un materiale per zona (interno / esterno / faccia / gomma)
 *   test-output/foto-prodotti/modelli/elenco.json  nomi, famiglie e colori delle zone (gli stessi del 3D)
 * Poi: passo 2 = Blender (scripts/foto-prodotti/studio.py), passo 3 = scripts/foto-prodotti/converti.mjs.
 * Tutto insieme: npm run foto:prodotti     (un solo pezzo: npm run foto:prodotti -- --solo curva-e,UBR-100)
 */
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const TMP = join(ROOT, "test-output", "foto-prodotti");
const OUT = join(TMP, "modelli");
const arg = (nome) => {
  const i = process.argv.indexOf(nome);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const solo = arg("--solo")?.split(",").map((s) => s.trim()).filter(Boolean);
const t0 = Date.now();

mkdirSync(OUT, { recursive: true });
const bundle = join(TMP, "esporta-entry.mjs");
await build({ entryPoints: [join(ROOT, "scripts", "foto-prodotti", "esporta-entry.ts")], bundle: true, platform: "node", format: "esm", outfile: bundle, alias: { "@": join(ROOT, "src") }, logLevel: "warning" });
const M = await import(`${pathToFileURL(bundle).href}?t=${t0}`);

writeFileSync(join(OUT, "zone.mtl"), ["interno", "esterno", "faccia", "gomma"].map((z) => `newmtl ${z}\nKd 0.8 0.8 0.8\n`).join("\n"));
const tutte = M.voci();
const scelte = solo ? tutte.filter((v) => solo.includes(v.id) || solo.includes(v.file)) : tutte;
const elenco = [];
const errori = [];
let peso = 0;
for (const v of scelte) {
  try {
    const { obj, voce } = M.esporta(v.id);
    writeFileSync(join(OUT, `${v.file}.obj`), obj);
    peso += obj.length;
    elenco.push(voce);
  } catch (e) {
    errori.push(`${v.id}: ${e?.message ?? e}`);
  }
}
writeFileSync(join(OUT, "elenco.json"), JSON.stringify(elenco, null, 1));
console.log(`foto-prodotti · esporta: ${elenco.length} modelli (${elenco.filter((x) => x.tipo === "prodotto").length} prodotti, ${elenco.filter((x) => x.tipo === "flangia").length} flange) · ${(peso / 1048576).toFixed(1)} MB · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (errori.length) {
  console.error("Errori:", errori);
  process.exit(1);
}
