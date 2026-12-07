/**
 * Scena dell'hero della home (versione premium, 05/12/2026): UN pezzo Tecnolambro in rame che
 *  1) compare nella stessa posa del poster statico (nessun salto), poi le flange fanno uno scatto di
 *     serraggio e il pezzo oscilla una volta (1,2 s): «si assembla»;
 *  2) è percorso in loop da un impulso luminoso, dalla flangia A alla flangia B, lungo l'asse vero della
 *     guida (Modello.asse);
 *  3) segue il mouse su computer, l'inclinazione del telefono (dove il browser la dà senza chiedere
 *     permessi) e, di poco, lo scorrimento. Solo rotazioni: il pezzo NON si sposta mai nello schermo
 *     (lo spostamento legato allo scroll era il «tremolio» dell'hero).
 *
 * Solo browser: arriva con import dinamico da HeroPezzo, dopo il caricamento della pagina e solo con una
 * scheda video vera (src/lib/gpu.ts); altrimenti resta il poster con l'impulso in CSS.
 *  - stessa geometria e stessi materiali del visore (costruisciModello, creaMateriali): nessuna quota;
 *  - si disegna solo mentre l'hero è nello schermo e la scheda del browser è visibile;
 *  - con prefers-reduced-motion: un solo fotogramma, niente impulso né rotazione;
 *  - pixel ratio massimo 2 (1,5 su telefono), ambiente PMREM senza blocchi (ambiente.ts).
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Configurazione } from "@/data/types";
import { ambienteSenzaBlocchi, entro } from "./ambiente";
import { CATALOGO } from "./dati";
import { aspettoZone, creaMateriali, materialiFlangia } from "./materiali";
import { costruisciModello, liberaModello } from "./modello";

const FOV = 24;
/** un giro ogni 48 secondi circa */
const GIRO = (Math.PI * 2) / 48;
/** posa di partenza: la stessa del poster (scripts/render-home-v5.mjs) */
export const POSA = { x: 0.3, y: -0.62, z: 0.06 } as const;
/** durata del ciclo dell'impulso in secondi: la stessa degli anelli in CSS (--hv-periodo in home-v5.css) */
export const PERIODO = 3.6;
/** tratto del ciclo in cui l'impulso viaggia da A a B (il resto è pausa): uguale ai keyframe CSS */
export const VIAGGIO = { da: 0.06, a: 0.6 } as const;
const CODA = 7;

export interface ScenaHero {
  ferma(): void;
  /** PNG trasparente della posa di partenza (solo per generare il poster) */
  foto(larghezza: number, altezza: number): string;
  /** asse della guida proiettato nella posa di partenza: punti [x, y] da 0 a 1 nel riquadro quadrato */
  traccia(): [number, number][];
}

const fuoriCubica = (x: number) => 1 - (1 - x) ** 3;
const dentroFuori = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const limita = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));

/** Bagliore morbido per l'impulso: nucleo bianco caldo, alone rame, bordo trasparente. */
function textureBagliore(): THREE.CanvasTexture {
  const lato = 128;
  const c = document.createElement("canvas");
  c.width = c.height = lato;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(lato / 2, lato / 2, 0, lato / 2, lato / 2, lato / 2);
  r.addColorStop(0, "rgba(255,246,232,1)");
  r.addColorStop(0.16, "rgba(255,206,150,0.9)");
  r.addColorStop(0.42, "rgba(240,150,84,0.34)");
  r.addColorStop(1, "rgba(240,150,84,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, lato, lato);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export async function avviaHero(
  el: HTMLElement,
  config: Configurazione,
  opz: { fermo: boolean; onPronto?: () => void; /** fase del ciclo 0-1 presa dall'animazione CSS degli anelli, per andare a tempo */ fase?: () => number | null },
): Promise<ScenaHero> {
  const telefono = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  const dpr = () => Math.min(window.devicePixelRatio || 1, telefono ? 1.5 : 2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: telefono ? "default" : "high-performance" });
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(dpr());
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;outline:none";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const stanza = new RoomEnvironment();
  scene.environmentIntensity = 0.9;
  const ambiente = await ambienteSenzaBlocchi(renderer, stanza, 0.035);
  scene.environment = ambiente.texture;
  stanza.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose?.();
    (mesh.material as THREE.Material | undefined)?.dispose?.();
  });

  // luce chiave calda (rame) e controluce freddo (azzurro tecnico): il metallo prende i due colori del sito
  const chiave = new THREE.DirectionalLight(0xffd2a8, 2.2);
  const contro = new THREE.DirectionalLight(0x6fc4ff, 2.6);
  scene.add(chiave, contro);

  const modello = costruisciModello(config, CATALOGO);
  const aspetto = aspettoZone(config, CATALOGO);
  const zone = creaMateriali(aspetto);
  // flange: contorno come il corpo, faccia di accoppiamento sempre metallo (regola del titolare, 07/12/2026)
  const perFlange = materialiFlangia(zone, aspetto);
  const materiali = [...zone, perFlange[1]];
  for (const m of materiali) m.polygonOffset = false;
  const pezzo = new THREE.Group();
  const box = new THREE.Box3();
  const flange: { mesh: THREE.Mesh; fuori: THREE.Vector3 }[] = [];
  const asse = modello.asse && modello.asse.length > 1 ? modello.asse : null;
  for (const parte of modello.parti) {
    const mesh = new THREE.Mesh(parte.geometria, parte.ruolo === "flangia" ? perFlange : zone);
    pezzo.add(mesh);
    box.union(parte.geometria.boundingBox!);
    if (parte.ruolo === "flangia" && asse) {
      const b = parte.nome.endsWith("B");
      const i = b ? asse.length - 1 : 0;
      flange.push({ mesh, fuori: asse[i].clone().sub(asse[b ? i - 1 : 1]).normalize() });
    }
  }
  const sfera = box.getBoundingSphere(new THREE.Sphere());
  // il pezzo ruota attorno al suo centro
  pezzo.position.copy(sfera.center).multiplyScalar(-1);
  const perno = new THREE.Group();
  perno.add(pezzo);
  const inclinato = new THREE.Group();
  inclinato.add(perno);
  scene.add(inclinato);
  const raggio = Math.max(sfera.radius, 1);

  // ------------------------------------------------------------ impulso lungo l'asse della guida
  const curva = asse ? new THREE.CatmullRomCurve3(asse, false, "centripetal") : null;
  const bagliore = curva && !opz.fermo ? textureBagliore() : null;
  const scie: THREE.Sprite[] = [];
  const lampi: THREE.Sprite[] = [];
  const matImpulso: THREE.SpriteMaterial[] = [];
  if (curva && bagliore) {
    const nuovo = (scala: number) => {
      // depthTest spento e somma dei colori: la luce «attraversa» il metallo, come se scorresse dentro
      const m = new THREE.SpriteMaterial({ map: bagliore, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, opacity: 0 });
      matImpulso.push(m);
      const s = new THREE.Sprite(m);
      s.scale.setScalar(raggio * scala);
      s.renderOrder = 10;
      pezzo.add(s);
      return s;
    };
    for (let i = 0; i < CODA; i++) scie.push(nuovo(i === 0 ? 0.62 : 0.5 - i * 0.045));
    // lampo all'ingresso (flangia A) e all'uscita (flangia B)
    lampi.push(nuovo(0.9), nuovo(1.15));
    lampi[0].position.copy(curva.getPoint(0));
    lampi[1].position.copy(curva.getPoint(1));
  }

  const camera = new THREE.PerspectiveCamera(FOV, 1, raggio / 50, raggio * 40);
  const inquadra = () => {
    const meta = THREE.MathUtils.degToRad(FOV / 2);
    const metaOrizz = Math.atan(Math.tan(meta) * camera.aspect);
    const d = (raggio / Math.sin(Math.min(meta, metaOrizz))) * 1.02;
    camera.position.set(0, 0, d);
    camera.lookAt(0, 0, 0);
    chiave.position.set(raggio * 2.2, raggio * 2.6, d);
    contro.position.set(-raggio * 3, -raggio * 0.6, -raggio * 2);
  };
  const misura = () => {
    const w = Math.max(1, Math.round(el.clientWidth));
    const h = Math.max(1, Math.round(el.clientHeight));
    renderer.setPixelRatio(dpr());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    inquadra();
  };

  let giro = 0;
  let prima = 0;
  let frame = 0;
  let visibile = true;
  let fermato = false;
  /** secondi da quando il 3D ha preso il posto del poster (scatto di serraggio) */
  let eta = opz.fermo ? 99 : 0;
  let orologio = 0;
  const mira = { x: 0, y: 0 };
  const ora = { x: 0, y: 0 };
  let scorriMira = 0;
  let scorri = 0;

  const posa = () => {
    // serraggio: le flange si staccano di poco e tornano in sede, il pezzo oscilla una volta e si ferma
    const k = limita(eta / 1.25);
    const stacco = k < 0.3 ? fuoriCubica(k / 0.3) : 1 - dentroFuori((k - 0.3) / 0.7);
    for (const f of flange) f.mesh.position.copy(f.fuori).multiplyScalar(stacco * raggio * 0.11);
    const oscilla = Math.sin(Math.PI * k) * (1 - k) * 0.5;
    perno.rotation.y = POSA.y + giro + oscilla;
    inclinato.rotation.x = POSA.x + ora.y * 0.2 + scorri * 0.3;
    inclinato.rotation.y = ora.x * 0.3;
    inclinato.rotation.z = POSA.z;
  };
  const impulso = () => {
    if (!curva || !scie.length) return;
    const f = opz.fase?.() ?? (orologio / PERIODO) % 1;
    const k = (f - VIAGGIO.da) / (VIAGGIO.a - VIAGGIO.da);
    const inViaggio = k >= 0 && k <= 1 && eta > 1.1;
    for (let i = 0; i < scie.length; i++) {
      const u = dentroFuori(limita(k)) - i * 0.035;
      const m = scie[i].material;
      if (!inViaggio || u < 0 || u > 1) {
        m.opacity = 0;
        continue;
      }
      curva.getPoint(u, scie[i].position);
      // entra e esce sfumando alle due flange
      m.opacity = Math.min(1, u * 9, (1 - u) * 9) * (i === 0 ? 1 : 0.5 * (1 - i / scie.length));
    }
    // lampi: ingresso subito prima della partenza, uscita subito dopo l'arrivo
    const lampo = (t: number) => (t < 0 || t > 1 ? 0 : Math.sin(Math.PI * t) ** 2);
    lampi[0].material.opacity = eta > 1.1 ? lampo((f - (VIAGGIO.da - 0.04)) / 0.12) * 0.75 : 0;
    lampi[1].material.opacity = eta > 1.1 ? lampo((f - (VIAGGIO.a - 0.03)) / 0.16) * 0.95 : 0;
  };
  const disegna = (t: number) => {
    frame = 0;
    if (fermato) return;
    const dt = prima ? Math.min(0.05, (t - prima) / 1000) : 0;
    prima = t;
    if (!opz.fermo) {
      giro += dt * GIRO;
      eta += dt;
      orologio += dt;
    }
    const passo = Math.min(1, dt * 4);
    ora.x += (mira.x - ora.x) * passo;
    ora.y += (mira.y - ora.y) * passo;
    scorri += (scorriMira - scorri) * Math.min(1, dt * 6);
    posa();
    impulso();
    renderer.render(scene, camera);
    if (!opz.fermo && visibile && !document.hidden) frame = requestAnimationFrame(disegna);
  };
  const richiedi = () => {
    if (!frame && !fermato) {
      prima = 0;
      frame = requestAnimationFrame(disegna);
    }
  };

  const suMouse = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mira.x = (e.clientX / window.innerWidth) * 2 - 1;
    mira.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  // inclinazione del telefono: solo dove arriva senza chiedere permessi (Android); su iPhone resta lo scroll
  const suInclina = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return;
    mira.x = limita(e.gamma / 28, -1, 1);
    mira.y = limita((e.beta - 50) / 32, -1, 1);
  };
  const inclinazione =
    telefono && !opz.fermo && "DeviceOrientationEvent" in window && typeof (window.DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission !== "function";
  // lo scroll cambia solo l'obiettivo: la posa lo raggiunge nel requestAnimationFrame (niente lavoro nel listener)
  const suScroll = () => {
    scorriMira = limita(window.scrollY / Math.max(1, el.offsetHeight * 2));
    if (opz.fermo) richiedi();
  };
  const suVisibile = () => richiedi();
  const io = new IntersectionObserver((voci) => {
    visibile = voci.some((v) => v.isIntersecting);
    if (visibile) richiedi();
  });
  const ro = new ResizeObserver(() => {
    misura();
    richiedi();
  });

  el.appendChild(canvas);
  misura();
  suScroll();
  scorri = scorriMira;
  posa();
  // shader compilati in parallelo: il primo fotogramma non ferma la pagina
  await entro(renderer.compileAsync(scene, camera));
  if (!opz.fermo) window.addEventListener("pointermove", suMouse, { passive: true });
  if (inclinazione) window.addEventListener("deviceorientation", suInclina, { passive: true });
  window.addEventListener("scroll", suScroll, { passive: true });
  document.addEventListener("visibilitychange", suVisibile);
  io.observe(el);
  ro.observe(el);
  renderer.render(scene, camera);
  opz.onPronto?.();
  richiedi();

  /** Rimette la posa di partenza (senza serraggio, mouse e scroll), esegue `fn` e ripristina. */
  const inPosaBase = <T,>(fn: () => T): T => {
    const stato = { giro, x: ora.x, y: ora.y, scorri, eta };
    giro = 0;
    ora.x = ora.y = 0;
    scorri = 0;
    eta = 99;
    posa();
    for (const m of matImpulso) m.opacity = 0;
    scene.updateMatrixWorld(true);
    const out = fn();
    giro = stato.giro;
    ora.x = stato.x;
    ora.y = stato.y;
    scorri = stato.scorri;
    eta = stato.eta;
    return out;
  };

  return {
    ferma() {
      fermato = true;
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", suMouse);
      window.removeEventListener("deviceorientation", suInclina);
      window.removeEventListener("scroll", suScroll);
      document.removeEventListener("visibilitychange", suVisibile);
      liberaModello(modello);
      for (const m of materiali) m.dispose();
      for (const m of matImpulso) m.dispose();
      bagliore?.dispose();
      ambiente.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
    foto(larghezza, altezza) {
      const url = inPosaBase(() => {
        renderer.setPixelRatio(1);
        renderer.setSize(larghezza, altezza, false);
        camera.aspect = larghezza / altezza;
        camera.updateProjectionMatrix();
        inquadra();
        renderer.render(scene, camera);
        return canvas.toDataURL("image/png");
      });
      misura();
      richiedi();
      return url;
    },
    traccia() {
      if (!curva) return [];
      const out = inPosaBase(() => {
        camera.aspect = 1;
        camera.updateProjectionMatrix();
        inquadra();
        camera.updateMatrixWorld(true);
        const p = new THREE.Vector3();
        return Array.from({ length: 25 }, (_, i): [number, number] => {
          pezzo.localToWorld(curva.getPoint(i / 24, p));
          p.project(camera);
          return [Math.round((p.x * 0.5 + 0.5) * 1000) / 1000, Math.round((0.5 - p.y * 0.5) * 1000) / 1000];
        });
      });
      misura();
      richiedi();
      return out;
    },
  };
}
