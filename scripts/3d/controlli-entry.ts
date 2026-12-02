/**
 * Controlli sulla geometria fatti in Node (scripts/controlli-3d.mjs): zone delle flange e quote
 * attese di ogni voce, calcolate dagli stessi dati che usa il visore.
 */
import * as THREE from "three";
import { CATALOGO, elenco, flangiaDi, idFile, prodottoDi, sezioneDi } from "@/3d/dati";
import { schemaFlangia } from "@/3d/geometria/flangia";
import { costruisciModello } from "@/3d/modello";
import { famigliaDi, fmt, Parametri } from "@/3d/parametri";
import { PREFISSO_FLANGIA } from "@/3d/tipi";

export { idFile };

export function voci() {
  return elenco(CATALOGO);
}

/** Quote che DEVONO comparire per una voce, ricavate dai parametri (non dal modello). */
export function quoteAttese(id: string): { iso: string[]; fronte: string[]; lato: string[]; pdf: string[] } {
  const v = elenco(CATALOGO).find((x) => x.id === id)!;
  const sez = sezioneDi(CATALOGO, v.config.wr)!;
  const sezione = [fmt(sez.a), fmt(sez.b)];
  const eFlangia = v.config.prodottoId.startsWith(PREFISSO_FLANGIA);
  const fl = flangiaDi(CATALOGO, eFlangia ? v.id : v.config.flangiaA);
  const flangia: string[] = [];
  const spessore: string[] = [];
  if (fl) {
    const s = schemaFlangia(fl, sez);
    spessore.push(fmt(fl.spessore));
    if (s.forma !== "tonda") {
      if (s.interasseX) flangia.push(fmt(s.interasseX));
      if (s.interasseY) flangia.push(fmt(s.interasseY));
    } else flangia.push(`${s.fori.length}× Ø${fmt(s.fori[0].d)} su Ø${fmt(s.cerchioFori)}`);
  }
  const corpo: string[] = [];
  let angoloTwist: string[] = [];
  if (!eFlangia) {
    const p = prodottoDi(CATALOGO, v.config.prodottoId)!;
    const P = new Parametri(p.parametri, v.config.parametri);
    const f = famigliaDi(p.famiglia).famiglia;
    if (f === "curva") corpo.push(`R${fmt(P.num("raggio", 0))}`, `${fmt(P.num("angolo", 0))}°`);
    else if (f === "spessore") spessore.splice(0, 1, fmt(P.num("spessore", 0)));
    else corpo.push(fmt(P.num("lunghezza", 0)));
    if (f === "twist") angoloTwist = [`${fmt(P.num("rotazione", 0))}° destrorso`];
    if (f === "disassato") corpo.push(fmt(P.num("disassamento", 0)));
  }
  const lato = [...spessore, ...(corpo.some((c) => c.startsWith("R")) && !eFlangia && prodottoDi(CATALOGO, v.id)?.parametri.piano === "H" ? [] : corpo)];
  return {
    iso: [...sezione, ...spessore, ...(fl && schemaFlangia(fl, sez).forma === "tonda" ? flangia : flangia), ...corpo, ...angoloTwist],
    fronte: [...sezione, ...flangia, ...angoloTwist],
    lato,
    pdf: [...sezione, ...spessore, ...corpo, "Misure in mm"],
  };
}

/**
 * Regola flange, controllata sui triangoli: la faccia frontale (z = 0, normale +Z) è tutta nel
 * gruppo «faccia»; il foro della guida è tutto «interno»; nessun triangolo «esterno» sta sulla
 * faccia frontale o dentro il foro.
 */
export function controllaZoneFlange(): string[] {
  const errori: string[] = [];
  for (const fl of CATALOGO.flange) {
    const sez = fl.perWR.map((w) => sezioneDi(CATALOGO, w)).find(Boolean);
    if (!sez) continue;
    const m = costruisciModello({ prodottoId: PREFISSO_FLANGIA + fl.id, wr: sez.wr, parametri: {}, finitureInterne: [], finitureEsterne: [] }, CATALOGO);
    const g = m.parti[0].geometria;
    const pos = g.getAttribute("position");
    const nor = g.getAttribute("normal");
    const a = new THREE.Vector3();
    const n = new THREE.Vector3();
    let facciaFuoriPosto = 0;
    let internoFuoriPosto = 0;
    let esternoSbagliato = 0;
    for (const gruppo of g.groups) {
      for (let t = gruppo.start; t < gruppo.start + gruppo.count; t += 3) {
        const pts = [0, 1, 2].map((k) => a.fromBufferAttribute(pos, t + k).clone());
        n.fromBufferAttribute(nor, t);
        const suFaccia = pts.every((p) => Math.abs(p.z) < 1e-6) && n.z > 0.99;
        const nelForo = pts.every((p) => Math.abs(p.x) <= sez.a / 2 + 1e-4 && Math.abs(p.y) <= sez.b / 2 + 1e-4);
        if (suFaccia && gruppo.materialIndex !== 2) facciaFuoriPosto++;
        if (nelForo && !suFaccia && gruppo.materialIndex !== 0) internoFuoriPosto++;
        if (gruppo.materialIndex === 1 && (suFaccia || nelForo)) esternoSbagliato++;
      }
    }
    if (facciaFuoriPosto || internoFuoriPosto || esternoSbagliato) errori.push(`${fl.id}: faccia ${facciaFuoriPosto}, interno ${internoFuoriPosto}, esterno sulla faccia/nel foro ${esternoSbagliato}`);
    // fori sull'interasse giusto: i centri dei fori stanno alle distanze dichiarate
    const s = schemaFlangia(fl, sez);
    if (s.forma === "tonda") {
      for (const f of s.fori) if (Math.abs(Math.hypot(f.x, f.y) * 2 - s.cerchioFori) > 1e-6) errori.push(`${fl.id}: foro fuori dal cerchio Ø${s.cerchioFori}`);
    } else {
      const ys = s.fori.map((f) => Math.abs(f.y));
      const xs = s.fori.map((f) => Math.abs(f.x));
      if (s.interasseY && Math.abs(Math.max(...ys) * 2 - s.interasseY) > 1e-6) errori.push(`${fl.id}: interasse verticale ${Math.max(...ys) * 2} ≠ ${s.interasseY}`);
      if (s.interasseX && Math.abs(Math.max(...xs) * 2 - s.interasseX) > 1e-6) errori.push(`${fl.id}: interasse orizzontale ${Math.max(...xs) * 2} ≠ ${s.interasseX}`);
    }
    const attesi = fl.fori.reduce((tot, gr) => tot + gr.n, 0);
    if (s.fori.length !== attesi) errori.push(`${fl.id}: ${s.fori.length} fori invece di ${attesi}`);
  }
  return errori;
}
