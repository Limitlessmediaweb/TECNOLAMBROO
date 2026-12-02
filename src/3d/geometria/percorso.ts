/**
 * Asse della guida come sequenza di tratti (diritto, arco, tratto ritorto) e «nastro»: la sezione
 * trascinata lungo l'asse. Il riferimento parte dalla faccia della flangia A (origine) e va verso −Z;
 * u = lato largo (a), v = lato stretto (b).
 */
import * as THREE from "three";
import type { Pezzo } from "./maglia";
import type { Zona } from "../tipi";

const V3 = THREE.Vector3;

export interface Rif {
  p: THREE.Vector3;
  /** direzione dell'asse */
  t: THREE.Vector3;
  u: THREE.Vector3;
  v: THREE.Vector3;
}

type Tratto = { s0: number; lunghezza: number; passi: number; valuta: (sl: number) => Rif };

const copia = (r: Rif): Rif => ({ p: r.p.clone(), t: r.t.clone(), u: r.u.clone(), v: r.v.clone() });
/** Passo angolare dei tratti curvi e ritorti: pochi poligoni, profilo ancora rotondo. */
const PASSO_ANGOLO = THREE.MathUtils.degToRad(6);

export class Percorso {
  private readonly tratti: Tratto[] = [];
  private fine: Rif = { p: new V3(0, 0, 0), t: new V3(0, 0, -1), u: new V3(1, 0, 0), v: new V3(0, 1, 0) };
  lunghezza = 0;

  private aggiungi(lunghezza: number, passi: number, valuta: (sl: number) => Rif) {
    if (lunghezza <= 1e-6) return this;
    this.tratti.push({ s0: this.lunghezza, lunghezza, passi: Math.max(1, Math.round(passi)), valuta });
    this.lunghezza += lunghezza;
    this.fine = valuta(lunghezza);
    return this;
  }

  /** Tratto diritto; `torsione` (radianti) ruota la sezione attorno all'asse, positiva = destrorsa. */
  diritto(lunghezza: number, torsione = 0) {
    const da = copia(this.fine);
    const lato = new V3().crossVectors(da.t, da.u);
    const latoV = new V3().crossVectors(da.t, da.v);
    return this.aggiungi(lunghezza, torsione ? Math.abs(torsione) / PASSO_ANGOLO : 1, (sl) => {
      const k = sl / lunghezza;
      const a = torsione * k;
      return {
        p: da.p.clone().addScaledVector(da.t, sl),
        t: da.t.clone(),
        u: da.u.clone().multiplyScalar(Math.cos(a)).addScaledVector(lato, Math.sin(a)),
        v: da.v.clone().multiplyScalar(Math.cos(a)).addScaledVector(latoV, Math.sin(a)),
      };
    });
  }

  /**
   * Arco di raggio R (sull'asse) e angolo in radianti. `verso`: l'asse che gira verso il centro:
   * "v+" / "v-" = curva piano E (si piega sul lato stretto), "u+" / "u-" = curva piano H.
   */
  arco(R: number, angolo: number, verso: "u+" | "u-" | "v+" | "v-") {
    const da = copia(this.fine);
    const segno = verso[1] === "+" ? 1 : -1;
    const suU = verso[0] === "u";
    const n = (suU ? da.u : da.v).clone().multiplyScalar(segno);
    const centro = da.p.clone().addScaledVector(n, R);
    return this.aggiungi(R * angolo, angolo / PASSO_ANGOLO, (sl) => {
      const f = sl / R;
      const t = da.t.clone().multiplyScalar(Math.cos(f)).addScaledVector(n, Math.sin(f));
      const nf = n.clone().multiplyScalar(Math.cos(f)).addScaledVector(da.t, -Math.sin(f));
      const p = centro.clone().addScaledVector(nf, -R);
      const girato = nf.multiplyScalar(segno);
      return suU ? { p, t, u: girato, v: da.v.clone() } : { p, t, u: da.u.clone(), v: girato };
    });
  }

  /** Centro dell'ultimo arco aggiunto subito dopo `da` (per le quote): punto a distanza R lungo `verso`. */
  estremo(): Rif {
    return copia(this.fine);
  }

  /** Riferimento alla distanza s dall'origine, misurata lungo l'asse. */
  a(s: number): Rif {
    const x = Math.min(Math.max(s, 0), this.lunghezza);
    const tr = this.tratti.find((q) => x <= q.s0 + q.lunghezza + 1e-9) ?? this.tratti[this.tratti.length - 1];
    if (!tr) return copia(this.fine);
    return tr.valuta(Math.min(Math.max(x - tr.s0, 0), tr.lunghezza));
  }

  /** Distanze a cui servono gli anelli tra s0 e s1: estremi dei tratti e suddivisione degli archi. */
  passi(s0 = 0, s1 = this.lunghezza): number[] {
    const out = new Set<number>([s0, s1]);
    for (const tr of this.tratti) {
      for (let i = 0; i <= tr.passi; i++) {
        const s = tr.s0 + (tr.lunghezza * i) / tr.passi;
        if (s > s0 + 1e-6 && s < s1 - 1e-6) out.add(s);
      }
    }
    return [...out].sort((x, y) => x - y);
  }
}

/** Punto della sezione con la sua normale nel piano (e, per le ondulazioni, la pendenza lungo l'asse). */
export type PuntoProfilo = { x: number; y: number; nx: number; ny: number; nt?: number };
/** Una sezione è fatta di «corse»: tratti a normali raccordate, separati da spigoli vivi. */
export type Profilo = PuntoProfilo[][];

/** Rettangolo a spigoli vivi w × h (quattro corse, una per lato). */
export function profiloRettangolo(w: number, h: number): Profilo {
  const x = w / 2;
  const y = h / 2;
  return [
    [
      { x: -x, y: -y, nx: 0, ny: -1 },
      { x, y: -y, nx: 0, ny: -1 },
    ],
    [
      { x, y: -y, nx: 1, ny: 0 },
      { x, y, nx: 1, ny: 0 },
    ],
    [
      { x, y, nx: 0, ny: 1 },
      { x: -x, y, nx: 0, ny: 1 },
    ],
    [
      { x: -x, y, nx: -1, ny: 0 },
      { x: -x, y: -y, nx: -1, ny: 0 },
    ],
  ];
}

/**
 * Rettangolo con gli angoli raccordati (una corsa chiusa). `sporgenza(i, n)` allarga il punto i di n
 * lungo la normale: serve alle ondulazioni delle flessibili (anulari o a elica).
 */
export function profiloRaccordato(w: number, h: number, r: number, perAngolo: number, sporgenza?: (frazione: number) => { d: number; nt: number }): Profilo {
  const rr = Math.min(r, w / 2, h / 2);
  const centri: [number, number, number][] = [
    [w / 2 - rr, -h / 2 + rr, -Math.PI / 2],
    [w / 2 - rr, h / 2 - rr, 0],
    [-w / 2 + rr, h / 2 - rr, Math.PI / 2],
    [-w / 2 + rr, -h / 2 + rr, Math.PI],
  ];
  const corsa: PuntoProfilo[] = [];
  const totale = centri.length * (perAngolo + 1);
  centri.forEach(([cx, cy, a0], c) => {
    for (let i = 0; i <= perAngolo; i++) {
      const a = a0 + (i / perAngolo) * (Math.PI / 2);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      const sp = sporgenza?.((c * (perAngolo + 1) + i) / totale) ?? { d: 0, nt: 0 };
      corsa.push({ x: cx + nx * (rr + sp.d), y: cy + ny * (rr + sp.d), nx, ny, nt: sp.nt });
    }
  });
  corsa.push({ ...corsa[0] });
  return [corsa];
}

/**
 * Trascina la sezione lungo il percorso tra le distanze date. `profilo(s)` deve dare sempre lo stesso
 * numero di corse e di punti. `versoDentro`: superficie interna (normali verso l'asse).
 */
export function nastro(pezzo: Pezzo, zona: Zona | "gomma", percorso: Percorso, distanze: number[], profilo: (s: number) => Profilo, versoDentro = false) {
  const m = pezzo.zona(zona);
  const k = versoDentro ? -1 : 1;
  type Anello = { p: THREE.Vector3; n: THREE.Vector3 }[][];
  const anello = (s: number): Anello => {
    const r = percorso.a(s);
    return profilo(s).map((corsa) =>
      corsa.map((q) => ({
        p: r.p.clone().addScaledVector(r.u, q.x).addScaledVector(r.v, q.y),
        n: new V3()
          .addScaledVector(r.u, q.nx)
          .addScaledVector(r.v, q.ny)
          .addScaledVector(r.t, q.nt ?? 0)
          .normalize()
          .multiplyScalar(k),
      })),
    );
  };
  let prima = anello(distanze[0]);
  for (let i = 1; i < distanze.length; i++) {
    const dopo = anello(distanze[i]);
    prima.forEach((corsa, c) => {
      for (let j = 0; j < corsa.length - 1; j++) {
        m.quad(corsa[j].p, corsa[j + 1].p, dopo[c][j + 1].p, dopo[c][j].p, corsa[j].n, corsa[j + 1].n, dopo[c][j + 1].n, dopo[c][j].n);
      }
    });
    prima = dopo;
  }
}

/** Contorno 2D di un profilo (per i tappi alle estremità). */
export function contornoDi(profilo: Profilo): [number, number][] {
  const pts: [number, number][] = [];
  for (const corsa of profilo) {
    for (let i = 0; i < corsa.length - 1; i++) pts.push([corsa[i].x, corsa[i].y]);
  }
  return pts;
}
