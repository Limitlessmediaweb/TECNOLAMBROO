/**
 * Costruzione delle geometrie: triangoli raccolti per zona (interno / esterno / faccia / gomma) e
 * uniti in UNA BufferGeometry con un gruppo per zona. Nessuna dipendenza dal browser: funziona
 * anche in Node (script dei PDF).
 */
import * as THREE from "three";
import { GRUPPO_GOMMA, ZONE, type Parte, type Zona } from "../tipi";

const V3 = THREE.Vector3;
type P2 = readonly [number, number];

const _ab = new V3();
const _ac = new V3();
const _n = new V3();

class Maglia {
  readonly pos: number[] = [];
  readonly nor: number[] = [];

  /** Triangolo: il verso viene corretto da solo in base alle normali date. */
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, na: THREE.Vector3, nb: THREE.Vector3 = na, nc: THREE.Vector3 = na) {
    _ab.subVectors(b, a);
    _ac.subVectors(c, a);
    _n.crossVectors(_ab, _ac);
    if (_n.lengthSq() < 1e-14) return;
    const gira = _n.dot(na) + _n.dot(nb) + _n.dot(nc) < 0;
    const [p2, p3, n2, n3] = gira ? [c, b, nc, nb] : [b, c, nb, nc];
    this.pos.push(a.x, a.y, a.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
    this.nor.push(na.x, na.y, na.z, n2.x, n2.y, n2.z, n3.x, n3.y, n3.z);
  }

  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, na: THREE.Vector3, nb: THREE.Vector3 = na, nc: THREE.Vector3 = na, nd: THREE.Vector3 = na) {
    this.tri(a, b, c, na, nb, nc);
    this.tri(a, c, d, na, nc, nd);
  }
}

/** Un componente in costruzione: quattro maglie, una per gruppo di materiale. */
export class Pezzo {
  private readonly maglie = [new Maglia(), new Maglia(), new Maglia(), new Maglia()];

  zona(z: Zona | "gomma"): Maglia {
    return this.maglie[z === "gomma" ? GRUPPO_GOMMA : ZONE.indexOf(z)];
  }

  /**
   * Superficie piana con fori: contorno e fori in 2D, `porta` li porta nello spazio.
   * La triangolazione è quella di three (earcut).
   */
  piano(z: Zona | "gomma", contorno: readonly P2[], fori: readonly (readonly P2[])[], porta: (x: number, y: number) => THREE.Vector3, normale: THREE.Vector3) {
    const v2 = (pts: readonly P2[]) => pts.map(([x, y]) => new THREE.Vector2(x, y));
    const facce = THREE.ShapeUtils.triangulateShape(v2(contorno), fori.map(v2));
    const tutti = [...contorno, ...fori.flat()].map(([x, y]) => porta(x, y));
    const m = this.zona(z);
    for (const [i, j, k] of facce) m.tri(tutti[i], tutti[j], tutti[k], normale);
  }

  /**
   * Parete tra due quote lungo l'asse locale: `anello` è un contorno chiuso in 2D, `porta(x, y, k)`
   * dà il punto alla quota k (0 o 1). `fuori` = +1 normali verso l'esterno del contorno, −1 verso l'interno.
   * `liscia`: normali raccordate (cerchi); altrimenti una normale per lato (spigoli vivi).
   */
  parete(z: Zona | "gomma", anello: readonly P2[], porta: (x: number, y: number, k: 0 | 1) => THREE.Vector3, direzione: (nx: number, ny: number) => THREE.Vector3, fuori: 1 | -1, liscia: boolean) {
    const n = anello.length;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const [x1, y1] = anello[i];
      const [x2, y2] = anello[(i + 1) % n];
      area += x1 * y2 - x2 * y1;
    }
    const senso = (area >= 0 ? 1 : -1) * fuori;
    const latoN = (i: number): P2 => {
      const [x1, y1] = anello[i];
      const [x2, y2] = anello[(i + 1) % n];
      const l = Math.hypot(x2 - x1, y2 - y1) || 1;
      return [((y2 - y1) / l) * senso, (-(x2 - x1) / l) * senso];
    };
    const verticeN = (i: number): P2 => {
      const p = latoN((i - 1 + n) % n);
      const q = latoN(i);
      const l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1;
      return [(p[0] + q[0]) / l, (p[1] + q[1]) / l];
    };
    const m = this.zona(z);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [x1, y1] = anello[i];
      const [x2, y2] = anello[j];
      const n1 = liscia ? verticeN(i) : latoN(i);
      const n2 = liscia ? verticeN(j) : latoN(i);
      const d1 = direzione(n1[0], n1[1]);
      const d2 = direzione(n2[0], n2[1]);
      m.quad(porta(x1, y1, 0), porta(x2, y2, 0), porta(x2, y2, 1), porta(x1, y1, 1), d1, d2, d2, d1);
    }
  }

  /** Chiude il componente: una geometria, gruppi nell'ordine delle zone. */
  chiudi(nome: string, ruolo: Parte["ruolo"], matrice?: THREE.Matrix4): Parte {
    const totale = this.maglie.reduce((s, m) => s + m.pos.length, 0);
    const pos = new Float32Array(totale);
    const nor = new Float32Array(totale);
    const geometria = new THREE.BufferGeometry();
    let inizio = 0;
    this.maglie.forEach((m, i) => {
      if (!m.pos.length) return;
      pos.set(m.pos, inizio);
      nor.set(m.nor, inizio);
      geometria.addGroup(inizio / 3, m.pos.length / 3, i);
      inizio += m.pos.length;
    });
    geometria.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometria.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    if (matrice) geometria.applyMatrix4(matrice);
    geometria.computeBoundingBox();
    geometria.computeBoundingSphere();
    return { nome, ruolo, geometria };
  }
}

/** Cerchio come poligono regolare di `lati` lati. */
export function cerchio(cx: number, cy: number, r: number, lati: number): P2[] {
  return Array.from({ length: lati }, (_, i) => {
    const a = (i / lati) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  });
}

export function rettangolo(w: number, h: number): P2[] {
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];
}

export type { P2 };
