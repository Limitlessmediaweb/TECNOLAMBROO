/**
 * Motore di rendering condiviso: UN SOLO renderer WebGL per pagina, riusato da tutti i visori.
 * Solo browser: questo file (e three.js con lui) arriva con import dinamico da Viewer3D.
 *
 *  - render on demand: si disegna un fotogramma solo quando cambia qualcosa (camera, modello, quote);
 *    a scena ferma non gira nessun ciclo;
 *  - a ogni cambio di configurazione geometrie, materiali e texture del pezzo precedente vengono
 *    liberati con dispose();
 *  - pixel ratio massimo 2 (1,5 su telefono);
 *  - se un secondo visore si attiva, il primo riceve una fotografia del suo ultimo fotogramma e
 *    cede il canvas (un solo contesto WebGL, sempre).
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ambienteSenzaBlocchi, entro } from "./ambiente";
import type { Configurazione } from "@/data/types";
import { CATALOGO } from "./dati";
import { aspettoZone, creaMateriali } from "./materiali";
import { costruisciModello, liberaModello } from "./modello";
import { disegnaQuota } from "./quote";

/**
 * Decisione del titolare (05/12/2026): sul sito il 3D è generico e NON mostra nessuna quota.
 * Il codice delle quote resta per i disegni interni; qui è spento per tutti i visori e le fotografie.
 */
const QUOTE_NEL_3D: boolean = false;
import type { Catalogo, Modello, Vista } from "./tipi";

const V3 = THREE.Vector3;
type VistaVisore = Exclude<Vista, "alto">;

export interface Titolare {
  /** contenitore in cui va il canvas */
  el: HTMLElement;
  /** chiamato quando il canvas passa a un altro visore: `foto` è l'ultimo fotogramma (data URL) */
  onCeduto?: (foto: string | null) => void;
}
export interface Esito {
  triangoli: number;
  avvisi: string[];
}
export interface Stato {
  config: Configurazione;
  quote: boolean;
  vista: VistaVisore;
}

const SFONDO = 0xf2f4f6;
const COLORE_QUOTE = 0x0057b8;
const COLORE_SPIGOLI = 0x1b2430;
const FOV = 22;
/** oltre questi triangoli gli spigoli non si disegnano (ondulazioni delle flessibili) */
const MAX_TRI_SPIGOLI = 4000;

const telefono = () => window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
const pixelRatio = () => Math.min(window.devicePixelRatio || 1, telefono() ? 1.5 : 2);

/** Direzione della camera (dal centro del pezzo verso la camera) per ogni vista. */
const DIREZIONI: Record<VistaVisore, THREE.Vector3> = {
  iso: new V3(0.74, 0.5, 0.9).normalize(),
  fronte: new V3(0, 0, 1),
  lato: new V3(1, 0, 0),
};

function etichetta(testo: string, dpr: number): { sprite: THREE.Sprite; rapporto: number } {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d")!;
  const corpo = 26 * dpr;
  const font = `600 ${corpo}px ui-sans-serif, system-ui, "Segoe UI", Arial, sans-serif`;
  g.font = font;
  const padX = 10 * dpr;
  const w = Math.ceil(g.measureText(testo).width + padX * 2);
  const h = Math.ceil(corpo * 1.5);
  canvas.width = w;
  canvas.height = h;
  g.font = font;
  g.fillStyle = "rgba(255,255,255,0.94)";
  g.strokeStyle = "#0057b8";
  g.lineWidth = 1.5 * dpr;
  g.beginPath();
  g.roundRect(g.lineWidth, g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2, 6 * dpr);
  g.fill();
  g.stroke();
  g.fillStyle = "#0b2a4a";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(testo, w / 2, h / 2 + dpr);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false }));
  sprite.renderOrder = 20;
  return { sprite, rapporto: w / h };
}

function ombraATerra(): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, "rgba(20,28,40,0.26)");
  grad.addColorStop(0.55, "rgba(20,28,40,0.08)");
  grad.addColorStop(1, "rgba(20,28,40,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = -1;
  return m;
}

function creaMotore(cat: Catalogo) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(pixelRatio());
  // niente controlli sincroni sugli shader: con il controllo acceso la pagina resta ferma finché il
  // driver video non ha finito di compilare (era la causa dei blocchi del sito, vedi DUBBI-B.md)
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0xffffff, 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;outline:none";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const sfondo = new THREE.Color(SFONDO);
  scene.background = sfondo;
  // luce da studio pulita: ambiente generato una volta sola per tutta la pagina, senza fermarla
  // (gli shader si compilano in parallelo: vedi ambiente.ts)
  const stanza = new RoomEnvironment();
  scene.environmentIntensity = 0.82;
  const ambientePronto: Promise<void> = ambienteSenzaBlocchi(renderer, stanza, 0.04)
    .then((ambiente) => {
      scene.environment = ambiente.texture;
    })
    .catch(() => {
      // senza ambiente resta la luce diretta
    })
    .finally(() => {
      stanza.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose?.();
        (mesh.material as THREE.Material | undefined)?.dispose?.();
      });
    });
  const luce = new THREE.DirectionalLight(0xffffff, 1.1);
  scene.add(luce);
  const ombra = ombraATerra();
  scene.add(ombra);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.enablePan = false;
  controls.zoomSpeed = 0.9;
  canvas.style.touchAction = "pan-y";

  let titolare: Titolare | null = null;
  let stato: Stato | null = null;
  let modello: Modello | null = null;
  let gruppo: THREE.Group | null = null;
  let materiali: THREE.Material[] = [];
  let usaEGetta: { dispose: () => void }[] = [];
  let sprites: { sprite: THREE.Sprite; rapporto: number }[] = [];
  let centro = new V3();
  let raggio = 50;
  let attivo = false;
  let frame = 0;
  let fotogrammi = 0;
  let ultimoEsito: Esito = { triangoli: 0, avvisi: [] };
  const anim = { da: new V3(), a: new V3(), inizio: 0, ms: 0 };

  /**
   * Etichette sempre leggibili: se due si sovrappongono a schermo, la seconda si sposta attorno al
   * suo punto (sopra, sotto, a lato) finché trova posto. Pochi calcoli, solo quando si ridisegna.
   */
  const _p = new V3();
  const PROVE: [number, number][] = [[0.5, 0.5], [0.5, -0.8], [0.5, 1.8], [-0.15, 0.5], [1.15, 0.5], [0.5, -2.1], [0.5, 3.1], [-0.15, -0.8], [1.15, 1.8]];
  const sistemaEtichette = (w: number, h: number) => {
    if (sprites.length < 2) return;
    const posti: [number, number, number, number][] = [];
    const alto = 22 + 4;
    for (const e of sprites) {
      _p.copy(e.sprite.position).project(camera);
      const cx = (_p.x * 0.5 + 0.5) * w;
      const cy = (-_p.y * 0.5 + 0.5) * h;
      const largo = 22 * e.rapporto + 4;
      let scelta = PROVE[0];
      let posto: [number, number, number, number] | null = null;
      for (const prova of PROVE) {
        const x0 = cx - prova[0] * largo;
        const y0 = cy - (1 - prova[1]) * alto;
        const r: [number, number, number, number] = [x0, y0, x0 + largo, y0 + alto];
        if (!posto) posto = r;
        if (!posti.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) {
          scelta = prova;
          posto = r;
          break;
        }
      }
      e.sprite.center.set(scelta[0], scelta[1]);
      posti.push(posto!);
    }
  };

  /* ------------------------------------------------------ render on demand */
  /** vero mentre gli shader del pezzo appena composto si stanno compilando (in parallelo, pagina libera) */
  let inCompilazione = false;
  const compila = () => {
    inCompilazione = true;
    const fatto = () => {
      inCompilazione = false;
      richiedi();
    };
    // prima l'ambiente (i programmi dei materiali dipendono da lui), poi gli shader del pezzo
    ambientePronto.then(() => entro(renderer.compileAsync(scene, camera))).then(fatto, fatto);
  };
  const disegna = () => {
    frame = 0;
    if (inCompilazione) return;
    let ancora = false;
    if (anim.ms) {
      const k = Math.min(1, (performance.now() - anim.inizio) / anim.ms);
      const e = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(anim.da, anim.a, e);
      if (k >= 1) anim.ms = 0;
      else ancora = true;
    }
    if (controls.update()) ancora = true;
    luce.position.copy(camera.position).add(new V3(0, raggio * 2, 0));
    sistemaEtichette(canvas.clientWidth, canvas.clientHeight);
    renderer.render(scene, camera);
    fotogrammi++;
    if (ancora) richiedi();
  };
  const richiedi = () => {
    if (!frame && titolare) frame = requestAnimationFrame(disegna);
  };
  controls.addEventListener("change", richiedi);

  /* ------------------------------------------------------------ inquadrare */
  const distanzaPer = (r: number) => {
    const meta = THREE.MathUtils.degToRad(FOV / 2);
    const metaOrizz = Math.atan(Math.tan(meta) * camera.aspect);
    return (r / Math.sin(Math.min(meta, metaOrizz))) * 1.04;
  };
  const inquadra = (vista: VistaVisore, animata: boolean) => {
    const d = distanzaPer(raggio);
    const posizione = centro.clone().addScaledVector(DIREZIONI[vista], d);
    controls.target.copy(centro);
    controls.minDistance = d * 0.25;
    controls.maxDistance = d * 3;
    camera.near = Math.max(0.5, d / 200);
    camera.far = d * 8;
    camera.updateProjectionMatrix();
    const fermo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (animata && !fermo) Object.assign(anim, { da: camera.position.clone(), a: posizione, inizio: performance.now(), ms: 380 });
    else {
      anim.ms = 0;
      camera.position.copy(posizione);
    }
    camera.up.set(0, 1, 0);
    // di fronte e di lato il piano dell'ombra si vedrebbe di taglio (una riga scura)
    ombra.visible = vista === "iso";
    scalaEtichette();
    richiedi();
  };
  /** Le etichette hanno altezza fissa in pixel (sizeAttenuation: false), qualunque sia lo zoom. */
  const scalaEtichette = () => {
    const altoPx = canvas.clientHeight || 1;
    const s = (22 / altoPx) * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    for (const e of sprites) e.sprite.scale.set(s * e.rapporto, s, 1);
  };
  const misura = () => {
    if (!titolare) return;
    const w = titolare.el.clientWidth || 1;
    const h = titolare.el.clientHeight || 1;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    scalaEtichette();
    richiedi();
  };
  const ro = new ResizeObserver(() => {
    if (!titolare || !stato) return;
    misura();
    inquadra(stato.vista, false);
  });

  /* ------------------------------------------------------- pezzo in scena */
  const svuota = () => {
    if (gruppo) scene.remove(gruppo);
    gruppo = null;
    for (const x of usaEGetta) x.dispose();
    usaEGetta = [];
    for (const m of materiali) m.dispose();
    materiali = [];
    sprites = [];
    if (modello) liberaModello(modello);
    modello = null;
  };

  const quoteVisibili = (m: Modello, s: Stato) => m.quote.filter((q) => (s.vista === "iso" ? q.in3d !== false : q.viste.includes(s.vista)));

  const componi = (s: Stato): Esito => {
    svuota();
    const m = costruisciModello(s.config, cat);
    const aspetto = aspettoZone(s.config, cat);
    modello = m;
    materiali = creaMateriali(aspetto);
    const g = new THREE.Group();
    const box = new THREE.Box3();
    const spigoli = new THREE.LineBasicMaterial({ color: COLORE_SPIGOLI, transparent: true, opacity: 0.42 });
    usaEGetta.push(spigoli);
    for (const parte of m.parti) {
      const mesh = new THREE.Mesh(parte.geometria, materiali);
      mesh.name = parte.nome;
      g.add(mesh);
      box.union(parte.geometria.boundingBox!);
      if (parte.geometria.getAttribute("position").count / 3 <= MAX_TRI_SPIGOLI) {
        const bordi = new THREE.EdgesGeometry(parte.geometria, 30);
        usaEGetta.push(bordi);
        g.add(new THREE.LineSegments(bordi, spigoli));
      }
    }
    const sfera = box.getBoundingSphere(new THREE.Sphere());
    if (QUOTE_NEL_3D && s.quote) {
      const f = sfera.radius * 0.05;
      const punti: number[] = [];
      const dpr = pixelRatio();
      for (const q of quoteVisibili(m, s)) {
        const d = disegnaQuota(q, f);
        for (const [a, b] of d.segmenti) {
          punti.push(a.x, a.y, a.z, b.x, b.y, b.z);
          box.expandByPoint(a).expandByPoint(b);
        }
        const e = etichetta(d.testo, dpr);
        e.sprite.position.copy(d.ancora);
        e.sprite.userData.quota = d.testo;
        box.expandByPoint(d.ancora);
        g.add(e.sprite);
        sprites.push(e);
        usaEGetta.push(e.sprite.material.map!, e.sprite.material);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(punti, 3));
      const mat = new THREE.LineBasicMaterial({ color: COLORE_QUOTE, depthTest: false, transparent: true });
      const linee = new THREE.LineSegments(geo, mat);
      linee.renderOrder = 10;
      linee.name = "Quote";
      g.add(linee);
      usaEGetta.push(geo, mat);
    }
    const sferaTutto = box.getBoundingSphere(new THREE.Sphere());
    centro = sferaTutto.center.clone();
    raggio = Math.max(sferaTutto.radius, 1);
    ombra.position.set(sfera.center.x, box.min.y - sfera.radius * 0.02, sfera.center.z);
    const ingombro = box.getSize(new V3());
    ombra.scale.set(ingombro.x * 1.9 + sfera.radius * 0.7, ingombro.z * 1.5 + sfera.radius * 0.7, 1);
    scene.add(g);
    gruppo = g;
    return { triangoli: m.triangoli, avvisi: [...m.avvisi, ...aspetto.avvisi] };
  };

  /* --------------------------------------------- rotella solo a visore attivo */
  const suRotella = (e: WheelEvent) => {
    // senza clic dentro il visore la rotella scorre la pagina (niente zoom a sorpresa)
    if (!attivo && !e.ctrlKey) e.stopImmediatePropagation();
  };
  canvas.addEventListener("wheel", suRotella, { capture: true });
  canvas.addEventListener("pointerdown", () => (attivo = true));
  const fuori = (e: PointerEvent) => {
    if (e.target !== canvas) attivo = false;
  };
  window.addEventListener("pointerdown", fuori, { passive: true });
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", richiedi);

  const cedi = () => {
    if (!titolare) return;
    let foto: string | null = null;
    try {
      renderer.render(scene, camera);
      foto = canvas.toDataURL("image/webp", 0.86);
    } catch {
      foto = null;
    }
    const prima = titolare;
    stacca();
    prima.onCeduto?.(foto);
  };
  const stacca = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    ro.disconnect();
    canvas.remove();
    titolare = null;
    stato = null;
    attivo = false;
    svuota();
  };

  return {
    /** Mostra la configurazione nel contenitore del titolare (che diventa l'unico visore attivo). */
    mostra(chi: Titolare, s: Stato): Esito {
      if (titolare && titolare !== chi) cedi();
      const nuovo = titolare !== chi;
      if (nuovo) {
        titolare = chi;
        chi.el.appendChild(canvas);
        ro.observe(chi.el);
        misura();
      }
      const cambiaPezzo = !stato || JSON.stringify(stato.config) !== JSON.stringify(s.config) || stato.quote !== s.quote || (s.quote && stato.vista !== s.vista);
      const cambiaVista = !stato || stato.vista !== s.vista;
      if (cambiaPezzo) {
        ultimoEsito = componi(s);
        compila();
      }
      const esito = ultimoEsito;
      const primaVolta = nuovo || !stato;
      stato = s;
      if (primaVolta || cambiaVista) inquadra(s.vista, !primaVolta);
      else if (cambiaPezzo) {
        // stesso punto di vista, pezzo nuovo: si riadatta solo la distanza
        const dir = camera.position.clone().sub(controls.target).normalize();
        controls.target.copy(centro);
        camera.position.copy(centro).addScaledVector(dir, distanzaPer(raggio));
        scalaEtichette();
      }
      richiedi();
      return esito;
    },
    attivoPer(chi: Titolare) {
      return titolare === chi;
    },
    zoom(fattore: number) {
      const dir = camera.position.clone().sub(controls.target);
      const d = THREE.MathUtils.clamp(dir.length() * fattore, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).addScaledVector(dir.normalize(), d);
      richiedi();
    },
    /** Torna alla vista iniziale. */
    reset() {
      if (stato) inquadra(stato.vista, true);
    },
    /** Il visore viene smontato: il canvas resta in memoria per il prossimo, il pezzo viene liberato. */
    rilascia(chi: Titolare) {
      if (titolare === chi) stacca();
    },
    /**
     * Immagine PNG di una configurazione (miniature): stessa scena, sfondo trasparente.
     * Funziona anche senza visore attivo; se ce n'è uno, dopo lo scatto torna com'era.
     */
    async scatta(config: Configurazione, opz: { larghezza: number; altezza: number; vista?: VistaVisore; quote?: boolean; trasparente?: boolean }): Promise<string> {
      await ambientePronto;
      const prima = { titolare, stato };
      const finto: Titolare = { el: document.createElement("div") };
      if (titolare) stacca();
      titolare = finto;
      const s: Stato = { config, quote: Boolean(opz.quote), vista: opz.vista ?? "iso" };
      renderer.setPixelRatio(1);
      renderer.setSize(opz.larghezza, opz.altezza, false);
      camera.aspect = opz.larghezza / opz.altezza;
      camera.updateProjectionMatrix();
      componi(s);
      stato = s;
      inquadra(s.vista, false);
      cancelAnimationFrame(frame);
      frame = 0;
      if (sprites.length) {
        const k = (22 / opz.altezza) * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        for (const e of sprites) e.sprite.scale.set(k * e.rapporto, k, 1);
      }
      scene.background = opz.trasparente === false ? sfondo : null;
      ombra.visible = opz.trasparente === false && s.vista === "iso";
      controls.update();
      luce.position.copy(camera.position).add(new V3(0, raggio * 2, 0));
      sistemaEtichette(opz.larghezza, opz.altezza);
      renderer.render(scene, camera);
      const url = canvas.toDataURL("image/png");
      scene.background = sfondo;
      titolare = null;
      stato = null;
      svuota();
      if (prima.titolare && prima.stato) this.mostra(prima.titolare, prima.stato);
      return url;
    },
    /** Numeri per i controlli di memoria: tutto deve tornare uguale dopo ogni cambio di pezzo. */
    info() {
      return {
        geometrie: renderer.info.memory.geometries,
        texture: renderer.info.memory.textures,
        programmi: renderer.info.programs?.length ?? 0,
        fotogrammi,
        triangoli: modello?.triangoli ?? 0,
        pixelRatio: renderer.getPixelRatio(),
        /** colore e metallicità delle zone in scena: interno, esterno, faccia, gomma */
        zone: (materiali as THREE.MeshStandardMaterial[]).map((m) => ({ nome: m.name, colore: `#${m.color.getHexString()}`, metallo: m.metalness })),
      };
    },
    /** Testi delle quote in scena (per i test). */
    quoteInScena(): string[] {
      return sprites.map((e) => String(e.sprite.userData.quota));
    },
  };
}

export type Motore = ReturnType<typeof creaMotore>;

declare global {
  interface Window {
    __tl3d?: Motore;
    __tl3dContesti?: number;
  }
}

/** L'unico motore della pagina: creato al primo uso, poi sempre lo stesso. */
export function prendiMotore(): Motore {
  if (!window.__tl3d) {
    window.__tl3d = creaMotore(CATALOGO);
    window.__tl3dContesti = (window.__tl3dContesti ?? 0) + 1;
  }
  return window.__tl3d;
}
