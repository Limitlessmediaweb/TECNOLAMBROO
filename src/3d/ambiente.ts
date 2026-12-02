/**
 * Luce d'ambiente (PMREM) senza fermare la pagina.
 *
 * `PMREMGenerator.fromScene` di three.js crea i suoi shader e li usa nella stessa chiamata: il browser
 * resta fermo finché il driver video non li ha compilati (misurato: 0,4–0,6 s su computer, di più su
 * telefono). Qui gli stessi shader vengono prima fatti compilare IN PARALLELO (estensione
 * KHR_parallel_shader_compile, tramite `renderer.compileAsync`) e solo dopo si genera l'ambiente, che a
 * quel punto è questione di pochi millisecondi.
 *
 * Per arrivare ai materiali interni del generatore si usano tre suoi campi privati (three 0.186:
 * `_setSize`, `_allocateTargets`, `_blurMaterial`, `_ggxMaterial`). Se una versione futura li cambia, o
 * se il dispositivo non ha la compilazione in parallelo, si torna da soli al comportamento di prima.
 */
import * as THREE from "three";

type Interno = {
  _setSize?: (lato: number) => void;
  _allocateTargets?: () => THREE.WebGLRenderTarget;
  _blurMaterial?: THREE.Material | null;
  _ggxMaterial?: THREE.Material | null;
};

/** Attesa massima della compilazione: oltre, si prosegue comunque. */
const ATTESA_MS = 4000;

export function entro<T>(promessa: Promise<T>, ms = ATTESA_MS): Promise<T | void> {
  return Promise.race([promessa, new Promise<void>((fatto) => setTimeout(fatto, ms))]);
}

/** Triangolo a tutto schermo, come quello dei passaggi di post-produzione. */
export function triangoloSchermo(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
  return g;
}

/**
 * Come `new PMREMGenerator(renderer).fromScene(studio, sigma)`, ma con gli shader compilati prima e
 * in parallelo. Restituisce il bersaglio con la texture d'ambiente (da liberare con dispose()).
 */
export async function ambienteSenzaBlocchi(renderer: THREE.WebGLRenderer, studio: THREE.Scene, sigma: number): Promise<THREE.WebGLRenderTarget> {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const interno = pmrem as unknown as Interno;
  if (renderer.extensions.has("KHR_parallel_shader_compile") && interno._setSize && interno._allocateTargets) {
    const triangolo = triangoloSchermo();
    // stesso materiale del fondo che il generatore disegna dietro la scena
    const fondo = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false });
    let bersaglio: THREE.WebGLRenderTarget | null = null;
    const prima = renderer.getRenderTarget();
    try {
      interno._setSize(256);
      bersaglio = interno._allocateTargets();
      const filtri = new THREE.Scene();
      for (const m of [interno._blurMaterial, interno._ggxMaterial, fondo]) if (m) filtri.add(new THREE.Mesh(triangolo, m));
      // i programmi dipendono dal bersaglio su cui si disegna: lo stesso tipo che userà il generatore
      renderer.setRenderTarget(bersaglio);
      const attese = [renderer.compileAsync(studio, new THREE.PerspectiveCamera()), renderer.compileAsync(filtri, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1))];
      renderer.setRenderTarget(prima);
      await entro(Promise.all(attese));
    } catch {
      renderer.setRenderTarget(prima);
    } finally {
      bersaglio?.dispose();
      triangolo.dispose();
      fondo.dispose();
    }
  }
  const ambiente = pmrem.fromScene(studio, sigma);
  pmrem.dispose();
  return ambiente;
}
