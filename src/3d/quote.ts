/**
 * Una quota (lineare, raggio, angolo, nota) diventa segmenti nello spazio + un punto per il testo.
 * Gli stessi segmenti servono al visore 3D (linee) e ai disegni PDF (proiettati nella vista).
 */
import * as THREE from "three";
import type { Quota } from "./tipi";

const V3 = THREE.Vector3;
export type Segmento = [THREE.Vector3, THREE.Vector3];
export interface DisegnoQuota {
  segmenti: Segmento[];
  /** dove va il testo */
  ancora: THREE.Vector3;
  testo: string;
}

/** Freccia: due trattini che partono dalla punta, aperti nel piano (dir, lato). */
function freccia(punta: THREE.Vector3, dir: THREE.Vector3, lato: THREE.Vector3, f: number): Segmento[] {
  const base = punta.clone().addScaledVector(dir, f);
  return [
    [punta.clone(), base.clone().addScaledVector(lato, f * 0.28)],
    [punta.clone(), base.clone().addScaledVector(lato, -f * 0.28)],
  ];
}

/** `f` = lunghezza delle frecce (e scala di stacchi e sporgenze), in mm del modello. */
export function disegnaQuota(q: Quota, f: number): DisegnoQuota {
  const segmenti: Segmento[] = [];
  if (q.tipo === "lineare") {
    const p1 = q.da.clone().addScaledVector(q.verso, q.distanza);
    const p2 = q.a.clone().addScaledVector(q.verso, q.distanza);
    const dir = p2.clone().sub(p1);
    const lung = dir.length() || 1;
    dir.divideScalar(lung);
    segmenti.push([q.da.clone().addScaledVector(q.verso, f * 0.4), p1.clone().addScaledVector(q.verso, f * 0.6)]);
    segmenti.push([q.a.clone().addScaledVector(q.verso, f * 0.4), p2.clone().addScaledVector(q.verso, f * 0.6)]);
    if (lung > f * 2.6) {
      segmenti.push([p1, p2], ...freccia(p1, dir, q.verso, f), ...freccia(p2, dir.clone().negate(), q.verso, f));
    } else {
      // quota corta: frecce da fuori
      const neg = dir.clone().negate();
      segmenti.push([p1.clone().addScaledVector(neg, f * 1.6), p2.clone().addScaledVector(dir, f * 1.6)], ...freccia(p1, neg, q.verso, f), ...freccia(p2, dir, q.verso, f));
    }
    return { segmenti, ancora: p1.clone().add(p2).multiplyScalar(0.5).addScaledVector(q.verso, f * 1.1), testo: q.testo };
  }
  if (q.tipo === "raggio") {
    const dir = q.centro.clone().sub(q.punto).normalize();
    const lato = new V3().crossVectors(q.asse, dir).normalize();
    segmenti.push([q.centro.clone(), q.punto.clone()], ...freccia(q.punto, dir, lato, f));
    // croce sul centro
    segmenti.push([q.centro.clone().addScaledVector(dir, -f * 0.5), q.centro.clone().addScaledVector(dir, f * 0.5)], [q.centro.clone().addScaledVector(lato, -f * 0.5), q.centro.clone().addScaledVector(lato, f * 0.5)]);
    return { segmenti, ancora: q.centro.clone().add(q.punto).multiplyScalar(0.5).addScaledVector(lato, f * 1.1), testo: q.testo };
  }
  if (q.tipo === "angolo") {
    const asse = new V3().crossVectors(q.dirDa, q.dirA);
    const ampiezza = Math.atan2(asse.length(), q.dirDa.dot(q.dirA));
    const bisettrice = q.dirDa.clone().add(q.dirA);
    if (asse.lengthSq() < 1e-10 || bisettrice.lengthSq() < 1e-10) {
      return { segmenti, ancora: q.centro.clone().addScaledVector(q.dirDa, q.raggio + f * 1.4), testo: q.testo };
    }
    asse.normalize();
    bisettrice.normalize();
    const passi = Math.max(2, Math.ceil(ampiezza / THREE.MathUtils.degToRad(6)));
    const punto = (a: number) => q.centro.clone().addScaledVector(q.dirDa.clone().applyAxisAngle(asse, a), q.raggio);
    for (let i = 0; i < passi; i++) segmenti.push([punto((ampiezza * i) / passi), punto((ampiezza * (i + 1)) / passi)]);
    for (const d of [q.dirDa, q.dirA]) segmenti.push([q.centro.clone().addScaledVector(d, q.raggio * 0.15), q.centro.clone().addScaledVector(d, q.raggio + f * 0.8)]);
    const tgDa = new V3().crossVectors(asse, q.dirDa).normalize();
    const tgA = new V3().crossVectors(asse, q.dirA).normalize();
    segmenti.push(...freccia(punto(0), tgDa, q.dirDa, f), ...freccia(punto(ampiezza), tgA.negate(), q.dirA, f));
    return { segmenti, ancora: q.centro.clone().addScaledVector(bisettrice, q.raggio + f * 1.5), testo: q.testo };
  }
  // nota con freccia
  const fine = q.punto.clone().addScaledVector(q.verso, q.distanza);
  const altro = Math.abs(q.verso.z) < 0.9 ? new V3(0, 0, 1) : new V3(1, 0, 0);
  const lato = new V3().crossVectors(q.verso, altro).normalize();
  segmenti.push([q.punto.clone(), fine], ...freccia(q.punto, q.verso, lato, f));
  return { segmenti, ancora: fine.clone().addScaledVector(q.verso, f * 1.2), testo: q.testo };
}
