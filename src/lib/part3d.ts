/**
 * Modello 3D parametrico dei pezzi (Three.js). Si carica SOLO con import dinamico (al clic su
 * "Vedi in 3D" o quando il pannello entra nello schermo): non pesa sul caricamento del sito.
 *
 * Unità: millimetri. Un unico motore "sweep": la sezione (rettangolo della guida) segue la linea
 * mediana del tipo di pezzo — dritto, curva nel piano E o H, twist, disassato a S — con le flange
 * forate alle estremità. È un modello GENERICO: le proporzioni sono credibili ma nel 3D non compare
 * nessuna quota (decisione del titolare, 04/12/2026). Quote e tolleranze le indica l'ufficio nel preventivo.
 */
import * as THREE from "three";
import { ambienteSenzaBlocchi, entro } from "@/3d/ambiente";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DIM_BY_WR, SIZE_BY_WR, rigidOuter } from "@/data/waveguides";
import { BRASS } from "@/data/brand";
import { flangeById, flangeFits, flangeGrooves, flangeHoles, flangeOutline, type FlangeDef } from "@/data/flanges";
import { visualBendRadius } from "@/data/configurator/defaults";
import { finishInOf, isFlexible, type Finish, type PartSpec } from "@/data/configurator/types";

const V3 = THREE.Vector3;
type Frame = { p: THREE.Vector3; t: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3 };
type Segment = { len: number; at: (d: number) => Frame; step: number };

/** Limite di triangoli per pezzo (telefoni compresi). */
export const TRIANGLE_BUDGET = 60000;
/** Lunghezza massima modellata: oltre si modella questa (il codice resta quello scelto). */
const MAX_MODEL_MM = 3000;

/* ------------------------------------------------------------------ misure */

function sizeOf(spec: PartSpec) {
  const s = SIZE_BY_WR.get(spec.wr) ?? SIZE_BY_WR.get("WR-90")!;
  const rigid = rigidOuter(s);
  const dim = DIM_BY_WR.get(s.wr);
  const A = dim?.A ?? s.a * 1.22;
  const B = dim?.B ?? s.b * 1.36;
  const flex = {
    A,
    B,
    C: dim?.C ?? A * 0.86,
    D: dim?.D ?? B * 0.68,
    P: dim?.P ?? Math.max(1.2, A / 14),
    r: dim?.r ?? Math.max(1, B * 0.2),
    R: dim?.R ?? Math.max(2, B * 0.35),
  };
  const outerW = isFlexible(spec.type) ? flex.A : rigid.w;
  const outerH = isFlexible(spec.type) ? flex.B : rigid.h;
  const flangeT = Math.max(4, Math.min(14, Math.max(outerW, outerH) * 0.28));
  return { s, rigid, flex, outerW, outerH, flangeT };
}

/* --------------------------------------------------------------- percorso */

function straight(f: Frame, len: number, twist = 0, eased = false): Segment {
  return {
    len,
    step: twist ? Math.max(len / 48, 0.5) : len,
    at: (d) => {
      const lin = len ? d / len : 0;
      const e = THREE.MathUtils.clamp((lin - 0.14) / 0.72, 0, 1);
      const k = eased ? e * e * (3 - 2 * e) : lin;
      const p = f.p.clone().addScaledVector(f.t, d);
      if (!twist) return { p, t: f.t.clone(), u: f.u.clone(), v: f.v.clone() };
      const q = new THREE.Quaternion().setFromAxisAngle(f.t, twist * k);
      return { p, t: f.t.clone(), u: f.u.clone().applyQuaternion(q), v: f.v.clone().applyQuaternion(q) };
    },
  };
}

/** Arco che curva verso `dir` (v = piano E, u = piano H) di `angle` radianti con raggio R. */
function arc(f: Frame, R: number, angle: number, dir: "u" | "v"): Segment {
  const toward = dir === "v" ? f.v : f.u;
  const axis = new V3().crossVectors(f.t, toward).normalize();
  const center = f.p.clone().addScaledVector(toward, R);
  const rel = f.p.clone().sub(center);
  return {
    len: R * angle,
    step: R * THREE.MathUtils.degToRad(3),
    at: (d) => {
      const q = new THREE.Quaternion().setFromAxisAngle(axis, d / R);
      return { p: center.clone().add(rel.clone().applyQuaternion(q)), t: f.t.clone().applyQuaternion(q), u: f.u.clone().applyQuaternion(q), v: f.v.clone().applyQuaternion(q) };
    },
  };
}

/** Disassato a S: spostamento laterale X lungo L con profilo smoothstep (tangenti parallele agli estremi). */
function sCurve(L: number, X: number, plane: "E" | "H"): Segment {
  const lateral = plane === "E" ? new V3(0, 1, 0) : new V3(1, 0, 0);
  const h = (s: number) => s * s * (3 - 2 * s);
  const dh = (s: number) => 6 * s * (1 - s);
  // lunghezza dell'arco della curva (numerica)
  const N = 64;
  const cum = [0];
  let prev = new V3(0, 0, 0);
  for (let i = 1; i <= N; i++) {
    const s = i / N;
    const p = new V3().addScaledVector(lateral, X * h(s)).setZ(L * s);
    cum.push(cum[i - 1] + p.distanceTo(prev));
    prev = p;
  }
  const total = cum[N];
  return {
    len: total,
    step: total / 48,
    at: (d) => {
      // dalla lunghezza d'arco al parametro s
      let i = 1;
      while (i < N && cum[i] < d) i++;
      const s = THREE.MathUtils.clamp((i - 1 + (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])) / N, 0, 1);
      const p = new V3().addScaledVector(lateral, X * h(s)).setZ(L * s);
      const t = new V3().addScaledVector(lateral, X * dh(s)).setZ(L).normalize();
      if (plane === "E") {
        const u = new V3(1, 0, 0);
        return { p, t, u, v: new V3().crossVectors(t, u).normalize() };
      }
      const v = new V3(0, 1, 0);
      return { p, t, u: new V3().crossVectors(v, t).normalize(), v };
    },
  };
}

const START: Frame = { p: new V3(0, 0, 0), t: new V3(0, 0, 1), u: new V3(1, 0, 0), v: new V3(0, 1, 0) };

function pathFor(spec: PartSpec): Segment[] {
  const clampLen = (v: number | undefined, def: number) => Math.min(MAX_MODEL_MM, Math.max(1, v || def));
  switch (spec.type) {
    case "bend": {
      const angle = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(spec.angle ?? 90, 1, 180));
      const R = Math.min(MAX_MODEL_MM, visualBendRadius(spec));
      const dir = spec.plane === "H" ? "u" : "v";
      const leg1 = straight(START, clampLen(spec.leg1, 100));
      const a = arc(leg1.at(leg1.len), R, angle, dir);
      const leg2 = straight(a.at(a.len), clampLen(spec.leg2, 100));
      return [leg1, a, leg2];
    }
    case "twistable":
      // la twistabile si mostra torta di 90° (è il suo mestiere): torsione dolce nel tratto centrale
      return [straight(START, clampLen(spec.length, 600), Math.PI / 2, true)];
    case "twist": {
      const rot = THREE.MathUtils.degToRad(spec.rotation ?? 90) * (spec.direction === "ccw" ? 1 : -1);
      return [straight(START, clampLen(spec.length, 100), rot)];
    }
    case "offset":
      return [sCurve(clampLen(spec.length, 150), Math.min(MAX_MODEL_MM, spec.offset ?? 20), spec.plane ?? "E")];
    default:
      return [straight(START, clampLen(spec.length, 600))];
  }
}

/** Punto della linea mediana alla distanza d (0..totale). */
function sampler(segs: Segment[]) {
  const total = segs.reduce((s, g) => s + g.len, 0);
  const at = (d: number): Frame => {
    let rest = THREE.MathUtils.clamp(d, 0, total);
    for (const g of segs) {
      if (rest <= g.len || g === segs[segs.length - 1]) return g.at(Math.min(rest, g.len));
      rest -= g.len;
    }
    return segs[0].at(0);
  };
  return { total, at };
}

/* ----------------------------------------------------------------- sezioni */

/** Rettangolo arrotondato centrato, `k` punti per spigolo (stesso numero di punti per ogni raggio). */
function rectPoints(w: number, h: number, r: number, k: number): [number, number][] {
  const rr = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001));
  const out: [number, number][] = [];
  const corners: [number, number, number][] = [
    [w / 2 - rr, h / 2 - rr, 0],
    [-w / 2 + rr, h / 2 - rr, Math.PI / 2],
    [-w / 2 + rr, -h / 2 + rr, Math.PI],
    [w / 2 - rr, -h / 2 + rr, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, a0] of corners) for (let i = 0; i <= k; i++) {
    const a = a0 + (i / k) * (Math.PI / 2);
    out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return out;
}

type Ring = { d: number; w: number; h: number; r: number };
type Profile = Omit<Ring, "d">;

/**
 * Superficie spazzata: anelli lungo la linea mediana. inward = normali verso l'interno (parete interna).
 * `vOf`: coordinata lungo l'asse (0…1) per il rilievo a righe delle corrugazioni.
 */
function sweep(at: (d: number) => Frame, rings: Ring[], k: number, inward = false, vOf?: (d: number) => number): THREE.BufferGeometry {
  const M = 4 * (k + 1);
  const pos = new Float32Array(rings.length * M * 3);
  const uv = vOf ? new Float32Array(rings.length * M * 2) : null;
  rings.forEach((ring, i) => {
    const f = at(ring.d);
    rectPoints(ring.w, ring.h, ring.r, k).forEach(([x, y], j) => {
      const p = f.p.clone().addScaledVector(f.u, x).addScaledVector(f.v, y);
      pos.set([p.x, p.y, p.z], (i * M + j) * 3);
      uv?.set([j / M, vOf!(ring.d)], (i * M + j) * 2);
    });
  });
  const index: number[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      const c = a + M;
      const e = b + M;
      if (inward) index.push(a, b, c, b, e, c);
      else index.push(a, c, b, b, c, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/* ---------------------------------------------------------------- spaccato */

/**
 * Come rectPoints, con un punto in più a metà di ogni lato: parte da (w/2, 0) e gira in senso antiorario.
 * Serve allo spaccato della vista esplosa. Il «coperchio» che si solleva è la parete di destra più quella
 * in alto (le due rivolte a chi guarda), spigoli compresi: dall'inizio dello spigolo in basso a destra fino
 * alla fine di quello in alto a sinistra. Restano il fondo e la parete lontana: la cavità si vede tutta.
 */
function rectPointsMid(w: number, h: number, r: number, k: number): [number, number][] {
  const base = rectPoints(w, h, r, k);
  const mids: [number, number][] = [[w / 2, 0], [0, h / 2], [-w / 2, 0], [0, -h / 2]];
  const out: [number, number][] = [];
  for (let c = 0; c < 4; c++) {
    out.push(mids[c]);
    for (let i = 0; i <= k; i++) out.push(base[c * (k + 1) + i]);
  }
  return out;
}
type Quarter = "lid" | "main";
const quarterOf = <T,>(pts: T[], k: number, part: Quarter): T[] => (part === "lid" ? [...pts.slice(3 * k + 7), ...pts.slice(0, 2 * k + 4)] : pts.slice(2 * k + 3, 3 * k + 8));
const onFrame = (f: Frame, [x, y]: [number, number]) => f.p.clone().addScaledVector(f.u, x).addScaledVector(f.v, y);

/** Punti del coperchio (o della parte che resta) della sezione alla distanza d, nello spazio. */
function quarterPoints(at: (d: number) => Frame, d: number, p: Profile, k: number, part: Quarter): THREE.Vector3[] {
  const f = at(d);
  return quarterOf(rectPointsMid(p.w, p.h, p.r, k), k, part).map((q) => onFrame(f, q));
}

/** Superficie APERTA tra file di punti (il coperchio o la parte che resta della sezione). `vs`: coordinata lungo l'asse di ogni fila, per il rilievo a righe. */
function sweepOpen(rows: THREE.Vector3[][], vs?: number[]): THREE.BufferGeometry {
  const P = rows[0]?.length ?? 0;
  const pos = new Float32Array(rows.length * P * 3);
  const uv = vs ? new Float32Array(rows.length * P * 2) : null;
  rows.forEach((row, i) =>
    row.forEach((p, j) => {
      pos.set([p.x, p.y, p.z], (i * P + j) * 3);
      uv?.set([j / Math.max(1, P - 1), vs![i]], (i * P + j) * 2);
    }),
  );
  const index: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < P - 1; j++) {
      const a = i * P + j;
      index.push(a, a + P, a + 1, a + 1, a + P, a + P + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Fascia piana tra due file di punti di uguale lunghezza (sezioni di taglio, testate del tubo). */
function ribbon(a: THREE.Vector3[], b: THREE.Vector3[], closed = false): THREE.BufferGeometry {
  const n = Math.min(a.length, b.length);
  const pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    pos.set([a[i].x, a[i].y, a[i].z], i * 6);
    pos.set([b[i].x, b[i].y, b[i].z], i * 6 + 3);
  }
  const index: number[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n;
    index.push(2 * i, 2 * i + 1, 2 * j, 2 * j, 2 * i + 1, 2 * j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/* ----------------------------------------------------------------- flangia */

const pos = (v: number | undefined | null): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/** Flangia generica, proporzionata alla guida: piastra quadrata piana con 4 fori. */
function genericFlange(a: number, b: number): FlangeDef {
  const A = Math.round(Math.max(a * 1.8, b * 2.6, 16));
  return { id: "generic", label: "", family: "IEC", style: "plain", shape: "square", A, E: A * 0.39, F: A * 0.37, hole: A * 0.1, C: Math.max(3, A * 0.1), holes: 4 };
}

/**
 * Completa una flangia a cui manca qualche misura (spessore 0, lato o interassi assenti) con valori
 * proporzionati alla guida: il 3D si disegna sempre, senza errori. Se manca il lato si usa la generica.
 */
function usableFlange(def: FlangeDef, a: number, b: number): FlangeDef {
  if (pos(def.A) && pos(def.C) && pos(def.E) && pos(def.hole) && (def.shape !== "rect" || (pos(def.B) && pos(def.G) && pos(def.H)))) return def;
  const g = genericFlange(a, b);
  if (!pos(def.A) || !pos(def.E) || (def.shape === "rect" && !(pos(def.B) && pos(def.G) && pos(def.H)))) return { ...g, id: def.id, label: def.label, family: def.family, style: def.style };
  return { ...def, C: pos(def.C) ? def.C : Math.max(3, def.A * 0.1), hole: pos(def.hole) ? def.hole : def.A * 0.1 };
}

/**
 * Flangia da disegnare: quella scelta se è della misura; per «Altra flangia», per una sigla che non
 * conosciamo o per una flangia senza misure, una flangia generica proporzionata alla guida.
 */
export function flangeFor(spec: PartSpec, id: string, wr = spec.wr): FlangeDef {
  const s = SIZE_BY_WR.get(wr) ?? SIZE_BY_WR.get(spec.wr) ?? SIZE_BY_WR.get("WR-90")!;
  const chosen = flangeById(id);
  if (chosen && flangeFits(id, wr)) return usableFlange(chosen, s.a, s.b);
  return genericFlange(s.a, s.b);
}

function rectPath<T extends THREE.Path>(path: T, w: number, h: number, r: number, k = 4): T {
  const pts = rectPoints(w, h, r, k);
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  path.closePath();
  return path;
}
function circlePath<T extends THREE.Path>(path: T, r: number, x = 0, y = 0): T {
  path.absarc(x, y, r, 0, Math.PI * 2, false);
  return path;
}

/** Un contorno chiuso, usabile sia come sagoma piena sia come foro. */
type Loop = { shape: () => THREE.Shape; hole: () => THREE.Path };
const loop = (draw: (p: THREE.Path) => void): Loop => ({
  shape: () => {
    const s = new THREE.Shape();
    draw(s);
    return s;
  },
  hole: () => {
    const h = new THREE.Path();
    draw(h);
    return h;
  },
});

type Groove = { inner: Loop; outer: Loop; center: [number, number][]; width: number; gasket: boolean };

/** Le gole della flangia (data/flanges.ts → flangeGrooves) come contorni per l'estrusione. */
function grooveLayout(def: FlangeDef, a: number, b: number): Groove[] {
  return flangeGrooves(def, a, b).map((g) => {
    const lo = g.at - g.width / 2;
    const hi = g.at + g.width / 2;
    if (g.shape === "rect") {
      const rr = (grow: number) => loop((p) => rectPath(p, a + 2 * grow, b + 2 * grow, grow * 0.9, 5));
      return { inner: rr(lo), outer: rr(hi), center: rectPoints(a + 2 * g.at, b + 2 * g.at, g.at * 0.9, 6), width: g.width, gasket: g.gasket };
    }
    return {
      inner: loop((p) => circlePath(p, lo)),
      outer: loop((p) => circlePath(p, hi)),
      center: Array.from({ length: 48 }, (_, i) => [Math.cos((i / 48) * Math.PI * 2) * g.at, Math.sin((i / 48) * Math.PI * 2) * g.at] as [number, number]),
      width: g.width,
      gasket: g.gasket,
    };
  });
}

/**
 * Flangia nel suo piano: x = lato largo della guida, y = lato stretto, faccia di accoppiamento a z = 0,
 * spessore verso +z. `plate` è il metallo (fori viti, foro rettangolare interno, gole), `seal` l'o-ring.
 */
function flangeGeometry(def: FlangeDef, a: number, b: number): { plate: THREE.BufferGeometry; seal: THREE.BufferGeometry | null } {
  const { w, h } = flangeOutline(def);
  const outline = loop((p) => (def.shape === "round" ? circlePath(p, def.A / 2) : rectPath(p, w, h, Math.min(w, h) * 0.07)));
  const aperture = loop((p) => rectPath(p, a, b, Math.min(0.5, b * 0.08), 2));
  const holes = flangeHoles(def);
  const boltHoles = () => holes.map(([u, v]) => circlePath(new THREE.Path(), def.hole / 2, u, v));
  const curveSegments = 14;
  const grooves = grooveLayout(def, a, b);

  if (!grooves.length) {
    const s = outline.shape();
    s.holes.push(aperture.hole(), ...boltHoles());
    const bevel = Math.min(0.4, def.C * 0.08);
    const plate = new THREE.ExtrudeGeometry(s, { depth: def.C - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments });
    plate.translate(0, 0, bevel);
    return { plate: splitMatingFace(plate, def, 0), seal: null };
  }

  // strato davanti (profondo quanto la gola) fatto di isole separate dalle gole, e piastra piena dietro
  const g = Math.min(def.C * 0.38, 1.6);
  const front: THREE.Shape[] = [];
  const outer = outline.shape();
  outer.holes.push(...boltHoles(), grooves[grooves.length - 1].outer.hole());
  front.push(outer);
  for (let i = grooves.length - 1; i > 0; i--) {
    const s = grooves[i].inner.shape();
    s.holes.push(grooves[i - 1].outer.hole());
    front.push(s);
  }
  const island = grooves[0].inner.shape();
  island.holes.push(aperture.hole());
  front.push(island);
  const frontGeo = new THREE.ExtrudeGeometry(front, { depth: g, bevelEnabled: false, curveSegments });
  const back = outline.shape();
  back.holes.push(aperture.hole(), ...boltHoles());
  const backGeo = new THREE.ExtrudeGeometry(back, { depth: def.C - g, bevelEnabled: false, curveSegments });
  backGeo.translate(0, 0, g);
  const plate = mergeGeometries([frontGeo, backGeo]) ?? backGeo;
  frontGeo.dispose();
  if (plate !== backGeo) backGeo.dispose();

  const gk = grooves.find((x) => x.gasket);
  let seal: THREE.BufferGeometry | null = null;
  if (gk) {
    const tube = Math.min(gk.width * 0.46, g * 0.62);
    const curve = new THREE.CatmullRomCurve3(gk.center.map(([x, y]) => new V3(x, y, g - tube)), true, "centripetal");
    seal = new THREE.TubeGeometry(curve, 96, tube, 8, true);
  }
  return { plate: splitMatingFace(plate, def, g), seal };
}

/**
 * Divide la piastra della flangia in due gruppi di triangoli (07/12/2026, regola del titolare sulla
 * verniciatura): gruppo 0 = faccia frontale di accoppiamento (piano z = 0, e con le gole lo strato davanti
 * fino al fondo delle gole, tranne il bordo esterno) → resta metallo; gruppo 1 = tutto il resto (contorno,
 * retro, fori) → prende la vernice. Con un solo materiale i gruppi non contano.
 */
function splitMatingFace(geo: THREE.BufferGeometry, def: FlangeDef, frontDepth: number): THREE.BufferGeometry {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const pos = src.getAttribute("position");
  const { w, h } = flangeOutline(def);
  const r = Math.min(w, h) * 0.07;
  const onContour = (x: number, y: number) => {
    if (def.shape === "round") return Math.abs(Math.hypot(x, y) - def.A / 2) < 0.05;
    const qx = Math.abs(x) - (w / 2 - r);
    const qy = Math.abs(y) - (h / 2 - r);
    return Math.abs(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r) < 0.05;
  };
  const eps = 1e-3;
  const face: number[] = [];
  const rest: number[] = [];
  for (let i = 0; i < pos.count / 3; i++) {
    let zMax = -Infinity;
    let contour = true;
    for (let k = 0; k < 3; k++) {
      const j = i * 3 + k;
      zMax = Math.max(zMax, pos.getZ(j));
      if (!onContour(pos.getX(j), pos.getY(j))) contour = false;
    }
    const isFace = zMax <= eps || (frontDepth > 0 && zMax <= frontDepth + eps && !contour);
    (isFace ? face : rest).push(i);
  }
  const out = new THREE.BufferGeometry();
  const order = [...face, ...rest];
  for (const [name, attr] of Object.entries(src.attributes) as [string, THREE.BufferAttribute][]) {
    const n = attr.itemSize;
    const from = attr.array as Float32Array;
    const arr = new Float32Array(from.length);
    order.forEach((t, o) => arr.set(from.subarray(t * 3 * n, (t + 1) * 3 * n), o * 3 * n));
    out.setAttribute(name, new THREE.BufferAttribute(arr, n, attr.normalized));
  }
  out.addGroup(0, face.length * 3, 0);
  out.addGroup(face.length * 3, rest.length * 3, 1);
  if (src !== geo) src.dispose();
  geo.dispose();
  return out;
}

/** Matrice che porta la geometria della flangia (piano XY, spessore lungo +Z) sul fotogramma f. */
function frameMatrix(f: Frame, outward: boolean): THREE.Matrix4 {
  const z = outward ? f.t.clone().negate() : f.t.clone();
  const x = f.u.clone();
  const y = new V3().crossVectors(z, x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(f.p);
}

/* ---------------------------------------------------------------- materiali */

/**
 * Aspetto delle finiture (materiali PBR). Colori indicativi del metallo trattato:
 * grezzo = ottone OT 80 non trattato · brillantatura = ottone lucido · argentatura = argento lucido ·
 * verniciatura = vernice (il colore si concorda) · Surtec 650 = passivazione chiara satinata.
 */
const FINISH_LOOK: Record<Finish, { color: string; metalness: number; roughness: number; clearcoat?: number; iridescence?: number; name: string }> = {
  raw: { color: "#b08a52", metalness: 1, roughness: 0.46, name: "Grezzo" },
  bright: { color: BRASS.color, metalness: 1, roughness: 0.16, name: "Brillantatura" },
  silver: { color: "#e9e8e4", metalness: 1, roughness: 0.13, name: "Argentatura" },
  painted: { color: "#2b3442", metalness: 0.05, roughness: 0.5, clearcoat: 0.45, name: "Verniciatura" },
  surtec: { color: "#c5ccd2", metalness: 1, roughness: 0.36, iridescence: 0.35, name: "Surtec 650" },
  tin: { color: "#d4d6d3", metalness: 1, roughness: 0.3, name: "Stagnatura" },
  other: { color: "#b08a52", metalness: 1, roughness: 0.46, name: "Altro" },
};

type Look = (typeof FINISH_LOOK)[Finish];
/** Aspetto di una finitura su questo pezzo (alluminio grezzo: grigio, non color ottone). */
function lookFor(spec: PartSpec, finish: Finish): Look {
  const base = FINISH_LOOK[finish] ?? FINISH_LOOK.raw;
  return spec.material === "al" && finish === "raw" ? { ...base, color: "#bfc4c8", roughness: 0.42, name: "Alluminio grezzo" } : base;
}

/**
 * Metallo della FACCIA DI ACCOPPIAMENTO delle flange (mai vernice). Regola del titolare del 07/12/2026: con
 * «verniciatura» fuori si vernicia anche tutto il contorno della flangia (`flangeMaterial`), ma la faccia
 * frontale resta metallo con l'aspetto del trattamento interno (il pezzo si tratta prima, la vernice dopo).
 */
export function flangeFinishOf(spec: PartSpec): Finish {
  return spec.finish === "painted" ? finishInOf(spec) : spec.finish;
}

/** Colori indicativi di interno ed esterno (per i campioni nella legenda della vista esplosa). */
export function treatmentColors(spec: PartSpec): { inside: string; outside: string } {
  return { inside: lookFor(spec, finishInOf(spec)).color, outside: lookFor(spec, spec.finish).color };
}

/**
 * Materiali del pezzo, uno per zona:
 *  - body   = corpo ESTERNO del tubo (trattamento esterno, l'unico che può essere vernice)
 *  - inner  = parete INTERNA della cavità, anche dentro il foro delle flange (trattamento interno)
 *  - flange = flange, manicotti, connettori: metallo (la faccia di accoppiamento lo è sempre)
 *  - cut    = metallo base, per lo spessore di parete messo a nudo dallo spaccato
 * Con la verniciatura le piastre delle flange e i manicotti prendono la vernice sul contorno: `plateMat`.
 */
function materials(spec: PartSpec) {
  const metal = (look: Look, roughness = look.roughness, name = look.name) =>
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(look.color),
      metalness: look.metalness,
      roughness,
      clearcoat: look.clearcoat ?? 0,
      clearcoatRoughness: 0.28,
      iridescence: look.iridescence ?? 0,
      iridescenceIOR: 1.25,
      side: THREE.DoubleSide,
      name,
    });
  const out = lookFor(spec, spec.finish);
  const inn = lookFor(spec, finishInOf(spec));
  const fl = lookFor(spec, flangeFinishOf(spec));
  const base = lookFor(spec, "raw");
  const body = metal(out);
  // la cavità è in ombra e uno specchio vi rifletterebbe solo il buio dello studio: un poco meno speculare
  // e con un filo di luce propria, così il colore del trattamento interno si legge a colpo d'occhio
  const inner = metal(inn, Math.max(inn.roughness, 0.3), `${inn.name} (interno)`);
  inner.metalness = Math.min(inn.metalness, 0.8);
  inner.emissive = new THREE.Color(inn.color).multiplyScalar(0.16);
  const flange = metal(fl, Math.min(1, fl.roughness + 0.05));
  const cut = metal(base, 0.55, "Sezione");
  const rubber = new THREE.MeshStandardMaterial({ color: new THREE.Color("#141619"), metalness: 0, roughness: 0.85, name: "O-ring" });
  const jacket = new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#1d2024"), metalness: 0, roughness: 0.6, sheen: 0.4, sheenRoughness: 0.6, side: THREE.DoubleSide, name: "Guaina" });
  // piastra della flangia: gruppo 0 = faccia di accoppiamento (metallo), gruppo 1 = contorno (vernice se verniciato)
  const painted = spec.finish === "painted";
  const plateMat: THREE.Material | THREE.Material[] = painted ? [flange, body] : flange;
  /** manicotti delle flessibili: fanno parte del contorno della flangia */
  const collar = painted ? body : flange;
  return { body, inner, flange, cut, rubber, jacket, plateMat, collar };
}

/** Texture di rilievo a righe per la corrugazione quando la geometria supererebbe il limite di triangoli. */
function corrugationBump(repeat: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "#fff");
  grad.addColorStop(0.5, "#000");
  grad.addColorStop(1, "#fff");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, repeat);
  return t;
}

/* -------------------------------------------------------------- costruzione */

export type BuildOptions = {
  /** flessibili senza guaina scelta: la guaina c'è lo stesso, nascosta, e compare solo nella vista esplosa */
  ghostJacket?: boolean;
  /** solo la flangia 1 con un accessorio davanti (copertura, guarnizione, shim) oppure la transizione guida-cavo */
  accessory?: Accessory;
  /** costruisce anche il corpo spaccato della vista esplosa (nascosto finché il viewer non lo mostra) */
  cutaway?: boolean;
};
/** Accessorio da mostrare sulla flangia (proporzioni da data/catalogo-ditta.ts, mai mostrate come quote). */
export type Accessory =
  | { kind: "cover"; w: number; h: number; height: number; wall: number; r: number }
  | { kind: "gasket"; w: number; h: number; section: number }
  /** lamierino sottile con la sagoma della flangia */
  | { kind: "shim" }
  /** transizione guida-cavo: tronchetto chiuso con il connettore coassiale sul lato largo */
  | { kind: "coax" };
export type PartInfo = {
  group: THREE.Group;
  triangles: number;
  ends: [Frame, Frame];
  size: ReturnType<typeof sizeOf>;
  total: number;
  flanges: [FlangeDef, FlangeDef];
  /** ingombro del pezzo montato, nelle coordinate del modello */
  box: THREE.Box3;
  /** punto a metà del corpo */
  mid: Frame;
  /** spaccato della vista esplosa: punto a metà della finestra e profili di cavità e corpo in quel punto; null = non c'è */
  cutaway: { frame: Frame; inner: Profile; outer: Profile } | null;
  /** vero se il pezzo è stato costruito chiedendo lo spaccato (anche quando il corpo è troppo corto per farlo) */
  cutAsked: boolean;
};

/** Copertura di protezione: fondo più bordo che abbraccia la flangia, aperta verso la flangia (+z). */
function coverGeometry(a: Extract<Accessory, { kind: "cover" }>): THREE.BufferGeometry {
  const outer = () => rectPath(new THREE.Shape(), a.w, a.h, a.r, 5);
  const plate = new THREE.ExtrudeGeometry(outer(), { depth: a.wall, bevelEnabled: false, curveSegments: 10 });
  const ring = outer();
  ring.holes.push(rectPath(new THREE.Path(), a.w - 2 * a.wall, a.h - 2 * a.wall, Math.max(0.2, a.r - a.wall), 5));
  const rim = new THREE.ExtrudeGeometry(ring, { depth: a.height - a.wall, bevelEnabled: false, curveSegments: 10 });
  rim.translate(0, 0, a.wall);
  const geo = mergeGeometries([plate, rim]) ?? plate;
  rim.dispose();
  if (geo !== plate) plate.dispose();
  return geo;
}

/** Flangia 1 da sola con l'accessorio davanti alla faccia di accoppiamento (che guarda verso -z). */
function buildAccessory(spec: PartSpec, acc: Exclude<Accessory, { kind: "coax" }>): PartInfo {
  const size = sizeOf(spec);
  const mats = materials(spec);
  const def = flangeFor(spec, spec.f1);
  const geo = flangeGeometry(def, size.s.a, size.s.b);
  const group = new THREE.Group();
  group.name = "Tecnolambro";
  const flange = new THREE.Group();
  flange.name = "Flangia 1";
  const plate = new THREE.Mesh(geo.plate, mats.flange);
  plate.castShadow = true;
  flange.add(plate);
  // con la guarnizione a catalogo non si disegna l'o-ring generico della gola
  if (geo.seal && acc.kind !== "gasket") flange.add(new THREE.Mesh(geo.seal, mats.rubber));
  else geo.seal?.dispose();
  // tratto di guida dietro la flangia, per far capire dove va montata
  const stub = sweep((d) => ({ p: new V3(0, 0, def.C + d), t: new V3(0, 0, 1), u: new V3(1, 0, 0), v: new V3(0, 1, 0) }), [{ d: 0, w: size.outerW, h: size.outerH, r: 0.6 }, { d: Math.max(size.outerW, 12), w: size.outerW, h: size.outerH, r: 0.6 }], 3);
  const body = new THREE.Mesh(stub, mats.body);
  body.castShadow = true;
  group.add(flange, body);
  const { w, h } = flangeOutline(def);
  let mesh: THREE.Mesh;
  if (acc.kind === "cover") {
    mesh = new THREE.Mesh(coverGeometry(acc), new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#1f63c4"), metalness: 0, roughness: 0.48, clearcoat: 0.25, side: THREE.DoubleSide, name: "LDPE" }));
    mesh.position.z = -acc.wall - 0.3;
    mesh.name = "Copertura";
  } else if (acc.kind === "shim") {
    // lamierino: stessa sagoma e stessi fori della flangia, sottile (spessore solo indicativo)
    const thin = Math.max(0.5, Math.min(1, Math.max(w, h) * 0.012));
    const shimGeo = flangeGeometry({ ...def, style: "plain", C: thin }, size.s.a, size.s.b);
    mesh = new THREE.Mesh(shimGeo.plate, new THREE.MeshPhysicalMaterial({ color: new THREE.Color("#c9cdd1"), metalness: 1, roughness: 0.24, side: THREE.DoubleSide, name: "Acciaio" }));
    mesh.position.z = -thin - 0.3;
    mesh.name = "Shim";
  } else {
    const pts = rectPoints(acc.w, acc.h, Math.min(acc.w, acc.h) * 0.17, 6).map(([x, y]) => new V3(x, y, 0));
    mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, "centripetal"), 120, acc.section / 2, 10, true), mats.rubber);
    mesh.position.z = -acc.section / 2;
    mesh.name = "Guarnizione";
  }
  mesh.castShadow = true;
  mesh.userData.axis = new V3(0, 0, -1);
  mesh.userData.dist = Math.max(w, h) * 0.9 + 6;
  mesh.userData.rest = 0.5;
  mesh.userData.kind = "accessory";
  group.add(mesh);
  let triangles = 0;
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const g = o.geometry as THREE.BufferGeometry;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  });
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const origin: Frame = { p: new V3(0, 0, 0), t: new V3(0, 0, 1), u: new V3(1, 0, 0), v: new V3(0, 1, 0) };
  return { group, triangles: Math.round(triangles), ends: [origin, origin], size, total: 0, flanges: [def, def], box, mid: origin, cutaway: null, cutAsked: false };
}

export function buildPart(spec: PartSpec, opts: BuildOptions = {}): PartInfo {
  if (opts.accessory && opts.accessory.kind !== "coax") return buildAccessory(spec, opts.accessory);
  const coax = opts.accessory?.kind === "coax";
  const size = sizeOf(spec);
  const mats = materials(spec);
  const segs = pathFor(spec);
  const { total, at } = sampler(segs);
  // transizione: la flangia 2 è della seconda misura
  const wr2 = spec.type === "transition" && spec.wr2 && SIZE_BY_WR.has(spec.wr2) ? spec.wr2 : spec.wr;
  const s2 = SIZE_BY_WR.get(wr2)!;
  const defs: [FlangeDef, FlangeDef] = [flangeFor(spec, spec.f1), flangeFor(spec, spec.type === "termination" ? spec.f1 : spec.f2, wr2)];
  const from = Math.min(defs[0].C, total / 3);
  const to = Math.max(total - defs[1].C, (2 * total) / 3);
  const group = new THREE.Group();
  group.name = "Tecnolambro";
  const k = 3;
  const M = 4 * (k + 1);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, name: string) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = true;
    group.add(m);
    return m;
  };

  // distanze di campionamento: confini dei segmenti + passo di ogni segmento
  const ds: number[] = [];
  let acc = 0;
  for (const g of segs) {
    const n = Math.max(1, Math.ceil(g.len / g.step));
    for (let i = 0; i < n; i++) ds.push(acc + (g.len * i) / n);
    acc += g.len;
  }
  ds.push(total);
  const between = (d0: number, d1: number) => [d0, ...ds.filter((d) => d > d0 && d < d1), d1];
  const bodyD = between(from, to);
  const bodyLen = to - from;
  const flexible = isFlexible(spec.type);
  const ringAt = (d: number, p: Profile) => rectPoints(p.w, p.h, p.r, k).map((q) => onFrame(at(d), q));
  /** Testata del tubo: corona piana tra il profilo esterno e la cavità (si vede quando le flange si staccano). */
  const endCap = (d: number, outer: Profile, inner: Profile) => add(ribbon(ringAt(d, outer), ringAt(d, inner), true), mats.flange, "Testata");

  /*
   * SPACCATO (05/12/2026, richiesta del titolare: nella vista esplosa deve essere evidente cosa c'è DENTRO).
   * A metà del corpo, per un tratto, si staccano le due pareti rivolte a chi guarda (quella in alto e quella
   * di fianco): si sollevano come un coperchio e lasciano vedere la cavità con il suo trattamento interno e
   * lo spessore di parete (metallo base); il coperchio mostra il trattamento esterno. Il pezzo intero e quello
   * spaccato convivono nel gruppo (userData.cut = "full" | "open"): il viewer mostra l'uno o l'altro.
   * Con il pressurizzatore e la transizione guida-cavo la finestra si sposta verso la flangia 1, lontano
   * dall'ingresso dell'aria e dal connettore.
   */
  const offCentre = spec.type === "pressure" || coax;
  const cutOn = Boolean(opts.cutaway) && bodyLen > 8;
  const winMid = from + bodyLen * (offCentre ? 0.21 : 0.5);
  const winLen = bodyLen * (offCentre ? 0.26 : 0.46);
  const w0 = winMid - winLen / 2;
  const w1 = winMid + winLen / 2;
  const lid = new THREE.Group();
  const cutInfo: { v: PartInfo["cutaway"] } = { v: null };
  const mark = <T extends THREE.Object3D>(o: T, cut: "full" | "open") => {
    o.userData.cut = cut;
    if (cut === "open") o.visible = false;
    return o;
  };
  type Wall = { ds: number[]; prof: (d: number) => Profile; mat: THREE.Material; name: string; inward: boolean; v?: (d: number) => number };
  /** Tubo = parete esterna + parete interna (la cavità). Con lo spaccato, anche la versione aperta. */
  const tube = (outer: Wall, inner: Wall) => {
    const wall = (w: Wall, ds: number[]) => sweep(at, ds.map((d) => ({ d, ...w.prof(d) })), k, w.inward, w.v);
    const full = [outer, inner].map((w) => add(wall(w, w.ds), w.mat, w.name));
    if (!cutOn) return;
    full.forEach((m) => mark(m, "full"));
    // nella finestra le due pareti usano gli stessi passi: i bordi del taglio combaciano
    const inside = [w0, ...[...new Set([...outer.ds, ...inner.ds])].filter((d) => d > w0 + 1e-3 && d < w1 - 1e-3).sort((a, b) => a - b), w1];
    for (const w of [outer, inner]) {
      const before = [...w.ds.filter((d) => d < w0 - 1e-3), w0];
      const after = [w1, ...w.ds.filter((d) => d > w1 + 1e-3)];
      if (before.length > 1) mark(add(wall(w, before), w.mat, w.name), "open");
      if (after.length > 1) mark(add(wall(w, after), w.mat, w.name), "open");
      const vs = w.v ? inside.map(w.v) : undefined;
      mark(add(sweepOpen(inside.map((d) => quarterPoints(at, d, w.prof(d), k, "main")), vs), w.mat, w.name), "open");
      const piece = new THREE.Mesh(sweepOpen(inside.map((d) => quarterPoints(at, d, w.prof(d), k, "lid")), vs), w.mat);
      piece.castShadow = true;
      lid.add(piece);
    }
    // sezioni di taglio: i due bordi lunghi e le due testate del coperchio (sul corpo e sul coperchio)
    const rowsO = inside.map((d) => quarterPoints(at, d, outer.prof(d), k, "lid"));
    const rowsI = inside.map((d) => quarterPoints(at, d, inner.prof(d), k, "lid"));
    const end = rowsO[0].length - 1;
    const faces = [
      ribbon(rowsO.map((r) => r[0]), rowsI.map((r) => r[0])),
      ribbon(rowsO.map((r) => r[end]), rowsI.map((r) => r[end])),
      ribbon(rowsO[0], rowsI[0]),
      ribbon(rowsO[rowsO.length - 1], rowsI[rowsI.length - 1]),
    ];
    for (const geo of faces) {
      mark(add(geo, mats.cut, "Sezione"), "open");
      lid.add(new THREE.Mesh(geo, mats.cut));
    }
    cutInfo.v = { frame: at(winMid), inner: inner.prof(winMid), outer: outer.prof(winMid) };
  };

  if (flexible) {
    const f = size.flex;
    // corrugazioni vere, passo P della tabella TLFX: creste larghe e gole strette per la twistabile
    // (nastro aggraffato), onda morbida per la seamless (soffietto senza saldature)
    const sharp = spec.type === "twistable" ? 0.55 : 1;
    const pitches = bodyLen / f.P;
    const perPitch = Math.max(2, Math.min(6, Math.floor((TRIANGLE_BUDGET * 0.66) / (2 * M) / Math.max(1, pitches))));
    const ringsCount = Math.round(pitches * perPitch) + 1;
    const vOf = (d: number) => (d - from) / bodyLen;
    // cavità interna: sezione rettangolare a × b dentro le gole della corrugazione, con il suo trattamento
    // (il passo delle corrugazioni si legge come rilievo, senza altri triangoli)
    const bore: Profile = { w: Math.min(size.s.a, f.C - 0.6), h: Math.min(size.s.b, f.D - 0.6), r: Math.min(f.r, 0.8) };
    const boreMat = mats.inner.clone();
    boreMat.bumpMap = corrugationBump(pitches);
    boreMat.bumpScale = 1.4;
    const inner: Wall = { ds: bodyD, prof: () => bore, mat: boreMat, name: "Guida interno", inward: true, v: vOf };
    if (ringsCount * M * 2 <= TRIANGLE_BUDGET * 0.7 && perPitch >= 2) {
      const corrugation = (d: number): Profile => {
        const s = Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * (d - from)) / f.P), sharp);
        return { w: f.C + (f.A - f.C) * s, h: f.D + (f.B - f.D) * s, r: f.r + (f.R - f.r) * s };
      };
      const ds = Array.from({ length: ringsCount }, (_, i) => from + (bodyLen * i) / (ringsCount - 1));
      tube({ ds, prof: corrugation, mat: mats.body, name: "Guida corrugata", inward: false }, inner);
    } else {
      // troppo lunga per la corrugazione in geometria: tubo liscio con rilievo a righe
      const mid: Profile = { w: (f.A + f.C) / 2, h: (f.B + f.D) / 2, r: (f.R + f.r) / 2 };
      const m = mats.body.clone();
      m.bumpMap = corrugationBump(pitches);
      m.bumpScale = 2;
      tube({ ds: bodyD, prof: () => mid, mat: m, name: "Guida corrugata", inward: false, v: vOf }, inner);
    }
    // manicotti di attacco alle flange
    const collarLen = Math.min(f.B * 0.9, 12, (to - from) / 6);
    const sleeve = { w: f.A + 1.6, h: f.B + 1.6, r: f.R + 0.8 };
    const neck = { w: f.A, h: f.B, r: f.R };
    endCap(from, sleeve, bore);
    endCap(to, sleeve, bore);
    add(sweep(at, [{ d: from, ...sleeve }, { d: from + collarLen, ...sleeve }, { d: from + collarLen + 0.8, ...neck }], k), mats.collar, "Manicotto 1");
    add(sweep(at, [{ d: to - collarLen - 0.8, ...neck }, { d: to - collarLen, ...sleeve }, { d: to, ...sleeve }], k), mats.collar, "Manicotto 2");
    // guaina in gomma tra i due manicotti
    if (spec.jacket || opts.ghostJacket) {
      const j = { w: f.A + 2.6, h: f.B + 2.6, r: f.R + 1.3 };
      const mat = mats.jacket;
      const ghost = !spec.jacket;
      if (ghost) {
        mat.transparent = true;
        mat.opacity = 0;
        mat.depthWrite = false;
      }
      const mesh = add(sweep(at, between(from + collarLen * 0.5, to - collarLen * 0.5).map((d) => ({ d, ...j })), k), mat, "Guaina");
      mesh.userData.axis = new V3(0, 1, 0);
      mesh.userData.dist = f.B * 2 + 14;
      mesh.userData.kind = "jacket";
      mesh.userData.ghost = ghost;
      if (ghost) {
        mesh.visible = false;
        mesh.castShadow = false;
      }
    }
  } else {
    // guida rigida: parete esterna (trattamento esterno) e cavità a × b con le proporzioni reali
    // (trattamento interno); tra le due lo spessore di parete
    const outer: Profile = { w: size.rigid.w, h: size.rigid.h, r: 0.6 };
    const inner: Profile = { w: size.s.a, h: size.s.b, r: 0.2 };
    let ds = bodyD;
    let outerAt: (d: number) => Profile = () => outer;
    let innerAt: (d: number) => Profile = () => inner;
    if (wr2 !== spec.wr) {
      // transizione: la sezione passa da a × b della misura 1 a quella della misura 2 nel tratto centrale
      const o2 = rigidOuter(s2);
      const mix = (d: number) => THREE.MathUtils.smoothstep(d, from + bodyLen * 0.15, to - bodyLen * 0.15);
      const lerp = (x: number, y: number, d: number) => x + (y - x) * mix(d);
      ds = bodyD.flatMap((d, i, all) => (i ? [(all[i - 1] + d) / 2, d] : [d]));
      outerAt = (d) => ({ w: lerp(outer.w, o2.w, d), h: lerp(outer.h, o2.h, d), r: 0.6 });
      innerAt = (d) => ({ w: lerp(inner.w, s2.a, d), h: lerp(inner.h, s2.b, d), r: 0.2 });
    }
    tube({ ds, prof: outerAt, mat: mats.body, name: "Guida", inward: false }, { ds, prof: innerAt, mat: mats.inner, name: "Guida interno", inward: true });
    endCap(from, outerAt(from), innerAt(from));
    endCap(to, outerAt(to), innerAt(to));
  }
  if (cutInfo.v) {
    // il coperchio si solleva (verso l'alto e un poco verso chi guarda) insieme alle flange
    const mf = at(winMid);
    lid.name = "Spaccato";
    lid.traverse((o) => {
      o.userData.cut = "open";
    });
    lid.visible = false;
    lid.userData.axis = mf.v.clone().addScaledVector(mf.u, 0.35).normalize();
    lid.userData.dist = size.outerH * (flexible ? 1.1 : 1.15) + (flexible ? 6 : 8);
    lid.userData.kind = "lid";
    group.add(lid);
  }

  // flange alle due estremità, con la faccia di accoppiamento sul fondo del percorso
  const startF = at(0);
  const endF = at(total);
  const geos = new Map<string, ReturnType<typeof flangeGeometry>>();
  const LOCAL = (d: number): Frame => ({ p: new V3(0, 0, d), t: new V3(0, 0, 1), u: new V3(1, 0, 0), v: new V3(0, 1, 0) });
  const flangeGroup = (def: FlangeDef, frame: Frame, outward: boolean, name: string, a = size.s.a, b = size.s.b) => {
    const geo = geos.get(def.id) ?? flangeGeometry(def, a, b);
    geos.set(def.id, geo);
    const g = new THREE.Group();
    g.name = name;
    const plate = new THREE.Mesh(geo.plate, mats.plateMat);
    plate.castShadow = true;
    g.add(plate);
    // il foro della flangia è cavità: prende il trattamento interno (una pelle appena dentro il foro)
    const inset = Math.max(0.08, a * 0.006);
    const liner = new THREE.Mesh(sweep(LOCAL, [0.02, def.C].map((d) => ({ d, w: a - 2 * inset, h: b - 2 * inset, r: 0.2 })), k, true), mats.inner);
    liner.name = "Foro interno";
    g.add(liner);
    if (geo.seal) {
      const seal = new THREE.Mesh(geo.seal, mats.rubber);
      seal.name = "O-ring";
      g.add(seal);
    }
    g.applyMatrix4(frameMatrix(frame, outward));
    const { w, h } = flangeOutline(def);
    g.userData.axis = outward ? frame.t.clone() : frame.t.clone().negate();
    g.userData.dist = Math.max(w, h) * 0.75 + 7;
    g.userData.kind = "flange";
    group.add(g);
  };
  flangeGroup(defs[0], startF, false, "Flangia 1");
  if (spec.type === "termination") {
    // terminazione: lato 2 chiuso da un fondello (il carico è all'interno)
    const capT = Math.max(2, size.flangeT * 0.5);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(size.rigid.w + 1.2, size.rigid.h + 1.2, capT), mats.body);
    cap.applyMatrix4(frameMatrix(at(Math.max(0, total - capT / 2)), true));
    cap.name = "Fondello";
    cap.castShadow = true;
    group.add(cap);
  } else {
    if (wr2 !== spec.wr) {
      const geo = flangeGeometry(defs[1], s2.a, s2.b);
      geos.set(defs[1].id, geo);
    }
    flangeGroup(defs[1], endF, true, "Flangia 2", s2.a, s2.b);
  }
  if (coax) {
    // connettore coassiale sul lato largo, verso il fondo chiuso: base quadrata, corpo filettato e foro del contatto
    const m = at(total * 0.62);
    const side = Math.min(25, size.rigid.w * 1.1, total * 0.5);
    const r = side * 0.32;
    const baseT = Math.max(2, side * 0.12);
    const hgt = side * 0.7;
    const conn = new THREE.Group();
    conn.name = "Connettore";
    const base = new THREE.Mesh(new THREE.BoxGeometry(side, baseT, side), mats.flange);
    base.position.y = baseT / 2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hgt, 32), mats.flange);
    barrel.position.y = baseT + hgt / 2;
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.6, 24), mats.rubber);
    bore.position.y = baseT + hgt + 0.05;
    for (const part of [base, barrel]) part.castShadow = true;
    conn.add(base, barrel, bore);
    conn.position.copy(m.p).addScaledVector(m.v, size.rigid.h / 2);
    conn.quaternion.setFromUnitVectors(new V3(0, 1, 0), m.v.clone().normalize());
    conn.userData.axis = m.v.clone().normalize();
    conn.userData.dist = side * 0.9 + 6;
    conn.userData.kind = "accessory";
    conn.userData.tagAbove = true;
    group.add(conn);
  }
  if (spec.type === "pressure") {
    // ingresso dell'aria a metà del tronchetto
    const m = at(total / 2);
    const r = Math.max(2.5, Math.min(6, size.rigid.h * 0.22));
    const hgt = size.rigid.h * 0.5 + r * 2.4;
    const inlet = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hgt, 24), mats.flange);
    inlet.position.copy(m.p).addScaledVector(m.v, hgt / 2);
    inlet.quaternion.setFromUnitVectors(new V3(0, 1, 0), m.v.clone().normalize());
    inlet.name = "Ingresso aria";
    inlet.castShadow = true;
    group.add(inlet);
  }

  // i triangoli dello spaccato non contano: si disegnano AL POSTO del corpo intero, mai insieme
  let triangles = 0;
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && o.userData.cut !== "open") {
      const g = o.geometry as THREE.BufferGeometry;
      triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
  });
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && !o.userData.ghost) box.expandByObject(o);
  });
  return { group, triangles: Math.round(triangles), ends: [startF, endF], size, total, flanges: defs, box, mid: at(total / 2), cutaway: cutInfo.v, cutAsked: Boolean(opts.cutaway) };
}

export function disposeGroup(group: THREE.Object3D) {
  const seen = new Set<unknown>();
  group.traverse((o) => {
    if (o instanceof THREE.Line) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
      return;
    }
    if (!(o instanceof THREE.Mesh)) return;
    if (!seen.has(o.geometry)) {
      (o.geometry as THREE.BufferGeometry).dispose();
      seen.add(o.geometry);
    }
    // le piastre delle flange verniciate hanno due materiali (faccia e contorno)
    for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as THREE.MeshStandardMaterial[]) {
      if (seen.has(m)) continue;
      m.bumpMap?.dispose();
      m.dispose();
      seen.add(m);
    }
  });
}

/* ------------------------------------------------------------------ viewer */

export type ViewPreset = "iso" | "front" | "side";
export type ViewFocus = "all" | "f1" | "f2";
/** Testi delle etichette ancorate al modello (già tradotti). */
export type ViewerLabels = {
  flange1: string;
  flange2: string;
  f1: string;
  f2: string;
  body?: string;
  jacket?: string;
  /** legenda della vista esplosa: «Trattamento interno» / «Trattamento esterno» con il nome del trattamento scelto */
  inside?: { title: string; name: string };
  outside?: { title: string; name: string };
  /** nome e codice dell'accessorio */
  accessory?: string;
  accessoryCode?: string;
};
export type ViewerOptions = {
  /** ruota da solo e riparte qualche secondo dopo l'ultimo tocco */
  autoRotate?: boolean;
  /** ombra morbida a terra */
  shadow?: boolean;
  labels?: ViewerLabels;
};
export type Viewer = {
  setSpec: (spec: PartSpec, labels?: ViewerLabels, accessory?: Accessory | null) => void;
  setView: (v: ViewPreset) => void;
  setExploded: (on: boolean) => void;
  /** inquadra tutto il pezzo oppure una flangia da vicino */
  setFocus: (f: ViewFocus) => void;
  /** immagine PNG della vista corrente */
  snapshot: () => string;
  triangles: () => number;
  dispose: () => void;
};

/** Studio fotografico per i riflessi: stanza grigia con softbox in alto, due strisce laterali e una luce di taglio. */
function studioScene(): THREE.Scene {
  const s = new THREE.Scene();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const panel = (color: number, intensity: number, pos: [number, number, number], scale: [number, number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ color });
    mat.color.multiplyScalar(intensity);
    const m = new THREE.Mesh(box, mat);
    m.position.set(...pos);
    m.scale.set(...scale);
    s.add(m);
  };
  const walls = new THREE.MeshBasicMaterial({ color: 0x8f98a3, side: THREE.BackSide });
  walls.color.multiplyScalar(0.3);
  const room = new THREE.Mesh(box, walls);
  room.scale.set(44, 26, 44);
  room.position.y = 9;
  s.add(room);
  panel(0xffffff, 0.5, [0, -3.9, 0], [44, 0.1, 44]); // pavimento
  panel(0xffffff, 15, [0, 15, 1], [18, 0.2, 11]); // softbox in alto
  panel(0xffffff, 10, [-15, 6, 5], [0.2, 10, 5]); // striscia sinistra
  panel(0xfff1dd, 8, [15, 5, -3], [0.2, 8, 9]); // striscia destra, calda
  panel(0xdce8ff, 7, [0, 6, -17], [15, 5, 0.2]); // controluce freddo
  panel(0xffffff, 5, [5, 3, 17], [6, 3, 0.2]); // schiarita frontale
  return s;
}

export async function mountViewer(container: HTMLElement, spec: PartSpec, opts: ViewerOptions = {}): Promise<Viewer> {
  const [{ OrbitControls }, { CSS2DRenderer, CSS2DObject }] = await Promise.all([
    import("three/examples/jsm/controls/OrbitControls.js"),
    import("three/examples/jsm/renderers/CSS2DRenderer.js"),
  ]);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  // 02/12/2026 (blocchi): niente controlli sincroni sugli shader (vedi il primo fotogramma più sotto)
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const shadows = opts.shadow !== false;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  container.appendChild(renderer.domElement);
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  container.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = studioScene();
  // 02/12/2026 (blocchi): shader dell'ambiente compilati in parallelo prima di generarlo
  const env = await ambienteSenzaBlocchi(renderer, studio, 0.03);
  scene.environment = env.texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.castShadow = shadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 7;
  key.shadow.blurSamples = 14;
  key.shadow.bias = -0.0004;
  scene.add(key, key.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.24 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.visible = shadows;
  scene.add(ground);

  const accent = new THREE.Color(getComputedStyle(container).getPropertyValue("--c-accent").trim() || "#0066cc");
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 50000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  // la rotella e il pinch scorrono la pagina (niente zoom); il trascinamento in orizzontale ruota
  // il modello, quello in verticale su touch scorre la pagina (OrbitControls metterebbe touch-action: none)
  controls.enableZoom = false;
  renderer.domElement.style.touchAction = "pan-y";
  controls.autoRotateSpeed = 0.9;
  controls.maxPolarAngle = Math.PI * 0.495;

  let current: PartInfo | null = null;
  let currentSpec = spec;
  let labels = opts.labels;
  let accessory: Accessory | null = null;
  let exploded = 0;
  let explodedTarget = 0;
  let focus: ViewFocus = "all";
  let view: ViewPreset = "iso";
  let touching = false;
  let resumeTimer = 0;
  let onScreen = true;
  let lastRadius = 0;
  /** oggetti che si spostano nell'esploso: flange, guaina e le loro etichette */
  let movers: THREE.Object3D[] = [];
  let explodedTags: HTMLElement[] = [];
  /** linee di richiamo che compaiono solo nella vista esplosa */
  let explodedLines: THREE.Line[] = [];
  /** corpo intero e corpo spaccato: se ne vede uno solo (vedi buildPart, SPACCATO) */
  let cutParts: THREE.Object3D[] = [];
  /** etichette FLANGIA 1 / FLANGIA 2 da ridisegnare nella foto del datasheet (le CSS2D non sono nel canvas) */
  let snapTags: { obj: THREE.Object3D; title: string; code: string }[] = [];
  const camAnim = { from: new V3(), to: new V3(), tFrom: new V3(), tTo: new V3(), start: 0, ms: 600, active: false };

  /* ---------------------------------------------------------- inquadrature */
  const world = (p: THREE.Vector3) => p.clone().add(current!.group.position);
  const hfov = () => 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
  const poseAll = () => {
    const box = current!.box.clone().translate(current!.group.position);
    const c = box.getCenter(new V3());
    const sz = box.getSize(new V3());
    const spread = explodedTarget ? Math.max(...movers.map((m) => (m.userData.kind === "flange" ? (m.userData.dist as number) : 0)), 0) : 0;
    const rxz = Math.hypot(sz.x, sz.z) / 2 + spread;
    const hy = sz.y / 2 + (explodedTarget ? Math.max(...movers.map((m) => (m.userData.kind === "jacket" || m.userData.kind === "lid" ? (m.userData.dist as number) : 0)), 0) : 0);
    const vf = THREE.MathUtils.degToRad(camera.fov / 2);
    const elev = view === "iso" ? 0.36 : 0.06;
    const dist = Math.max(rxz / Math.tan(hfov() / 2), (hy * 1.5 + rxz * Math.sin(elev)) / Math.tan(vf)) * (labels ? 1.22 : 1.08) + rxz * 0.18;
    const az = view === "front" ? -Math.PI / 2 : view === "side" ? 0 : accessory ? -1.05 : -0.62;
    const dir = new V3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev));
    return { pos: c.clone().addScaledVector(dir, dist), target: c, dist, radius: rxz };
  };
  const poseFlange = (i: 0 | 1) => {
    const fr = current!.ends[i];
    const def = current!.flanges[i];
    const out = i === 0 ? fr.t.clone().negate() : fr.t.clone();
    const mover = movers.find((m) => m.userData.kind === "flange" && m.name === (i === 0 ? "Flangia 1" : "Flangia 2"));
    const shift = mover ? (mover.userData.dist as number) * explodedTarget : 0;
    const c = world(fr.p).addScaledVector(out, shift);
    const { w, h } = flangeOutline(def);
    const sizeMm = Math.max(w, h);
    // 29/11/2026: la camera resta sempre di 3/4 e poco sopra l'orizzonte. Prima, con la flangia rivolta
    // in alto (curva piano E), guardava quasi dall'alto: il tratto verticale finiva dietro la flangia e
    // la flangia sembrava sospesa nel vuoto sopra il pezzo.
    const vertical = Math.abs(out.y) > 0.7;
    const hor = vertical ? new V3(Math.cos(-0.62), 0, Math.sin(-0.62)) : out.clone().setY(0).normalize();
    const side = new V3(-hor.z, 0, hor.x);
    const dir = hor.clone().addScaledVector(side, 0.55).normalize().multiplyScalar(Math.cos(0.42)).setY(Math.sin(0.42)).normalize();
    // con la flangia in alto si inquadra anche il tratto che la regge (più indietro e mirando più in basso)
    const fit = ((sizeMm * 2.35) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / Math.min(1, camera.aspect)) * (vertical ? 1.45 : 1);
    const target = vertical ? c.clone().addScaledVector(out, -sizeMm * 0.55) : c.clone().add(new V3(0, sizeMm * 0.3, 0));
    return { pos: target.clone().addScaledVector(dir, fit), target, dist: fit, radius: sizeMm };
  };
  const placeCamera = (instant: boolean, ms = 600) => {
    if (!current) return;
    const all = poseAll();
    const p = focus === "all" ? all : poseFlange(focus === "f1" ? 0 : 1);
    camera.near = Math.max(0.2, p.dist / 300);
    camera.far = all.dist * 30;
    camera.updateProjectionMatrix();
    controls.minDistance = Math.max(8, Math.max(...current.flanges.map((d) => flangeOutline(d).w)) * 0.7);
    controls.maxDistance = all.dist * 2.6;
    if (instant || reduced) {
      camera.position.copy(p.pos);
      controls.target.copy(p.target);
      controls.update();
      camAnim.active = false;
      return;
    }
    Object.assign(camAnim, { from: camera.position.clone(), to: p.pos, tFrom: controls.target.clone(), tTo: p.target, start: performance.now(), ms, active: true });
  };

  /* ------------------------------------------- etichette (mai quote o misure) */
  const line = (pts: THREE.Vector3[], opacity = 1) =>
    new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: accent, transparent: opacity < 1, opacity }));
  const tag = (title: string, code: string, cls = "") => {
    const el = document.createElement("div");
    el.className = `p3d-tag ${cls}`.trim();
    const b = document.createElement("b");
    b.textContent = title;
    el.append(b);
    if (code) {
      const c = document.createElement("span");
      c.textContent = code;
      el.append(c);
    }
    return el;
  };
  const decorate = () => {
    if (!current) return;
    const info = current;
    movers = info.group.children.filter((c) => c.userData.axis);
    cutParts = info.group.children.filter((c) => c.userData.cut);
    explodedTags = [];
    explodedLines = [];
    snapTags = [];
    if (labels) {
      // FLANGIA 1 / FLANGIA 2 con la sigla scelta, ancorate sopra ogni flangia
      ([0, 1] as const).forEach((i) => {
        const fr = info.ends[i];
        const def = info.flanges[i];
        const flange = info.group.children.find((c) => c.name === (i === 0 ? "Flangia 1" : "Flangia 2"));
        if (!flange) return;
        const fb = new THREE.Box3().setFromObject(flange);
        const inward = i === 0 ? fr.t.clone() : fr.t.clone().negate();
        const c = fr.p.clone().addScaledVector(inward, def.C / 2);
        const c0 = c.clone();
        const top = fb.max.y - info.group.position.y;
        const stem = Math.max(7, (fb.max.y - fb.min.y) * 0.42);
        // flange vicine (spessori, pezzi corti): le due etichette si spostano verso l'esterno
        const gap = info.ends[0].p.distanceTo(info.ends[1].p);
        const near = gap < 60 ? (60 - gap) / 2 + 8 : 0;
        if (near) c.addScaledVector(inward, -near);
        const anchor = new THREE.Group();
        anchor.userData = { axis: flange.userData.axis ?? new V3(), dist: flange.userData.dist ?? 0, kind: "tag" };
        anchor.add(line([new V3(c0.x, top + 0.6, c0.z), new V3(c.x, top + stem, c.z)]));
        const obj = new CSS2DObject(tag(i === 0 ? labels!.flange1 : labels!.flange2, i === 0 ? labels!.f1 : labels!.f2));
        snapTags.push({ obj, title: i === 0 ? labels!.flange1 : labels!.flange2, code: i === 0 ? labels!.f1 : labels!.f2 });
        obj.center.set(0.5, 1);
        obj.position.set(c.x, top + stem, c.z);
        anchor.add(obj);
        info.group.add(anchor);
        movers.push(anchor);
      });
      // accessorio (copertura o guarnizione): etichetta con il codice, sempre visibile
      const accMesh = info.group.children.find((c) => c.userData.kind === "accessory");
      if (accMesh && labels.accessory) {
        const ab = new THREE.Box3().setFromObject(accMesh);
        const obj = new CSS2DObject(tag(labels.accessory, labels.accessoryCode ?? ""));
        const above = Boolean(accMesh.userData.tagAbove);
        obj.center.set(0.5, above ? 1 : 0);
        obj.position.set(accMesh.position.x, above ? ab.max.y - info.group.position.y + 4 : ab.min.y - info.group.position.y - 4, accMesh.position.z);
        const anchor = new THREE.Group();
        anchor.userData = { axis: accMesh.userData.axis, dist: accMesh.userData.dist, rest: accMesh.userData.rest, kind: "tag" };
        anchor.add(obj);
        info.group.add(anchor);
        movers.push(anchor);
      }
      // vista esplosa: legenda dei trattamenti sotto il corpo, con il richiamo che entra nella cavità
      // («Trattamento interno: …» è quello che si vede DENTRO lo spaccato, mai fuori)
      if (labels.inside && !accessory) {
        const colors = treatmentColors(currentSpec);
        const el = document.createElement("div");
        el.className = "p3d-tag p3d-tag-part p3d-tag-treat";
        el.dataset.treatmentTag = "";
        const row = (zone: "in" | "out", text: { title: string; name: string }, color: string) => {
          const p = document.createElement("p");
          p.dataset.zone = zone;
          const sw = document.createElement("i");
          sw.style.background = color;
          const b = document.createElement("b");
          b.textContent = `${text.title}:`;
          const name = document.createElement("span");
          name.textContent = text.name;
          p.append(sw, b, name);
          return p;
        };
        el.append(row("in", labels.inside, colors.inside));
        if (labels.outside) el.append(row("out", labels.outside, colors.outside));
        const cw = info.cutaway;
        const obj = new CSS2DObject(el);
        obj.center.set(0.5, 0);
        // sotto il punto dello spaccato, più in basso del pezzo intero (flange comprese): non copre mai il corpo
        const from = (cw?.frame ?? info.mid).p;
        obj.position.set(from.x, Math.min(from.y - info.size.outerH * 0.5 - Math.max(16, info.size.outerH * 1.1), info.box.min.y - 4), from.z);
        info.group.add(obj);
        explodedTags.push(el);
        if (cw) {
          // punto sul fondo della cavità, dalla parte che lo spaccato lascia vedere
          const inside = cw.frame.p.clone().addScaledVector(cw.frame.u, -cw.inner.w * 0.12).addScaledVector(cw.frame.v, -cw.inner.h / 2);
          const leader = line([inside, obj.position.clone()]);
          const lm = leader.material as THREE.LineBasicMaterial;
          lm.depthTest = false;
          lm.transparent = true;
          lm.opacity = 0;
          leader.renderOrder = 5;
          info.group.add(leader);
          explodedLines.push(leader);
          const dot = document.createElement("div");
          dot.className = "p3d-dot";
          const dotObj = new CSS2DObject(dot);
          dotObj.position.copy(inside);
          info.group.add(dotObj);
          explodedTags.push(dot);
        }
      } else if (labels.body && !accessory) {
        const el = tag(labels.body, "", "p3d-tag-part");
        const obj = new CSS2DObject(el);
        obj.center.set(0.5, 0);
        obj.position.copy(info.mid.p).add(new V3(0, -info.size.outerH * 0.9 - 3, 0));
        info.group.add(obj);
        explodedTags.push(el);
      }
      const jacket = info.group.children.find((c) => c.userData.kind === "jacket");
      if (jacket && labels.jacket) {
        const el = tag(labels.jacket, "", "p3d-tag-part");
        const obj = new CSS2DObject(el);
        obj.center.set(0.5, 1);
        obj.position.copy(info.mid.p).add(new V3(0, info.size.outerH * 0.9 + 3, 0));
        const anchor = new THREE.Group();
        anchor.userData = { axis: jacket.userData.axis, dist: jacket.userData.dist, kind: "tag" };
        anchor.add(obj);
        info.group.add(anchor);
        movers.push(anchor);
        explodedTags.push(el);
      }
    }
    applyExplode();
  };
  /** Toglie dal DOM le etichette di un pezzo che esce di scena. */
  const removeTags = (g: THREE.Object3D) => g.traverse((o) => o instanceof CSS2DObject && o.element.remove());

  const applyExplode = () => {
    if (!current) return;
    for (const m of movers) {
      if (!m.userData.base) m.userData.base = m.position.clone();
      const rest = (m.userData.rest as number | undefined) ?? 0;
      const k = Math.min(1.2, rest + exploded * (1 - rest) + ((m.userData.pop as number | undefined) ?? 0));
      m.position.copy((m.userData.base as THREE.Vector3).clone().addScaledVector(m.userData.axis as THREE.Vector3, (m.userData.dist as number) * k));
      if (m.userData.ghost && m instanceof THREE.Mesh) {
        m.visible = exploded > 0.02;
        (m.material as THREE.Material).opacity = Math.min(0.55, exploded * 0.55);
      }
    }
    const shown = Math.max(0, Math.min(1, exploded * 2 - 0.6));
    for (const el of explodedTags) el.style.opacity = String(shown);
    for (const l of explodedLines) {
      l.visible = shown > 0;
      (l.material as THREE.LineBasicMaterial).opacity = shown;
    }
    // corpo intero finché il pezzo è montato, corpo spaccato appena le parti si staccano
    const open = exploded > 0.02;
    for (const o of cutParts) o.visible = o.userData.cut === "open" ? open : !open;
  };

  /* -------------------------------------------------------------- ciclo */
  // nella vista esplosa il pezzo sta fermo, con lo spaccato rivolto a chi guarda (si gira sempre con mouse e dito)
  const rotating = () => Boolean(opts.autoRotate) && !reduced && !touching && focus === "all" && explodedTarget === 0 && onScreen && !document.hidden && !camAnim.active;
  let frame = 0;
  let last = performance.now();
  /** falso finché gli shader non sono compilati: prima non si disegna */
  let pronto = false;
  const tick = () => {
    if (!pronto) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      controls.autoRotate = rotating();
      let busy = controls.update(dt) || controls.autoRotate;
      if (camAnim.active) {
        const p = Math.min(1, (now - camAnim.start) / camAnim.ms);
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        camera.position.lerpVectors(camAnim.from, camAnim.to, e);
        controls.target.lerpVectors(camAnim.tFrom, camAnim.tTo, e);
        camera.lookAt(controls.target);
        if (p >= 1) camAnim.active = false;
        busy = true;
      }
      let moving = false;
      if (Math.abs(exploded - explodedTarget) > 0.001) {
        exploded += (explodedTarget - exploded) * Math.min(1, dt * 7);
        if (Math.abs(exploded - explodedTarget) < 0.004) exploded = explodedTarget;
        moving = true;
      }
      for (const m of movers) {
        const pop = m.userData.pop as number | undefined;
        if (pop) {
          m.userData.pop = pop < 0.004 ? 0 : pop * Math.max(0, 1 - dt * 6);
          moving = true;
        }
      }
      if (moving) {
        applyExplode();
        busy = true;
      }
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
      if (busy) tick();
    });
  };

  const stage = () => {
    if (!current) return;
    // pezzo appoggiato a terra e centrato; luce e ombra dimensionate sul pezzo
    const c = current.box.getCenter(new V3());
    current.group.position.set(-c.x, -current.box.min.y, -c.z);
    current.group.updateMatrixWorld(true);
    const sz = current.box.getSize(new V3());
    const r = Math.max(sz.length() / 2, 30);
    key.position.set(r * 0.5, r * 2.2 + sz.y, r * 0.8);
    key.target.position.set(0, sz.y / 2, 0);
    const cam = key.shadow.camera;
    cam.left = cam.bottom = -r * 1.5;
    cam.right = cam.top = r * 1.5;
    cam.near = r * 0.2;
    cam.far = r * 6;
    cam.updateProjectionMatrix();
    ground.scale.setScalar(r * 12);
  };

  // lo spaccato si costruisce solo quando serve: alla prima vista esplosa e finché resta aperta
  const build = () => buildPart(currentSpec, { ghostJacket: Boolean(labels?.jacket), accessory: accessory ?? undefined, cutaway: explodedTarget > 0 && !accessory });
  const rebuild = () => {
    if (!current) return;
    scene.remove(current.group);
    removeTags(current.group);
    disposeGroup(current.group);
    current = build();
    scene.add(current.group);
    stage();
    decorate();
  };
  const setSpec = (next: PartSpec, nextLabels?: ViewerLabels, nextAccessory?: Accessory | null) => {
    const prev = currentSpec;
    const had = current;
    currentSpec = next;
    if (nextLabels) labels = nextLabels;
    if (nextAccessory !== undefined) accessory = nextAccessory;
    if (had) {
      scene.remove(had.group);
      removeTags(had.group);
      disposeGroup(had.group);
    }
    current = build();
    scene.add(current.group);
    stage();
    decorate();
    // montaggio: la flangia appena cambiata arriva dall'esterno e si accosta al corpo
    if (had && !reduced && prev.type === next.type && prev.wr === next.wr) {
      for (const [k, name] of [["f1", "Flangia 1"], ["f2", "Flangia 2"]] as const) {
        if (prev[k] !== next[k]) for (const m of movers) if (m.name === name || (m.userData.kind === "tag" && m.userData.axis === current.group.children.find((c) => c.name === name)?.userData.axis)) m.userData.pop = 0.55;
      }
      applyExplode();
    }
    const radius = poseAll().radius;
    const first = !had;
    if (first) placeCamera(true);
    else if (focus !== "all" || Math.abs(radius - lastRadius) > lastRadius * 0.02) placeCamera(false, 450);
    lastRadius = radius;
    tick();
  };

  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (current && !touching) placeCamera(true);
    tick();
  };
  const onStart = () => {
    touching = true;
    camAnim.active = false;
    window.clearTimeout(resumeTimer);
  };
  const onEnd = () => {
    window.clearTimeout(resumeTimer);
    // riparte da solo dopo qualche secondo di pausa
    resumeTimer = window.setTimeout(() => {
      touching = false;
      tick();
    }, 3500);
  };
  const onVisibility = () => tick();
  controls.addEventListener("change", tick);
  controls.addEventListener("start", onStart);
  controls.addEventListener("end", onEnd);
  document.addEventListener("visibilitychange", onVisibility);
  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    if (onScreen) tick();
  });
  io.observe(container);
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  const w0 = container.clientWidth || 1;
  const h0 = container.clientHeight || 1;
  renderer.setSize(w0, h0, false);
  labelRenderer.setSize(w0, h0);
  camera.aspect = w0 / h0;
  camera.updateProjectionMatrix();
  setSpec(spec);
  // 02/12/2026 (blocchi): il primo fotogramma aspettava a pagina ferma la compilazione degli shader
  // (1,3–1,7 s su telefono). Ora si compilano in parallelo e si disegna quando sono pronti (max 4 s).
  try {
    await entro(renderer.compileAsync(scene, camera));
  } catch {
    // senza compilazione in parallelo si disegna subito, come prima
  }
  pronto = true;
  tick();

  return {
    setSpec,
    setView: (v) => {
      view = v;
      focus = "all";
      placeCamera(false);
      tick();
    },
    setExploded: (on) => {
      explodedTarget = on ? 1 : 0;
      if (on && current && !current.cutAsked && !accessory) rebuild();
      placeCamera(false, 700);
      tick();
    },
    setFocus: (f) => {
      if (f === focus) return;
      focus = f;
      applyExplode();
      touching = false;
      window.clearTimeout(resumeTimer);
      placeCamera(false, 800);
      tick();
    },
    snapshot: () => {
      renderer.render(scene, camera);
      const src = renderer.domElement;
      if (!snapTags.length) return src.toDataURL("image/png");
      // foto con le etichette FLANGIA 1 / FLANGIA 2 disegnate sopra, nella posizione che hanno a schermo
      const out = document.createElement("canvas");
      out.width = src.width;
      out.height = src.height;
      const g = out.getContext("2d");
      if (!g) return src.toDataURL("image/png");
      g.drawImage(src, 0, 0);
      const k = src.width / Math.max(1, container.clientWidth);
      const pad = 6 * k;
      for (const tg of snapTags) {
        const p = tg.obj.getWorldPosition(new V3()).project(camera);
        if (p.z > 1) continue;
        const x = ((p.x + 1) / 2) * src.width;
        const y = ((1 - p.y) / 2) * src.height;
        g.font = `700 ${11 * k}px Arial, sans-serif`;
        const w1 = g.measureText(tg.title).width;
        g.font = `600 ${11 * k}px Consolas, monospace`;
        const w2 = tg.code ? g.measureText(tg.code).width : 0;
        const w = Math.max(w1, w2) + pad * 2;
        const h = (tg.code ? 32 : 18) * k;
        const bx = Math.min(Math.max(2, x - w / 2), src.width - w - 2);
        const by = Math.max(2, y - h);
        g.fillStyle = "rgba(255,255,255,0.92)";
        g.strokeStyle = "#0066cc";
        g.lineWidth = 1.5 * k;
        g.beginPath();
        g.roundRect(bx, by, w, h, 4 * k);
        g.fill();
        g.stroke();
        g.fillStyle = "#1a1f26";
        g.textBaseline = "top";
        g.font = `700 ${11 * k}px Arial, sans-serif`;
        g.fillText(tg.title, bx + pad, by + 4 * k);
        if (tg.code) {
          g.fillStyle = "#3b4654";
          g.font = `600 ${11 * k}px Consolas, monospace`;
          g.fillText(tg.code, bx + pad, by + 17 * k);
        }
      }
      return out.toDataURL("image/png");
    },
    triangles: () => current?.triangles ?? 0,
    dispose: () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(resumeTimer);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      controls.dispose();
      if (current) {
        removeTags(current.group);
        disposeGroup(current.group);
      }
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      env.dispose();
      studio.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      labelRenderer.domElement.remove();
    },
  };
}

/* ------------------------------------------------------------------ export */

function exportGroup(spec: PartSpec): THREE.Group {
  const g = buildPart(spec).group;
  g.updateMatrixWorld(true);
  return g;
}

export async function exportStl(spec: PartSpec): Promise<ArrayBuffer> {
  const { STLExporter } = await import("three/examples/jsm/exporters/STLExporter.js");
  const g = exportGroup(spec);
  const data = new STLExporter().parse(g, { binary: true }) as DataView;
  disposeGroup(g);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}

/** GLB in metri (convenzione glTF). */
export async function exportGlb(spec: PartSpec): Promise<ArrayBuffer> {
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  const scene = new THREE.Scene();
  const g = exportGroup(spec);
  g.scale.setScalar(0.001);
  scene.add(g);
  const out = (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer;
  disposeGroup(g);
  return out;
}

/** USDZ per "Vedi nel tuo spazio" su iPhone/iPad (AR Quick Look), in metri. */
export async function exportUsdz(spec: PartSpec): Promise<Uint8Array> {
  const { USDZExporter } = await import("three/examples/jsm/exporters/USDZExporter.js");
  const scene = new THREE.Scene();
  const g = exportGroup(spec);
  g.scale.setScalar(0.001);
  scene.add(g);
  const out = await new USDZExporter().parseAsync(scene);
  disposeGroup(g);
  return out;
}

/** Anteprima 3D di un file STL caricato dal cliente (solo visualizzazione, nessun invio). */
export async function mountStlPreview(container: HTMLElement, file: File): Promise<() => void> {
  const [{ OrbitControls }, { STLLoader }, { RoomEnvironment }] = await Promise.all([
    import("three/examples/jsm/controls/OrbitControls.js"),
    import("three/examples/jsm/loaders/STLLoader.js"),
    import("three/examples/jsm/environments/RoomEnvironment.js"),
  ]);
  const geo = new STLLoader().parse(await file.arrayBuffer());
  geo.computeVertexNormals();
  geo.center();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(BRASS.color), metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide }));
  scene.add(mesh);
  geo.computeBoundingSphere();
  const r = geo.boundingSphere?.radius ?? 50;
  const camera = new THREE.PerspectiveCamera(32, 1, r / 100, r * 100);
  camera.position.set(r * 1.6, r * 1.2, r * 2);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  // la rotella e il pinch scorrono la pagina (niente zoom); il trascinamento in orizzontale ruota
  // il modello, quello in verticale su touch scorre la pagina (OrbitControls metterebbe touch-action: none)
  controls.enableZoom = false;
  renderer.domElement.style.touchAction = "pan-y";
  let frame = 0;
  const draw = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const moving = controls.update();
      renderer.render(scene, camera);
      if (moving) draw();
    });
  };
  const resize = () => {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  };
  controls.addEventListener("change", draw);
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  return () => {
    cancelAnimationFrame(frame);
    ro.disconnect();
    controls.dispose();
    geo.dispose();
    (mesh.material as THREE.Material).dispose();
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}

/** Miniatura PNG del pezzo (sfondo trasparente), per le card del catalogo. */
export async function renderThumbnail(spec: PartSpec, width = 480, height = 320): Promise<string> {
  const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.debug.checkShaderErrors = false;
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  const light = new THREE.DirectionalLight(0xffffff, 1.3);
  light.position.set(1, 2, 1.5);
  scene.add(light);
  const info = buildPart(spec);
  scene.add(info.group);
  const s = new THREE.Box3().setFromObject(info.group).getBoundingSphere(new THREE.Sphere());
  const camera = new THREE.PerspectiveCamera(30, width / height, 1, 100000);
  const dist = (s.radius / Math.sin(THREE.MathUtils.degToRad(15))) * 0.78;
  camera.position.copy(s.center.clone().addScaledVector(new V3(0.62, 0.46, 0.72).normalize(), dist));
  camera.lookAt(s.center);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  disposeGroup(info.group);
  env.dispose();
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return url;
}

/** Triangoli del pezzo (per i test del limite). */
export function triangleCount(spec: PartSpec): number {
  const info = buildPart(spec);
  disposeGroup(info.group);
  return info.triangles;
}

/* ------------------------------------------------------- vista del datasheet */

/** Punto proiettato nell'immagine, in frazioni (0..1) della larghezza e dell'altezza. */
export type SheetPoint = { x: number; y: number };
export type SheetView = {
  /** PNG ad alta risoluzione, sfondo grigio chiarissimo */
  image: string;
  width: number;
  height: number;
  /** punto d'attacco delle etichette FLANGIA 1 / FLANGIA 2 (sopra il centro di ogni flangia); null = assente */
  flanges: [SheetPoint | null, SheetPoint | null];
};

/**
 * Render del pezzo per il datasheet (29/11/2026): fuori schermo, ad alta risoluzione, con luci da studio
 * morbide, metallo e finitura scelti (stessi materiali del configuratore), ombra leggera a terra, sfondo
 * grigio chiarissimo e inquadratura di 3/4 che mostra entrambe le flange. Le etichette delle flange NON
 * sono nell'immagine: si restituiscono le posizioni, il datasheet le disegna in vettoriale. Nessuna quota.
 */
export async function renderSheetView(spec: PartSpec, width = 2400, height = 1120): Promise<SheetView> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.debug.checkShaderErrors = false;
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.setClearColor(0xf3f5f7, 1);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = studioScene();
  const env = pmrem.fromScene(studio, 0.035);
  scene.environment = env.texture;
  // luce chiave morbida dall'alto a sinistra e luce di riempimento debole: niente riflessi bruciati
  const key = new THREE.DirectionalLight(0xffffff, 1.25);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 12;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0004;
  const fill = new THREE.DirectionalLight(0xdfe8f2, 0.35);
  scene.add(key, key.target, fill);

  const info = buildPart(spec);
  const c0 = info.box.getCenter(new V3());
  info.group.position.set(-c0.x, -info.box.min.y, -c0.z);
  info.group.updateMatrixWorld(true);
  scene.add(info.group);
  const box = info.box.clone().translate(info.group.position);
  const center = box.getCenter(new V3());
  const sz = box.getSize(new V3());
  const r = Math.max(sz.length() / 2, 30);
  key.position.set(-r * 0.6, r * 2.4 + sz.y, r * 1.1);
  key.target.position.set(0, sz.y / 2, 0);
  fill.position.set(r * 1.5, r * 0.6, -r);
  const sc = key.shadow.camera;
  sc.left = sc.bottom = -r * 1.6;
  sc.right = sc.top = r * 1.6;
  sc.near = r * 0.2;
  sc.far = r * 7;
  sc.updateProjectionMatrix();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(r * 14, r * 14), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 3/4 dall'alto: si vedono la faccia della flangia 1 e il corpo fino alla flangia 2
  const camera = new THREE.PerspectiveCamera(24, width / height, 0.5, 100000);
  const az = -0.5;
  const elev = 0.4;
  const dir = new V3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev));
  // distanza: si avvicina finché tutti gli angoli del pezzo (con il margine per le etichette) stanno nel fotogramma
  const corners: THREE.Vector3[] = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new V3(x, y, z));
  const fits = (d: number) => {
    camera.position.copy(center).addScaledVector(dir, d);
    camera.lookAt(center);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    return corners.every((p) => {
      const q = p.clone().project(camera);
      return Math.abs(q.x) < 0.84 && q.y < 1 - 2 * (62 / ((527 * height) / width)) && q.y > -0.84;
    });
  };
  let lo = r * 0.5, hi = r * 12;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  fits(hi);
  renderer.render(scene, camera);
  const image = renderer.domElement.toDataURL("image/png");

  const proj = (p: THREE.Vector3): SheetPoint => {
    const q = p.clone().project(camera);
    return { x: (q.x + 1) / 2, y: (1 - q.y) / 2 };
  };
  const flanges = (["Flangia 1", "Flangia 2"] as const).map((name) => {
    const f = info.group.children.find((c) => c.name === name);
    if (!f) return null;
    const fb = new THREE.Box3().setFromObject(f);
    const c = fb.getCenter(new V3());
    return proj(new V3(c.x, fb.max.y, c.z));
  }) as [SheetPoint | null, SheetPoint | null];

  disposeGroup(info.group);
  ground.geometry.dispose();
  (ground.material as THREE.Material).dispose();
  env.dispose();
  studio.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return { image, width, height, flanges };
}
