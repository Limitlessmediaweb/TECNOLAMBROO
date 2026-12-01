/**
 * Flangia generata dalle misure del tipo `Flangia` (contratto comune): forma, spessore, fori
 * sull'interasse, apertura della guida. Coordinate locali: faccia di accoppiamento nel piano z = 0
 * rivolta a +Z, corpo fino a z = −spessore; X = lato largo della guida, Y = lato stretto.
 *
 * ZONE (regola flange): faccia frontale = "faccia" (metallo lavorato, mai colore) · foro della guida =
 * "interno" (mai vernice) · bordo e retro = "esterno" (l'unica parte verniciabile) · fori delle viti =
 * "faccia" (lavorati dopo la finitura).
 *
 * COME SI LEGGONO I DATI. Due casi:
 *  A) dati completi (parte A, src/data/flange.ts → FlangiaDati): oltre ai campi del contratto ci sono
 *     `forma`, `latoB` e i semi-interassi `quote` E/F/G/H (lettere di SPINNER TD-00077). Si usano quelli:
 *       quadrata      lato; fori a (±F, ±E)
 *       rettangolare  lato = lato corto, latoB = lato lungo; fori a (±H, ±F) sui lati corti (uno solo,
 *                     a (±H, 0), se F manca) e a (±G, ±E) sui lati lunghi, più (0, ±E) se i fori sono 10
 *       tonda         diametroEsterno; "tonda-piatti": due piatti a distanza latoB
 *  B) solo i campi del contratto (dati di prova): un solo `lato` e un solo `interasse` per gruppo non
 *     bastano per le rettangolari, quindi alcune quote sono derivate ed elencate in `derivati`:
 *       tonda         solo diametroEsterno; fori equidistanti sul cerchio di diametro `interasse`
 *       quadrata      lato
 *       rettangolare  (standard o id CPR, PDR, UDR, CMR…) lato = lato corto, lato lungo = lato + (a − b)
 *       fori          gruppo 0 = fori sulle due file orizzontali (interasse = distanza tra le file),
 *                     gruppo 1 = fori sulle due colonne verticali (interasse = distanza tra le colonne);
 *                     un gruppo solo da 4 fori = angoli di un quadrato di lato `interasse`.
 */
import * as THREE from "three";
import type { Flangia } from "@/data/types";
import type { SezioneWR } from "../tipi";
import { cerchio, rettangolo, Pezzo, type P2 } from "./maglia";

export type FormaFlangia = "tonda" | "quadrata" | "rettangolare";
export type Foro = { x: number; y: number; d: number };

export interface SchemaFlangia {
  forma: FormaFlangia;
  /** ingombro lungo X (lato largo della guida) e lungo Y */
  larghezza: number;
  altezza: number;
  spessore: number;
  fori: Foro[];
  /** distanza tra le due file orizzontali / tra le due colonne verticali (0 se non c'è) */
  interasseY: number;
  interasseX: number;
  /** tonda: diametro del cerchio dei fori */
  cerchioFori: number;
  /** tonda con due piatti: distanza tra i piatti */
  piatti?: number;
  /** quote NON presenti nei dati e ricavate qui */
  derivati: string[];
}

/** Campi in più dei dati completi (parte A, FlangiaDati). */
type Completa = Flangia & { forma?: string; latoB?: number | null; quote?: { E?: number | null; F?: number | null; G?: number | null; H?: number | null } };

const RETTANGOLARI = /CPR|PDR|UDR|UER|RDR|CMR|rett/i;
const LATI_FORO = 20;
const LATI_TONDA = 64;

/** Caso A: dati completi con forma, latoB e semi-interassi E/F/G/H. */
function schemaCompleto(fl: Completa, sez: SezioneWR): SchemaFlangia {
  const derivati: string[] = [];
  const q = fl.quote ?? {};
  const n = fl.fori.reduce((tot, g) => tot + g.n, 0);
  const d = fl.fori.find((g) => g.diametro > 0)?.diametro ?? 0;
  const interasse = fl.fori.find((g) => g.interasse > 0)?.interasse ?? 0;
  const base = { spessore: fl.spessore, derivati };
  const forma = fl.forma ?? (fl.diametroEsterno && !fl.lato ? "tonda" : "quadrata");
  if (!n || !d) derivati.push("fori: numero o diametro non indicati, flangia disegnata senza fori");

  if (forma.startsWith("tonda")) {
    const D = fl.diametroEsterno ?? fl.lato ?? Math.max(sez.a, sez.b) * 2;
    const fori: Foro[] = [];
    // cerchio dei fori: `interasse` è il suo diametro; se supera la flangia era un doppio semi-interasse
    let cerchioFori = interasse || (q.E ?? 0);
    if (cerchioFori >= D) cerchioFori /= 2;
    if (n && d && cerchioFori) {
      for (let i = 0; i < n; i++) {
        const ang = ((i + 0.5) / n) * Math.PI * 2;
        fori.push({ x: (Math.cos(ang) * cerchioFori) / 2, y: (Math.sin(ang) * cerchioFori) / 2, d });
      }
    }
    const piatti = forma === "tonda-piatti" && fl.latoB && fl.latoB < D ? fl.latoB : undefined;
    if (forma === "tonda-piatti" && !piatti) derivati.push("tonda con piatti: misura sui piatti non indicata, disegnata tonda");
    return { ...base, forma: "tonda", larghezza: D, altezza: piatti ?? D, fori, interasseX: 0, interasseY: 0, cerchioFori: fori.length ? cerchioFori : 0, piatti };
  }

  const E = q.E ?? (interasse ? interasse / 2 : 0);
  const fori: Foro[] = [];
  if (forma === "rettangolare") {
    const corto = fl.lato ?? sez.b * 3;
    const lungo = fl.latoB ?? corto + (sez.a - sez.b);
    if (!fl.latoB) derivati.push("lato lungo = lato + (a − b)");
    const H = q.H ?? 0;
    const G = q.G ?? 0;
    if (n && d && E && H) {
      for (const sgn of [1, -1]) {
        if (q.F) fori.push({ x: sgn * H, y: q.F, d }, { x: sgn * H, y: -q.F, d });
        else fori.push({ x: sgn * H, y: 0, d });
        if (G) fori.push({ x: G, y: sgn * E, d }, { x: -G, y: sgn * E, d });
        if (n >= 10 || !G) fori.push({ x: 0, y: sgn * E, d });
      }
    }
    return { ...base, forma: "rettangolare", larghezza: lungo, altezza: corto, fori, interasseX: fori.length ? 2 * H : 0, interasseY: fori.length ? 2 * E : 0, cerchioFori: 0 };
  }
  const lato = fl.lato ?? Math.max(sez.a, sez.b) * 2;
  const F = q.F ?? E;
  if (n && d && E) for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) fori.push({ x: sx * F, y: sy * E, d });
  return { ...base, forma: "quadrata", larghezza: lato, altezza: lato, fori, interasseX: fori.length ? 2 * F : 0, interasseY: fori.length ? 2 * E : 0, cerchioFori: 0 };
}

export function schemaFlangia(fl: Flangia, sez: SezioneWR): SchemaFlangia {
  const completa = fl as Completa;
  if (completa.forma || completa.quote) return schemaCompleto(completa, sez);
  const derivati: string[] = [];
  const gruppi = fl.fori.filter((g) => g.diametro > 0);
  const base = { spessore: fl.spessore, derivati };

  if (fl.diametroEsterno && !fl.lato) {
    const fori: Foro[] = [];
    for (const g of gruppi) {
      for (let i = 0; i < g.n; i++) {
        const a = ((i + 0.5) / g.n) * Math.PI * 2;
        fori.push({ x: (Math.cos(a) * g.interasse) / 2, y: (Math.sin(a) * g.interasse) / 2, d: g.diametro });
      }
    }
    return { ...base, forma: "tonda", larghezza: fl.diametroEsterno, altezza: fl.diametroEsterno, fori, interasseX: 0, interasseY: 0, cerchioFori: gruppi[0]?.interasse ?? 0 };
  }

  const lato = fl.lato ?? fl.diametroEsterno ?? Math.max(sez.a, sez.b) * 2;
  if (!fl.lato) derivati.push("lato della flangia (mancano lato e diametro esterno)");
  const rett = RETTANGOLARI.test(fl.standard) || RETTANGOLARI.test(fl.id);
  // rettangolare: `lato` è il lato corto (come nei dati completi), il lungo si ricava
  const larghezza = rett ? lato + (sez.a - sez.b) : lato;
  if (rett) derivati.push("lato lungo = lato + (a − b)");

  const file = gruppi[0];
  const colonne = gruppi[1] ?? fl.fori[1];
  const interasseY = file?.interasse ?? 0;
  const interasseX = colonne?.interasse ?? interasseY;
  const fori: Foro[] = [];
  if (file) {
    const perFila = Math.max(1, Math.round(file.n / 2));
    const conAngoli = !colonne || colonne.n === 0;
    for (let i = 0; i < perFila; i++) {
      // con gli angoli: da −X/2 a +X/2 compresi; senza: fori intermedi equidistanti tra le due colonne
      const k = conAngoli ? (perFila === 1 ? 0.5 : i / (perFila - 1)) : (i + 1) / (perFila + 1);
      const x = (k - 0.5) * interasseX;
      fori.push({ x, y: interasseY / 2, d: file.diametro }, { x, y: -interasseY / 2, d: file.diametro });
    }
    if (!conAngoli) derivati.push("posizione dei fori lungo le file (equidistanti tra le colonne)");
  }
  if (colonne && colonne.n > 0) {
    const perColonna = Math.max(1, Math.round(colonne.n / 2));
    for (let i = 0; i < perColonna; i++) {
      const y = ((i + 1) / (perColonna + 1) - 0.5) * interasseY;
      fori.push({ x: interasseX / 2, y, d: colonne.diametro }, { x: -interasseX / 2, y, d: colonne.diametro });
    }
    derivati.push("posizione dei fori lungo le colonne (equidistanti tra le file)");
  }
  return { ...base, forma: rett ? "rettangolare" : "quadrata", larghezza, altezza: lato, fori, interasseX, interasseY, cerchioFori: 0 };
}

export function contornoFlangia(s: SchemaFlangia): P2[] {
  if (s.forma !== "tonda") return rettangolo(s.larghezza, s.altezza);
  const giro = cerchio(0, 0, s.larghezza / 2, LATI_TONDA);
  if (!s.piatti) return giro;
  // due piatti paralleli al lato largo della guida: il cerchio viene tagliato a ±piatti/2
  const h = s.piatti / 2;
  const tagliato = giro.map(([x, y]): P2 => [x, Math.max(-h, Math.min(h, y))]);
  return tagliato.filter(([x, y], i) => {
    const [px, py] = tagliato[(i - 1 + tagliato.length) % tagliato.length];
    const [nx, ny] = tagliato[(i + 1) % tagliato.length];
    // via i punti allineati sul piatto (restano gli estremi)
    return !(Math.abs(y) === h && py === y && ny === y && Math.abs(px - x) > 0 && Math.abs(nx - x) > 0);
  });
}

/**
 * Aggiunge al pezzo la piastra della flangia. `apertura`: foro della guida (a × b).
 * `dueFacce`: anche il retro è una faccia di accoppiamento (spessori).
 */
export function aggiungiFlangia(pezzo: Pezzo, s: SchemaFlangia, apertura: { a: number; b: number }, opzioni: { spessore?: number; dueFacce?: boolean } = {}) {
  const t = opzioni.spessore ?? s.spessore;
  const contorno = contornoFlangia(s);
  const foroGuida = rettangolo(apertura.a, apertura.b);
  const viti = s.fori.map((f) => cerchio(f.x, f.y, f.d / 2, LATI_FORO));
  const z = (k: 0 | 1) => (k === 0 ? 0 : -t);
  const porta = (x: number, y: number, k: 0 | 1) => new THREE.Vector3(x, y, z(k));
  const nel = (nx: number, ny: number) => new THREE.Vector3(nx, ny, 0);

  pezzo.piano("faccia", contorno, [foroGuida, ...viti], (x, y) => new THREE.Vector3(x, y, 0), new THREE.Vector3(0, 0, 1));
  pezzo.piano(opzioni.dueFacce ? "faccia" : "esterno", contorno, [foroGuida, ...viti], (x, y) => new THREE.Vector3(x, y, -t), new THREE.Vector3(0, 0, -1));
  pezzo.parete("esterno", contorno, porta, nel, 1, s.forma === "tonda");
  pezzo.parete("interno", foroGuida, porta, nel, -1, false);
  for (const v of viti) pezzo.parete("faccia", v, porta, nel, -1, true);
}

/** Matrice che porta la flangia dalle coordinate locali a un estremo del percorso. `fuori` = normale della faccia. */
export function matriceFlangia(p: THREE.Vector3, v: THREE.Vector3, fuori: THREE.Vector3): THREE.Matrix4 {
  // base destrorsa (x, v, fuori): all'estremo B viene x = −u (i fori sono simmetrici, la forma non cambia)
  const x = new THREE.Vector3().crossVectors(v, fuori).normalize();
  return new THREE.Matrix4().makeBasis(x, v.clone().normalize(), fuori.clone().normalize()).setPosition(p);
}
