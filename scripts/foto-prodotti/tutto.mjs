#!/usr/bin/env node
/**
 * FOTO PRODOTTO: i tre passi in fila.   npm run foto:prodotti
 *   1) esporta.mjs  modelli 3D del sito -> OBJ          2) studio.py  Blender (Cycles) -> master PNG
 *   3) converti.mjs master -> public/foto-prodotti/_render/<id>-640|1280.avif|webp
 * Un solo pezzo: npm run foto:prodotti -- --solo curva-e,UBR-100 --rifai     Tutto da capo: aggiungi --rifai
 *
 * Le foto già fatte si saltano: il comando si può interrompere e rilanciare, riprende da dove era.
 * Altre opzioni (passano a Blender): --larghezza 1280  --campioni 64  --thread 6  --smusso 4
 * Blender: si cerca in BLENDER (variabile d'ambiente), poi nelle cartelle solite, poi nel PATH.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const val = (nome) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
};
const solo = val("--solo");

function trovaBlender() {
  if (process.env.BLENDER && existsSync(process.env.BLENDER)) return process.env.BLENDER;
  const basi = [process.env.ProgramFiles && join(process.env.ProgramFiles, "Blender Foundation"), "/Applications/Blender.app/Contents/MacOS"].filter(Boolean);
  for (const base of basi) {
    if (!existsSync(base)) continue;
    if (existsSync(join(base, "Blender"))) return join(base, "Blender");
    // la versione più recente installata
    const versioni = readdirSync(base).filter((d) => existsSync(join(base, d, "blender.exe"))).sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
    if (versioni.length) return join(base, versioni[0], "blender.exe");
  }
  return "blender";
}

function passo(nome, comando, argomenti) {
  console.log(`\n— ${nome}`);
  const r = spawnSync(comando, argomenti, { cwd: ROOT, stdio: "inherit" });
  if (r.error || r.status !== 0) {
    console.error(`foto-prodotti: «${nome}» non è riuscito${r.error ? ` (${r.error.message})` : ""}.`);
    process.exit(r.status || 1);
  }
}

passo("1/3 esporta i modelli", process.execPath, ["scripts/foto-prodotti/esporta.mjs", ...(solo ? ["--solo", solo] : [])]);
passo("2/3 studio fotografico (Blender)", trovaBlender(), ["-b", "--factory-startup", "-P", "scripts/foto-prodotti/studio.py", "--", ...args]);
passo("3/3 converte per il sito", process.execPath, ["scripts/foto-prodotti/converti.mjs", ...(solo ? ["--solo", solo] : [])]);
