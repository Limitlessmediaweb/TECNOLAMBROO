/**
 * Dal modello 3D al disegno al tratto: proiezione ortogonale con rimozione delle linee nascoste.
 * È la STESSA geometria del visore (le BufferGeometry di modello.ts), non un disegno a parte.
 *
 * Come funziona: i triangoli riempiono una mappa di profondità; poi si tengono gli spigoli che
 * contano (bordi, contorni apparenti, spigoli vivi = dove le normali della mesh cambiano) e di ognuno
 * solo i tratti non coperti. Niente browser: gira in Node nello script dei PDF.
 */
import * as THREE from "three";
import type { Parte, Vista } from "../tipi";

const V3 = THREE.Vector3;

export interface Base {
  destra: THREE.Vector3;
  su: THREE.Vector3;
  /** verso l'osservatore */
  fuori: THREE.Vector3;
}

/** Stessa direzione dell'isometrica del visore (motore.ts → DIREZIONI.iso). */
const ISO = new V3(0.74, 0.5, 0.9).normalize();

export function baseVista(vista: Vista): Base {
  if (vista === "fronte") return { destra: new V3(1, 0, 0), su: new V3(0, 1, 0), fuori: new V3(0, 0, 1) };
  if (vista === "lato") return { destra: new V3(0, 0, -1), su: new V3(0, 1, 0), fuori: new V3(1, 0, 0) };
  if (vista === "alto") return { destra: new V3(0, 0, -1), su: new V3(-1, 0, 0), fuori: new V3(0, 1, 0) };
  const destra = new V3().crossVectors(new V3(0, 1, 0), ISO).normalize();
  return { destra, su: new V3().crossVectors(ISO, destra).normalize(), fuori: ISO.clone() };
}

export type Segmento2 = [number, number, number, number];
export interface Proiezione {
  /** tratti visibili, in mm nel piano della vista (x a destra, y in alto) */
  segmenti: Segmento2[];
  min: [number, number];
  max: [number, number];
}

/** Punto dello spazio → coordinate nel piano della vista. */
export function nelPiano(p: THREE.Vector3, b: Base): [number, number] {
  return [p.dot(b.destra), p.dot(b.su)];
}

const COS_SPIGOLO = Math.cos(THREE.MathUtils.degToRad(28));

export function proietta(parti: readonly Parte[], vista: Vista, opz: { pixelMax?: number } = {}): Proiezione {
  const b = baseVista(vista);
  // 1. vertici proiettati (x, y, profondità) e ingombro
  type Maglia = { xyz: Float32Array; nor: Float32Array; n: number };
  const maglie: Maglia[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const p = new V3();
  for (const parte of parti) {
    const pos = parte.geometria.getAttribute("position");
    const xyz = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const x = p.dot(b.destra);
      const y = p.dot(b.su);
      xyz[i * 3] = x;
      xyz[i * 3 + 1] = y;
      xyz[i * 3 + 2] = p.dot(b.fuori);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    maglie.push({ xyz, nor: parte.geometria.getAttribute("normal").array as Float32Array, n: pos.count });
  }
  if (!maglie.length || !Number.isFinite(minX)) return { segmenti: [], min: [0, 0], max: [0, 0] };

  // 2. mappa di profondità
  const lato = Math.max(maxX - minX, maxY - minY, 1e-3);
  const k = (opz.pixelMax ?? 1100) / lato; // pixel per mm
  const bordo = 3;
  const W = Math.ceil((maxX - minX) * k) + bordo * 2;
  const H = Math.ceil((maxY - minY) * k) + bordo * 2;
  const z = new Float32Array(W * H).fill(-Infinity);
  const px = (x: number) => (x - minX) * k + bordo;
  const py = (y: number) => (y - minY) * k + bordo;
  for (const m of maglie) {
    for (let t = 0; t < m.n; t += 3) {
      const x0 = px(m.xyz[t * 3]);
      const y0 = py(m.xyz[t * 3 + 1]);
      const z0 = m.xyz[t * 3 + 2];
      const x1 = px(m.xyz[t * 3 + 3]);
      const y1 = py(m.xyz[t * 3 + 4]);
      const z1 = m.xyz[t * 3 + 5];
      const x2 = px(m.xyz[t * 3 + 6]);
      const y2 = py(m.xyz[t * 3 + 7]);
      const z2 = m.xyz[t * 3 + 8];
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (Math.abs(area) < 1e-9) continue;
      const ax = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
      const bx = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
      const ay = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
      const by = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
      for (let y = ay; y <= by; y++) {
        for (let x = ax; x <= bx; x++) {
          const cx = x + 0.5;
          const cy = y + 0.5;
          const w0 = ((x1 - cx) * (y2 - cy) - (x2 - cx) * (y1 - cy)) / area;
          const w1 = ((x2 - cx) * (y0 - cy) - (x0 - cx) * (y2 - cy)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const d = w0 * z0 + w1 * z1 + w2 * z2;
          const i = y * W + x;
          if (d > z[i]) z[i] = d;
        }
      }
    }
  }

  // 3. spigoli da disegnare, per componente (vertici uniti per posizione)
  type Spigolo = { a: number; b: number; lati: { verso: number; nA: number; nB: number }[] };
  const candidati: { m: Maglia; a: number; b: number }[] = [];
  for (const m of maglie) {
    const idDi = new Map<string, number>();
    const rappresentante: number[] = [];
    const id = (i: number) => {
      const key = `${Math.round(m.xyz[i * 3] * 500)}_${Math.round(m.xyz[i * 3 + 1] * 500)}_${Math.round(m.xyz[i * 3 + 2] * 500)}`;
      let v = idDi.get(key);
      if (v === undefined) {
        v = rappresentante.length;
        idDi.set(key, v);
        rappresentante.push(i);
      }
      return v;
    };
    const spigoli = new Map<number, Spigolo>();
    for (let t = 0; t < m.n; t += 3) {
      const x0 = m.xyz[t * 3];
      const y0 = m.xyz[t * 3 + 1];
      const area = (m.xyz[t * 3 + 3] - x0) * (m.xyz[t * 3 + 7] - y0) - (m.xyz[t * 3 + 6] - x0) * (m.xyz[t * 3 + 4] - y0);
      const verso = Math.abs(area) < 1e-7 ? 0 : Math.sign(area);
      for (let e = 0; e < 3; e++) {
        const i = t + e;
        const j = t + ((e + 1) % 3);
        const ia = id(i);
        const ib = id(j);
        if (ia === ib) continue;
        const lo = Math.min(ia, ib);
        const hi = Math.max(ia, ib);
        const key = lo * 1048576 + hi;
        let s = spigoli.get(key);
        if (!s) spigoli.set(key, (s = { a: lo, b: hi, lati: [] }));
        // normali della mesh ai due estremi, nell'ordine (lo, hi)
        s.lati.push(ia === lo ? { verso, nA: i, nB: j } : { verso, nA: j, nB: i });
      }
    }
    const scalare = (i: number, j: number) => m.nor[i * 3] * m.nor[j * 3] + m.nor[i * 3 + 1] * m.nor[j * 3 + 1] + m.nor[i * 3 + 2] * m.nor[j * 3 + 2];
    for (const s of spigoli.values()) {
      let disegna = false;
      if (s.lati.length === 1) disegna = true;
      else {
        const davanti = s.lati.some((l) => l.verso > 0);
        const dietro = s.lati.some((l) => l.verso <= 0);
        if (davanti && dietro) disegna = true; // contorno apparente
        else if (davanti) {
          const [p1, p2] = s.lati;
          disegna = scalare(p1.nA, p2.nA) < COS_SPIGOLO || scalare(p1.nB, p2.nB) < COS_SPIGOLO; // spigolo vivo
        }
      }
      if (disegna) candidati.push({ m, a: rappresentante[s.a], b: rappresentante[s.b] });
    }
  }

  // 4. di ogni spigolo restano i tratti non coperti
  const segmenti: Segmento2[] = [];
  const tolleranza = Math.max(0.12, 2.2 / k);
  const coperto = (x: number, y: number, d: number) => {
    const ix = Math.round(px(x) - 0.5);
    const iy = Math.round(py(y) - 0.5);
    let piuLontano = Infinity;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const qx = ix + dx;
        const qy = iy + dy;
        if (qx < 0 || qy < 0 || qx >= W || qy >= H) return false;
        const v = z[qy * W + qx];
        if (v < piuLontano) piuLontano = v;
      }
    }
    return d < piuLontano - tolleranza;
  };
  for (const { m, a, b: fine } of candidati) {
    const x0 = m.xyz[a * 3];
    const y0 = m.xyz[a * 3 + 1];
    const z0 = m.xyz[a * 3 + 2];
    const x1 = m.xyz[fine * 3];
    const y1 = m.xyz[fine * 3 + 1];
    const z1 = m.xyz[fine * 3 + 2];
    const lung = Math.hypot(x1 - x0, y1 - y0);
    if (lung * k < 0.3) continue; // spigolo visto di punta
    const passi = Math.max(1, Math.ceil((lung * k) / 1.5));
    let inizio = -1;
    for (let i = 0; i <= passi; i++) {
      const t = i / passi;
      const visibile = !coperto(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t);
      if (visibile && inizio < 0) inizio = i;
      if ((!visibile || i === passi) && inizio >= 0) {
        const fineTratto = visibile ? i : i - 1;
        if (fineTratto > inizio || passi === 1) {
          const t0 = inizio / passi;
          const t1 = fineTratto / passi;
          segmenti.push([x0 + (x1 - x0) * t0, y0 + (y1 - y0) * t0, x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1]);
        }
        inizio = -1;
      }
    }
  }
  return { segmenti, min: [minX, minY], max: [maxX, maxY] };
}
