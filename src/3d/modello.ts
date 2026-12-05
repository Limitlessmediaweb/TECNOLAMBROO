/**
 * Dal dato al modello: `costruisciModello(config, catalogo)` genera in codice il pezzo configurato
 * (un generatore per famiglia) o una flangia da sola, con le sue quote. Tutte le misure arrivano da
 * Prodotto.parametri, Configurazione.parametri, sezione WR e Flangia: qui non ci sono misure scritte a mano.
 * Stessa geometria per visore 3D, miniature e disegni PDF. Nessuna dipendenza dal browser.
 */
import * as THREE from "three";
import type { Configurazione, Flangia } from "@/data/types";
import { flangiaDi, prodottoDi, sezioneDi, unaSolaFlangia } from "./dati";
import { aggiungiFlangia, matriceFlangia, schemaFlangia, type SchemaFlangia } from "./geometria/flangia";
import { cerchio, Pezzo } from "./geometria/maglia";
import { contornoDi, nastro, Percorso, profiloRaccordato, profiloRettangolo, type Profilo, type Rif } from "./geometria/percorso";
import { finituraNulla } from "./materiali";
import { famigliaDi, fmt, Parametri, pianoDi } from "./parametri";
import { PREFISSO_FLANGIA, type Catalogo, type Modello, type Parte, type Quota, type SezioneWR, type Vista } from "./tipi";

const V3 = THREE.Vector3;
const v3 = (x: number, y: number, z: number) => new V3(x, y, z);
const rad = THREE.MathUtils.degToRad;
type Orto = Exclude<Vista, "iso">;

const X = v3(1, 0, 0);
const Y = v3(0, 1, 0);
const Z = v3(0, 0, 1);

/** Anelli per ondulazione e tetto di anelli di una flessibile (solo resa: la misura resta quella dei parametri). */
const ANELLI_PER_ONDA = 4;
const MAX_ANELLI = 440;

type Contesto = {
  sez: SezioneWR;
  P: Parametri;
  flA?: SchemaFlangia;
  flB?: SchemaFlangia;
  parete: number;
  /** distanza tra una quota e la successiva */
  m: number;
  parti: Parte[];
  quote: Quota[];
  avvisi: string[];
  /** l'esterno del corpo è rivestito (guaina): gruppo «gomma» */
  rivestito: boolean;
  verso: 1 | -1;
  /** asse campionato del percorso (lo riempie montaFlange) */
  asse?: THREE.Vector3[];
};

/* ------------------------------------------------------------------ quote */

const lineare = (da: THREE.Vector3, a: THREE.Vector3, verso: THREE.Vector3, distanza: number, testo: string, viste: Orto[], in3d = true): Quota => ({
  tipo: "lineare",
  da,
  a,
  verso: verso.clone().normalize(),
  distanza,
  testo,
  viste,
  in3d,
});

/** Quote della sezione a × b e della flangia sull'estremo A (faccia nel piano z = 0). */
function quoteFrontali(c: Contesto, sez: SezioneWR, fl: SchemaFlangia | undefined, datiFlangia?: Flangia) {
  const { m } = c;
  const W = fl?.larghezza ?? sez.a + 2 * c.parete;
  const H = fl?.altezza ?? sez.b + 2 * c.parete;
  c.quote.push(lineare(v3(-sez.a / 2, -sez.b / 2, 0), v3(sez.a / 2, -sez.b / 2, 0), Y.clone().negate(), H / 2 - sez.b / 2 + m, fmt(sez.a), ["fronte"]));
  c.quote.push(lineare(v3(-sez.a / 2, -sez.b / 2, 0), v3(-sez.a / 2, sez.b / 2, 0), X.clone().negate(), W / 2 - sez.a / 2 + m, fmt(sez.b), ["fronte"]));
  if (!fl) return;
  const t = fl.spessore;
  // spessore: sotto la flangia, più vicino al pezzo della quota di lunghezza (quote in catena)
  c.quote.push(lineare(v3(0, -H / 2, 0), v3(0, -H / 2, -t), Y.clone().negate(), m, fmt(t), ["lato"]));
  if (fl.forma === "tonda") {
    c.quote.push(lineare(v3(-W / 2, 0, 0), v3(W / 2, 0, 0), Y, H / 2 + 2 * m, `Ø${fmt(W)}`, ["fronte"], false));
    if (fl.cerchioFori) {
      const f = fl.fori[0];
      c.quote.push({ tipo: "nota", punto: v3(f.x, f.y, 0), verso: v3(1, 1, 0).normalize(), distanza: W / 2 - Math.hypot(f.x, f.y) + 2 * m, testo: `${fl.fori.length}× Ø${fmt(f.d)} su Ø${fmt(fl.cerchioFori)}`, viste: ["fronte"] });
    }
    return;
  }
  c.quote.push(lineare(v3(-W / 2, H / 2, 0), v3(W / 2, H / 2, 0), Y, 2 * m, fmt(W), ["fronte"], false));
  if (fl.forma === "rettangolare") c.quote.push(lineare(v3(W / 2, -H / 2, 0), v3(W / 2, H / 2, 0), X, 2 * m, fmt(H), ["fronte"], false));
  if (fl.interasseX) c.quote.push(lineare(v3(-fl.interasseX / 2, fl.interasseY / 2, 0), v3(fl.interasseX / 2, fl.interasseY / 2, 0), Y, H / 2 - fl.interasseY / 2 + m, fmt(fl.interasseX), ["fronte"]));
  if (fl.interasseY) c.quote.push(lineare(v3(fl.interasseX / 2, -fl.interasseY / 2, 0), v3(fl.interasseX / 2, fl.interasseY / 2, 0), X, W / 2 - fl.interasseX / 2 + m, fmt(fl.interasseY), ["fronte"]));
  const f = fl.fori.reduce((best, q) => (q.x + q.y > best.x + best.y ? q : best), fl.fori[0]);
  if (f) {
    const diametri = [...new Set(fl.fori.map((q) => q.d))];
    const testo = diametri.length === 1 ? `${fl.fori.length}× Ø${fmt(f.d)}` : (datiFlangia?.fori ?? []).filter((g) => g.n > 0).map((g) => `${g.n}× Ø${fmt(g.diametro)}`).join(" + ");
    c.quote.push({ tipo: "nota", punto: v3(f.x, f.y, 0), verso: v3(1, 1, 0).normalize(), distanza: Math.hypot(W / 2 - f.x, H / 2 - f.y) + 2 * m, testo, viste: ["fronte"], in3d: false });
  }
}

/* ----------------------------------------------------------- componenti */

/** Monta le flange ai due estremi del percorso (se scelte). */
function montaFlange(c: Contesto, percorso: Percorso, sezB: SezioneWR = c.sez) {
  // asse della guida, da un estremo all'altro (48 tratti: liscio anche sulle curve)
  c.asse = Array.from({ length: 49 }, (_, i) => percorso.a((percorso.lunghezza * i) / 48).p);
  if (c.flA) {
    const r = percorso.a(0);
    const pz = new Pezzo();
    aggiungiFlangia(pz, c.flA, c.sez);
    c.parti.push(pz.chiudi("Flangia A", "flangia", matriceFlangia(r.p, r.v, r.t.clone().negate())));
  }
  if (c.flB) {
    const r = percorso.a(percorso.lunghezza);
    const pz = new Pezzo();
    aggiungiFlangia(pz, c.flB, sezB);
    c.parti.push(pz.chiudi("Flangia B", "flangia", matriceFlangia(r.p, r.v, r.t)));
  }
}

/** Tappo ad anello (o pieno) su un estremo del corpo. */
function tappo(pz: Pezzo, zona: "faccia" | "esterno" | "interno", r: Rif, esterno: Profilo, interno: Profilo | null, normale: THREE.Vector3) {
  const porta = (x: number, y: number) => r.p.clone().addScaledVector(r.u, x).addScaledVector(r.v, y);
  pz.piano(zona, contornoDi(esterno), interno ? [contornoDi(interno)] : [], porta, normale);
}

/**
 * Corpo a sezione rettangolare lungo il percorso, tra le due flange. `sezione(k)` dà a × b interni
 * alla frazione k del corpo (transizioni); `chiusoB`: fondo chiuso sul lato B (terminazione).
 */
function corpoRigido(c: Contesto, percorso: Percorso, opz: { sezione?: (k: number) => { a: number; b: number }; chiusoB?: boolean } = {}): Pezzo {
  const s0 = c.flA?.spessore ?? 0;
  const s1 = percorso.lunghezza - (c.flB?.spessore ?? 0);
  const sezione = opz.sezione ?? (() => c.sez);
  const k = (s: number) => (s1 > s0 ? (s - s0) / (s1 - s0) : 0);
  const fuori = (s: number) => {
    const q = sezione(k(s));
    return profiloRettangolo(q.a + 2 * c.parete, q.b + 2 * c.parete);
  };
  const dentro = (s: number) => {
    const q = sezione(k(s));
    return profiloRettangolo(q.a, q.b);
  };
  const pz = new Pezzo();
  const distanze = percorso.passi(s0, s1);
  nastro(pz, c.rivestito ? "gomma" : "esterno", percorso, distanze, fuori);
  const fineDentro = opz.chiusoB ? s1 - c.parete : s1;
  nastro(pz, "interno", percorso, percorso.passi(s0, fineDentro), dentro, true);
  if (!c.flA) {
    const r = percorso.a(s0);
    tappo(pz, "faccia", r, fuori(s0), dentro(s0), r.t.clone().negate());
  }
  const rB = percorso.a(s1);
  if (opz.chiusoB) {
    tappo(pz, "esterno", rB, fuori(s1), null, rB.t);
    const rD = percorso.a(fineDentro);
    tappo(pz, "interno", rD, dentro(fineDentro), null, rD.t.clone().negate());
  } else if (!c.flB) {
    tappo(pz, "faccia", rB, fuori(s1), dentro(s1), rB.t);
  }
  return pz;
}

/** Ingombro trasversale massimo lungo Y e lungo X (flange comprese), per staccare le quote dal pezzo. */
function ingombro(c: Contesto) {
  const corpoH = c.sez.b + 2 * c.parete;
  const corpoW = c.sez.a + 2 * c.parete;
  return { H: Math.max(corpoH, c.flA?.altezza ?? 0, c.flB?.altezza ?? 0), W: Math.max(corpoW, c.flA?.larghezza ?? 0, c.flB?.larghezza ?? 0) };
}

/* -------------------------------------------------------------- famiglie */

function diritta(c: Contesto) {
  const L = c.P.num("lunghezza", c.sez.a * 5, 1);
  const percorso = new Percorso().diritto(L);
  c.parti.push(corpoRigido(c, percorso).chiudi("Corpo", "corpo"));
  montaFlange(c, percorso);
  quotaLunghezza(c, L);
}

function quotaLunghezza(c: Contesto, L: number, viste: Orto[] = ["lato"]) {
  const { H } = ingombro(c);
  c.quote.push(lineare(v3(0, -H / 2, 0), v3(0, -H / 2, -L), Y.clone().negate(), c.m * 2.4, fmt(L), viste));
}

function curva(c: Contesto, piano: "E" | "H") {
  const lato = piano === "E" ? c.sez.b : c.sez.a;
  const angolo = c.P.num("angolo", 90, 1);
  const R = c.P.num("raggio", lato * 2, lato / 2 + c.parete);
  const gA = c.P.num("gambaA", c.flA?.spessore ?? 0, 0);
  const gB = c.P.num("gambaB", c.flB?.spessore ?? 0, 0);
  // piano E: si piega sul lato stretto (verso +Y); piano H: sul lato largo (verso −X, in alto nella vista dall'alto)
  const verso = piano === "E" ? "v+" : "u-";
  const percorso = new Percorso().diritto(gA).arco(R, rad(angolo), verso).diritto(gB);
  c.parti.push(corpoRigido(c, percorso).chiudi("Corpo", "corpo"));
  montaFlange(c, percorso);

  const vista: Orto = piano === "E" ? "lato" : "alto";
  const inizio = percorso.a(gA);
  const fine = percorso.a(gA + R * rad(angolo));
  const n = (piano === "E" ? inizio.v : inizio.u.clone().negate()).clone();
  const centro = inizio.p.clone().addScaledVector(n, R);
  const mezzo = percorso.a(gA + (R * rad(angolo)) / 2);
  c.quote.push({ tipo: "raggio", centro, punto: mezzo.p, asse: (piano === "E" ? X : Y).clone(), testo: `R${fmt(R)}`, viste: [vista] });
  c.quote.push({ tipo: "angolo", centro, dirDa: inizio.p.clone().sub(centro).normalize(), dirA: fine.p.clone().sub(centro).normalize(), raggio: R * 0.4, testo: `${fmt(angolo)}°`, viste: [vista] });
  const { H, W } = ingombro(c);
  const stacco = (piano === "E" ? H : W) / 2 + c.m;
  if (gA > 0) c.quote.push(lineare(percorso.a(0).p, inizio.p, n.clone().negate(), stacco, fmt(gA), [vista]));
  if (gB > 0) {
    const ultimo = percorso.a(percorso.lunghezza);
    const nFine = centro.clone().sub(fine.p).normalize();
    c.quote.push(lineare(fine.p, ultimo.p, nFine.negate(), stacco, fmt(gB), [vista]));
  }
}

function twist(c: Contesto) {
  const L = c.P.num("lunghezza", c.sez.a * 5, 1);
  const rot = c.P.num("rotazione", 90, 0);
  const tA = c.flA?.spessore ?? 0;
  const tB = c.flB?.spessore ?? 0;
  const centrale = Math.max(L - tA - tB, 1e-3);
  const percorso = new Percorso().diritto(tA).diritto(centrale, rad(rot) * c.verso).diritto(tB);
  c.parti.push(corpoRigido(c, percorso).chiudi("Corpo", "corpo"));
  montaFlange(c, percorso);
  quotaLunghezza(c, L);
  const fine = percorso.a(percorso.lunghezza);
  c.quote.push({
    tipo: "angolo",
    centro: fine.p,
    dirDa: X.clone(),
    dirA: fine.u.clone(),
    raggio: Math.max(c.sez.a, c.flB?.larghezza ?? 0) / 2 + c.m,
    testo: `${fmt(rot)}° ${c.verso === 1 ? "destrorso" : "sinistrorso"}`,
    viste: ["fronte"],
  });
}

function flessibile(c: Contesto, aElica: boolean) {
  const L = c.P.num("lunghezza", c.sez.a * 12, 1);
  const passo = c.P.num("passo", c.sez.b / 3, 0.2);
  const onda = c.P.num("altezzaOnda", c.parete, 0);
  const torsione = c.P.opz("torsione") ?? 0;
  const tA = c.flA?.spessore ?? 0;
  const tB = c.flB?.spessore ?? 0;
  // manicotto liscio accanto a ogni flangia: lungo mezzo lato stretto
  const manicotto = Math.min(c.P.opz("manicotto") ?? c.sez.b / 2, Math.max(0, (L - tA - tB) / 4));
  const s0 = tA + manicotto;
  const s1 = L - tB - manicotto;
  const percorso = new Percorso().diritto(s0).diritto(Math.max(s1 - s0, 1e-3), rad(torsione) * c.verso).diritto(L - s1);

  const w = c.sez.a + 2 * c.parete;
  const h = c.sez.b + 2 * c.parete;
  const raccordo = c.parete + onda / 2;
  // resa: se le onde sono troppe per il tetto di anelli si disegna un'onda ogni n (la lunghezza non cambia)
  const onde = Math.max(1, Math.round((s1 - s0) / passo));
  const ogni = Math.max(1, Math.ceil((onde * ANELLI_PER_ONDA) / MAX_ANELLI));
  const passoReso = (s1 - s0) / Math.max(1, Math.round(onde / ogni));
  const altezza = (s: number, frazione: number) => {
    if (c.rivestito) return { d: onda + c.parete, nt: 0 };
    if (s <= s0 || s >= s1) return { d: onda, nt: 0 };
    const fase = ((s - s0) / passoReso + (aElica ? frazione : 0)) * Math.PI * 2;
    return { d: onda * (0.5 + 0.5 * Math.cos(fase)), nt: ((onda * Math.PI) / passoReso) * Math.sin(fase) };
  };
  const fuori = (s: number) => profiloRaccordato(w, h, raccordo, 3, (fr) => altezza(s, fr));
  const dentro = () => profiloRettangolo(c.sez.a, c.sez.b);

  const distanze = new Set(percorso.passi(tA, L - tB));
  if (!c.rivestito) {
    const n = Math.round((s1 - s0) / passoReso) * ANELLI_PER_ONDA;
    for (let i = 0; i <= n; i++) distanze.add(s0 + ((s1 - s0) * i) / n);
  }
  const pz = new Pezzo();
  nastro(pz, c.rivestito ? "gomma" : "esterno", percorso, [...distanze].sort((x, y) => x - y), fuori);
  nastro(pz, "interno", percorso, percorso.passi(tA, L - tB), dentro, true);
  for (const [s, segno] of [[tA, -1], [L - tB, 1]] as const) {
    const r = percorso.a(s);
    tappo(pz, c.flA && c.flB ? "esterno" : "faccia", r, fuori(s), dentro(), r.t.clone().multiplyScalar(segno));
  }
  c.parti.push(pz.chiudi("Corpo", "corpo"));
  montaFlange(c, percorso);
  quotaLunghezza(c, L);
}

function transizione(c: Contesto, cat: Catalogo) {
  const L = c.P.num("lunghezza", c.sez.a * 4, 1);
  const wr2 = c.P.testo("wr2");
  const sez2 = (wr2 && sezioneDi(cat, wr2)) || c.sez;
  if (!wr2 || sez2 === c.sez) c.avvisi.push("transizione senza misura del lato B (parametro «wr2»): disegnata a sezione costante");
  const percorso = new Percorso().diritto(L);
  const sezione = (k: number) => ({ a: c.sez.a + (sez2.a - c.sez.a) * k, b: c.sez.b + (sez2.b - c.sez.b) * k });
  c.parti.push(corpoRigido(c, percorso, { sezione }).chiudi("Corpo", "corpo"));
  montaFlange(c, percorso, sez2);
  quotaLunghezza(c, L);
  c.quote.push(lineare(v3(-sez2.a / 2, 0, -L), v3(sez2.a / 2, 0, -L), Z.clone().negate(), c.m, fmt(sez2.a), ["alto"], false));
  c.quote.push(lineare(v3(0, -sez2.b / 2, -L), v3(0, sez2.b / 2, -L), Z.clone().negate(), c.m, fmt(sez2.b), ["lato"], false));
}

function terminazione(c: Contesto) {
  const L = c.P.num("lunghezza", c.sez.a * 3, 1);
  c.flB = undefined;
  const percorso = new Percorso().diritto(L);
  c.parti.push(corpoRigido(c, percorso, { chiusoB: true }).chiudi("Corpo", "corpo"));
  montaFlange(c, percorso);
  quotaLunghezza(c, L);
}

function pressurizzatore(c: Contesto) {
  const L = c.P.num("lunghezza", c.sez.a * 3, 1);
  const d = c.P.num("diametroAttacco", c.sez.b / 2, 0.5);
  const alt = c.P.num("altezzaAttacco", c.sez.b, 0.5);
  const percorso = new Percorso().diritto(L);
  const pz = corpoRigido(c, percorso);
  // presa del gas: cilindro sulla parete larga, a metà lunghezza
  const y0 = c.sez.b / 2 + c.parete;
  const anello = cerchio(0, -L / 2, d / 2, 20);
  pz.parete(c.rivestito ? "gomma" : "esterno", anello, (x, z, k) => v3(x, y0 + (k ? alt : 0), z), (nx, nz) => v3(nx, 0, nz), 1, true);
  pz.piano("faccia", anello, [cerchio(0, -L / 2, d / 4, 12)], (x, z) => v3(x, y0 + alt, z), Y);
  pz.parete("interno", cerchio(0, -L / 2, d / 4, 12), (x, z, k) => v3(x, y0 + (k ? alt : alt * 0.4), z), (nx, nz) => v3(nx, 0, nz), -1, true);
  c.parti.push(pz.chiudi("Corpo", "corpo"));
  montaFlange(c, percorso);
  quotaLunghezza(c, L);
  c.quote.push(lineare(v3(0, y0, -L / 2), v3(0, y0 + alt, -L / 2), Z.clone().negate(), d / 2 + c.m, fmt(alt), ["lato"]));
  c.quote.push({ tipo: "nota", punto: v3(0, y0 + alt, -L / 2 - d / 2), verso: v3(0, 1, -1).normalize(), distanza: 2 * c.m, testo: `Ø${fmt(d)}`, viste: ["lato"], in3d: false });
}

function disassato(c: Contesto, piano: "E" | "H") {
  const L = c.P.num("lunghezza", c.sez.a * 6, 1);
  const off = c.P.num("disassamento", piano === "E" ? c.sez.b : c.sez.a, 0);
  const tA = c.flA?.spessore ?? 0;
  const tB = c.flB?.spessore ?? 0;
  const assiale = Math.max(L - tA - tB, 1);
  const fi = 2 * Math.atan2(off, assiale);
  const percorso = new Percorso().diritto(tA);
  if (fi > 1e-4) {
    const R = assiale / (2 * Math.sin(fi));
    percorso.arco(R, fi, piano === "E" ? "v+" : "u-").arco(R, fi, piano === "E" ? "v-" : "u+");
  } else percorso.diritto(assiale);
  percorso.diritto(tB);
  c.parti.push(corpoRigido(c, percorso).chiudi("Corpo", "corpo"));
  montaFlange(c, percorso);
  quotaLunghezza(c, L);
  const fine = percorso.a(percorso.lunghezza).p;
  const vista: Orto = piano === "E" ? "lato" : "alto";
  c.quote.push(lineare(v3(0, 0, fine.z), fine.clone(), Z.clone().negate(), (c.flB ? Math.max(c.flB.altezza, c.flB.larghezza) / 2 : 0) + c.m, fmt(off), [vista]));
}

/** Spessore (shim): piastra con contorno e fori della flangia A, due facce di accoppiamento. */
function spessore(c: Contesto) {
  const t = c.P.num("spessore", c.sez.b, 0.1);
  const schema: SchemaFlangia = c.flA ?? { forma: "quadrata", larghezza: c.sez.a * 2, altezza: c.sez.a * 2, spessore: t, fori: [], interasseX: 0, interasseY: 0, cerchioFori: 0, derivati: ["contorno (nessuna flangia scelta)"] };
  if (!c.flA) c.avvisi.push("spessore senza flangia A: contorno derivato dalla sezione");
  const pz = new Pezzo();
  aggiungiFlangia(pz, schema, c.sez, { spessore: t, dueFacce: true });
  c.parti.push(pz.chiudi("Spessore", "corpo"));
  c.flA = { ...schema, spessore: t };
  c.flB = undefined;
}

/* -------------------------------------------------------------- ingresso */

export function costruisciModello(config: Configurazione, cat: Catalogo): Modello {
  const sez = sezioneDi(cat, config.wr);
  if (!sez) throw new Error(`Misura sconosciuta: ${config.wr}`);
  const m = Math.max(sez.b * 0.8, 6);

  if (config.prodottoId.startsWith(PREFISSO_FLANGIA)) {
    const fl = flangiaDi(cat, config.prodottoId.slice(PREFISSO_FLANGIA.length));
    if (!fl) throw new Error(`Flangia sconosciuta: ${config.prodottoId}`);
    const schema = schemaFlangia(fl, sez);
    const P = new Parametri();
    const c: Contesto = { sez, P, flA: schema, parete: sez.parete, m, parti: [], quote: [], avvisi: schema.derivati.map((d) => `flangia ${fl.nome}: ${d}`), rivestito: false, verso: 1 };
    const pz = new Pezzo();
    aggiungiFlangia(pz, schema, sez);
    c.parti.push(pz.chiudi(fl.nome, "flangia"));
    quoteFrontali(c, sez, schema, fl);
    return chiudi(config.prodottoId, fl.nome, "flangia", sez.wr, c);
  }

  const prodotto = prodottoDi(cat, config.prodottoId);
  if (!prodotto) throw new Error(`Prodotto sconosciuto: ${config.prodottoId}`);
  const P = new Parametri(prodotto.parametri, config.parametri);
  const avvisi: string[] = [];
  const schema = (id: string | undefined, lato: string, s: SezioneWR) => {
    if (!id) return undefined;
    const fl = flangiaDi(cat, id);
    if (!fl) {
      avvisi.push(`flangia ${lato} «${id}» non trovata: lato senza flangia`);
      return undefined;
    }
    const out = schemaFlangia(fl, s);
    avvisi.push(...out.derivati.map((d) => `flangia ${fl.nome}: ${d}`));
    return out;
  };
  const f = famigliaDi(prodotto.famiglia);
  if (!f.riconosciuta) avvisi.push(`famiglia «${prodotto.famiglia}» non riconosciuta: disegnata come guida diritta`);
  const sezB = (f.famiglia === "transizione" && sezioneDi(cat, P.testo("wr2") ?? "")) || sez;
  const rivestimenti = config.finitureEsterne.map((id) => cat.finiture.find((x) => x.id === id)).filter((x) => x && x.tipo === "rivestimento" && x.zona === "esterno" && !finituraNulla(x));
  const versoDato = config.verso ?? P.testo("verso");
  const c: Contesto = {
    sez,
    P,
    flA: schema(config.flangiaA, "A", sez),
    flB: unaSolaFlangia(prodotto) ? undefined : schema(config.flangiaB, "B", sezB),
    parete: P.opz("parete") ?? sez.parete,
    m,
    parti: [],
    quote: [],
    avvisi,
    rivestito: rivestimenti.length > 0,
    verso: versoDato && /sinistr|^lh$|ccw|antiorar/i.test(versoDato) ? -1 : 1,
  };
  if (sez.pareteDerivata && !P.ha("parete")) avvisi.push(`spessore di parete di ${sez.wr} non fornito: usato il nominale EIA ${fmt(sez.parete)} mm`);
  // piano di curve e disassati: parametro «piano», altrimenti dall'id ("curva-h"), dalla famiglia o dal nome
  const pianoDato = P.testo("piano");
  const piano: "E" | "H" = pianoDato ? (pianoDato.toUpperCase() === "H" ? "H" : "E") : (pianoDi(prodotto.id) ?? f.piano ?? pianoDi(prodotto.nome) ?? "E");

  switch (f.famiglia) {
    case "curva":
      curva(c, piano);
      break;
    case "twist":
      twist(c);
      break;
    case "flessibile":
      flessibile(c, false);
      break;
    case "twistabile":
      flessibile(c, true);
      break;
    case "transizione":
      transizione(c, cat);
      break;
    case "terminazione":
      terminazione(c);
      break;
    case "pressurizzatore":
      pressurizzatore(c);
      break;
    case "disassato":
      disassato(c, piano);
      break;
    case "spessore":
      spessore(c);
      break;
    default:
      diritta(c);
  }
  quoteFrontali(c, sez, c.flA, flangiaDi(cat, config.flangiaA));
  return chiudi(prodotto.id, prodotto.nome, f.famiglia, sez.wr, c);
}

function chiudi(id: string, nome: string, famiglia: string, wr: string, c: Contesto): Modello {
  const triangoli = c.parti.reduce((s, p) => s + p.geometria.getAttribute("position").count / 3, 0);
  return { id, nome, famiglia, wr, parti: c.parti, quote: c.quote, avvisi: [...c.avvisi, ...c.P.avvisi], triangoli, asse: c.asse };
}

/** Libera le geometrie di un modello che esce di scena. */
export function liberaModello(m: Modello) {
  for (const p of m.parti) p.geometria.dispose();
  m.parti.length = 0;
}
