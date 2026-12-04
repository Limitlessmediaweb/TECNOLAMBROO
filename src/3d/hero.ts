/**
 * Scena dell'hero della home (05/12/2026): UN pezzo Tecnolambro che ruota piano e reagisce a mouse e
 * scroll. Solo browser: arriva con import dinamico da HeroPezzo, dopo il caricamento della pagina e
 * solo se c'è una scheda video vera (src/lib/gpu.ts); altrimenti resta l'immagine statica.
 *
 *  - stessa geometria e stessi materiali del visore (costruisciModello, creaMateriali): forma generica,
 *    nessuna quota;
 *  - si disegna solo mentre l'hero è nello schermo e la scheda del browser è visibile;
 *  - con prefers-reduced-motion: un solo fotogramma, nessuna rotazione;
 *  - pixel ratio massimo 2 (1,5 su telefono), ambiente PMREM senza blocchi (ambiente.ts).
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Configurazione } from "@/data/types";
import { ambienteSenzaBlocchi, entro } from "./ambiente";
import { CATALOGO } from "./dati";
import { aspettoZone, creaMateriali } from "./materiali";
import { costruisciModello, liberaModello } from "./modello";

const FOV = 24;
/** un giro ogni 36 secondi circa */
const GIRO = (Math.PI * 2) / 36;
/** posa di partenza: la stessa dell'immagine statica (scripts/render-hero.mjs) */
export const POSA = { x: 0.3, y: -0.62, z: 0.06 } as const;

export interface ScenaHero {
  ferma(): void;
  /** PNG trasparente della posa di partenza (solo per generare l'immagine statica) */
  foto(larghezza: number, altezza: number): string;
}

export async function avviaHero(el: HTMLElement, config: Configurazione, opz: { fermo: boolean; onPronto?: () => void }): Promise<ScenaHero> {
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

  // luce chiave calda (rame) e controluce freddo (blu del logo): il metallo prende i due colori del sito
  const chiave = new THREE.DirectionalLight(0xffd2a8, 2.2);
  const contro = new THREE.DirectionalLight(0x6fb7ff, 2.6);
  scene.add(chiave, contro);

  const modello = costruisciModello(config, CATALOGO);
  const materiali = creaMateriali(aspettoZone(config, CATALOGO));
  for (const m of materiali) m.polygonOffset = false;
  const pezzo = new THREE.Group();
  const box = new THREE.Box3();
  for (const parte of modello.parti) {
    pezzo.add(new THREE.Mesh(parte.geometria, materiali));
    box.union(parte.geometria.boundingBox!);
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
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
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
  const mira = { x: 0, y: 0 };
  const ora = { x: 0, y: 0 };
  let scorri = 0;

  const posa = () => {
    perno.rotation.y = POSA.y + giro;
    inclinato.rotation.x = POSA.x + ora.y * 0.22 + scorri * 0.5;
    inclinato.rotation.y = ora.x * 0.32;
    inclinato.rotation.z = POSA.z;
    inclinato.position.y = -scorri * raggio * 0.12;
  };
  const disegna = (t: number) => {
    frame = 0;
    if (fermato) return;
    const dt = prima ? Math.min(0.05, (t - prima) / 1000) : 0;
    prima = t;
    if (!opz.fermo) giro += dt * GIRO;
    ora.x += (mira.x - ora.x) * Math.min(1, dt * 4);
    ora.y += (mira.y - ora.y) * Math.min(1, dt * 4);
    posa();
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
  const suScroll = () => {
    scorri = Math.min(1, Math.max(0, window.scrollY / Math.max(1, window.innerHeight)));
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
  posa();
  // shader compilati in parallelo: il primo fotogramma non ferma la pagina
  await entro(renderer.compileAsync(scene, camera));
  if (!opz.fermo) window.addEventListener("pointermove", suMouse, { passive: true });
  window.addEventListener("scroll", suScroll, { passive: true });
  document.addEventListener("visibilitychange", suVisibile);
  io.observe(el);
  ro.observe(el);
  renderer.render(scene, camera);
  opz.onPronto?.();
  richiedi();

  return {
    ferma() {
      fermato = true;
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", suMouse);
      window.removeEventListener("scroll", suScroll);
      document.removeEventListener("visibilitychange", suVisibile);
      liberaModello(modello);
      for (const m of materiali) m.dispose();
      ambiente.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
    foto(larghezza, altezza) {
      const stato = { giro, x: ora.x, y: ora.y, scorri };
      giro = 0;
      ora.x = ora.y = 0;
      scorri = 0;
      renderer.setPixelRatio(1);
      renderer.setSize(larghezza, altezza, false);
      camera.aspect = larghezza / altezza;
      camera.updateProjectionMatrix();
      inquadra();
      posa();
      renderer.render(scene, camera);
      const url = canvas.toDataURL("image/png");
      giro = stato.giro;
      ora.x = stato.x;
      ora.y = stato.y;
      scorri = stato.scorri;
      misura();
      richiedi();
      return url;
    },
  };
}
