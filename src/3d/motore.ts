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
import { aspettoZone, creaMateriali, materialiFlangia } from "./materiali";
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
  /** chiamato dopo il primo fotogramma del pezzo (shader già compilati): da qui il canvas si può mostrare */
  onPronto?: () => void;
}
/**
 * Aspetto della scena:
 *  - "chiaro"  (predefinito) fondo chiaro, spigoli disegnati, ombra a terra: visori tecnici e miniature;
 *  - "vetrina" fondo trasparente (sotto c'è il fondo scuro della card), luce da studio scura con pannelli
 *              che si riflettono nel metallo, niente spigoli, rotazione lenta del pezzo: card con fotografia.
 */
export type Stile = "chiaro" | "vetrina";
/** Punto di vista di partenza (mm, Y in alto): quello della fotografia della card, così foto e 3D combaciano. */
export type Posa = { posizione: [number, number, number]; bersaglio: [number, number, number] };
export interface Esito {
  triangoli: number;
  avvisi: string[];
}
export interface Stato {
  config: Configurazione;
  quote: boolean;
  vista: VistaVisore;
  stile?: Stile;
  posa?: Posa | null;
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

/**
 * Studio fotografico scuro per lo stile «vetrina»: stanza blu notte e pannelli luminosi (softbox in alto,
 * controluce freddo dietro, due strisce ai lati, una schiarita bassa davanti). Solo colori: nessuna
 * immagine esterna. Serve soltanto a generare l'ambiente riflesso dal metallo.
 */
function studioScuro(): THREE.Scene {
  const s = new THREE.Scene();
  const stanza = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), new THREE.MeshBasicMaterial({ color: 0x2a323c, side: THREE.BackSide }));
  s.add(stanza);
  // sfumatura dall'alto (piena) al basso (quasi spenta): su una faccia piana di metallo si legge come un
  // riflesso che degrada, non come una tinta uniforme (che sembrerebbe vernice)
  const tela = document.createElement("canvas");
  tela.width = 4;
  tela.height = 64;
  const g = tela.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.45, "#8f8f8f");
  grad.addColorStop(1, "#1c1c1c");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  const sfumatura = new THREE.CanvasTexture(tela);
  sfumatura.colorSpace = THREE.SRGBColorSpace;
  const pannello = (w: number, h: number, pos: [number, number, number], colore: number, forza: number, sfumato = false) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colore).multiplyScalar(forza), map: sfumato ? sfumatura : null }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  pannello(14, 10, [0, 11, 1], 0xffffff, 5.5); // softbox grande in alto
  pannello(18, 7, [-2, 4.5, -11], 0xe6eeff, 6.5); // controluce freddo, largo e basso: è quello che le facce in alto riflettono
  pannello(7, 10, [-11, 3, 3], 0xffffff, 4.5); // softbox a sinistra
  pannello(2.4, 11, [11, 2, -2], 0xfff0da, 6); // striscia calda a destra
  pannello(12, 6, [3, 1.5, 11], 0xffffff, 2.4); // schiarita davanti
  // due cartoncini bassi (come nello studio dei render): sono quelli che le facce verticali riflettono
  pannello(15, 11, [-7, -5, 11.5], 0xfff8ee, 3.4, true);
  pannello(13, 10, [11.5, -5, -6], 0xfff8ee, 2.3, true);
  pannello(22, 22, [0, -11.5, 0], 0x556070, 1); // piano: schiarisce le facce che guardano in basso
  return s;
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
  // luce da studio pulita: un ambiente per stile, generato una volta sola per tutta la pagina e solo
  // quando serve, senza fermarla (gli shader si compilano in parallelo: vedi ambiente.ts)
  scene.environmentIntensity = 0.82;
  const ambienti: Partial<Record<Stile, Promise<THREE.Texture | null>>> = {};
  const ambienteDi = (stile: Stile): Promise<THREE.Texture | null> =>
    (ambienti[stile] ??= (() => {
      const studio = stile === "vetrina" ? studioScuro() : new RoomEnvironment();
      return ambienteSenzaBlocchi(renderer, studio, stile === "vetrina" ? 0.025 : 0.04)
        .then(
          (ambiente) => ambiente.texture as THREE.Texture | null,
          // senza ambiente resta la luce diretta
          () => null,
        )
        .finally(() => {
          studio.traverse((o) => {
            const mesh = o as THREE.Mesh;
            mesh.geometry?.dispose?.();
            const mat = mesh.material as (THREE.Material & { map?: THREE.Texture | null }) | undefined;
            mat?.map?.dispose();
            mat?.dispose?.();
          });
        });
    })());
  let stileOra: Stile | null = null;
  const applicaStile = (stile: Stile) => {
    if (stile === stileOra) return;
    stileOra = stile;
    const vetrina = stile === "vetrina";
    scene.background = vetrina ? null : sfondo;
    scene.environment = null;
    scene.environmentIntensity = vetrina ? 1 : 0.82;
    // AgX (lo stesso tono dei render fatti in Blender): le alte luci del metallo si schiariscono senza
    // diventare gialle sature, e il 3D resta dello stesso colore della fotografia
    renderer.toneMapping = vetrina ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
    renderer.toneMappingExposure = vetrina ? 1.0 : 1.05;
    luce.intensity = vetrina ? 0.35 : 1.1;
    void ambienteDi(stile).then((t) => {
      if (stileOra === stile) scene.environment = t;
    });
  };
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
  const anim = { da: new V3(), a: new V3(), inizio: 0, ms: 0, dolce: false };
  /** primo fotogramma del pezzo ancora da annunciare al titolare (onPronto) */
  let daAnnunciare = false;
  /** rotazione lenta del pezzo nello stile «vetrina»: parte dopo il primo fotogramma, con una rampa */
  const giro = { angolo: 0, inizio: 0, ultimo: 0 };
  let trascina = false;
  let inVista = true;
  /** vero mentre si scatta un'immagine ferma (miniature, immagini della home) */
  let scatto = false;
  const VEL_GIRO = 0.2; // rad/s: un giro in mezzo minuto
  const fermo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    const stile = stileOra ?? "chiaro";
    const fatto = () => {
      inCompilazione = false;
      richiedi();
    };
    // prima l'ambiente (i programmi dei materiali dipendono da lui), poi gli shader del pezzo
    ambienteDi(stile)
      .then((t) => {
        if (stileOra === stile) scene.environment = t;
        return entro(renderer.compileAsync(scene, camera));
      })
      .then(fatto, fatto);
  };
  /** Il pezzo gira attorno all'asse verticale che passa per il punto guardato: camera e luci restano ferme. */
  const ruota = (ora: number): boolean => {
    if (stato?.stile !== "vetrina" || !gruppo || fermo()) return false;
    if (!inVista) return false;
    const dt = Math.min(0.05, Math.max(0, (ora - giro.ultimo) / 1000));
    giro.ultimo = ora;
    if (trascina) {
      // mentre si trascina il pezzo sta fermo; al rilascio riparte piano
      giro.inizio = ora - 300;
      return true;
    }
    const k = THREE.MathUtils.clamp((ora - giro.inizio - 650) / 1600, 0, 1);
    giro.angolo += VEL_GIRO * k * k * (3 - 2 * k) * dt;
    const c = controls.target;
    const cos = Math.cos(giro.angolo);
    const sin = Math.sin(giro.angolo);
    gruppo.rotation.y = giro.angolo;
    gruppo.position.set(c.x - (c.x * cos + c.z * sin), 0, c.z - (-c.x * sin + c.z * cos));
    return true;
  };
  const disegna = () => {
    frame = 0;
    if (inCompilazione) return;
    let ancora = false;
    if (anim.ms) {
      // l'animazione può avere una partenza ritardata (inizio nel futuro): fino ad allora resta ferma
      const k = THREE.MathUtils.clamp((performance.now() - anim.inizio) / anim.ms, 0, 1);
      const e = anim.dolce ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(anim.da, anim.a, e);
      if (k >= 1) anim.ms = 0;
      else ancora = true;
    }
    if (controls.update()) ancora = true;
    if (ruota(performance.now())) ancora = true;
    luce.position.copy(camera.position).add(new V3(0, raggio * 2, 0));
    sistemaEtichette(canvas.clientWidth, canvas.clientHeight);
    renderer.render(scene, camera);
    fotogrammi++;
    if (daAnnunciare && titolare) {
      daAnnunciare = false;
      const ora = performance.now();
      giro.inizio = ora;
      giro.ultimo = ora;
      allarga();
      titolare.onPronto?.();
      ancora = true;
    }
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
  /**
   * Distanza a cui il pezzo resta tutto nel riquadro MENTRE GIRA attorno all'asse verticale per `perno`,
   * guardato dalla direzione `dir`: si inquadra il cilindro spazzato dal pezzo, non la sua sfera
   * (un pezzo lungo e basso riempie meglio la card).
   */
  const _lato = new V3();
  const _su = new V3();
  const distanzaGiro = (perno: THREE.Vector3, dir: THREE.Vector3): number => {
    if (!ingombro) return distanzaPer(raggio);
    let r = 0;
    for (const x of [ingombro.min.x, ingombro.max.x]) for (const z of [ingombro.min.z, ingombro.max.z]) r = Math.max(r, Math.hypot(x - perno.x, z - perno.z));
    _lato.crossVectors(new V3(0, 1, 0), dir).normalize();
    _su.crossVectors(dir, _lato).normalize();
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * 0.95;
    const tanO = tanV * camera.aspect;
    let d = 0;
    for (const y of [ingombro.min.y - perno.y, ingombro.max.y - perno.y]) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        _p.set(Math.cos(a) * r, y, Math.sin(a) * r);
        const z = _p.dot(dir);
        d = Math.max(d, z + Math.abs(_p.dot(_lato)) / tanO, z + Math.abs(_p.dot(_su)) / tanV);
      }
    }
    return d;
  };
  /** Vetrina: se dalla posa della foto il pezzo, girando, uscirebbe dal riquadro, la camera arretra piano. */
  const allarga = () => {
    if (stato?.stile !== "vetrina" || fermo()) return;
    const dir = camera.position.clone().sub(controls.target);
    const ora = dir.length();
    const serve = distanzaGiro(controls.target, dir.normalize());
    if (serve <= ora * 1.02) return;
    controls.maxDistance = Math.max(controls.maxDistance, serve * 3);
    camera.far = Math.max(camera.far, serve * 8);
    camera.updateProjectionMatrix();
    // parte insieme alla rotazione e con la stessa dolcezza (accelera e rallenta)
    Object.assign(anim, { da: camera.position.clone(), a: controls.target.clone().addScaledVector(dir, serve), inizio: performance.now() + 600, ms: 2200, dolce: true });
  };
  const inquadra = (vista: VistaVisore, animata: boolean) => {
    const vetrina = stato?.stile === "vetrina";
    const posa = vetrina ? stato?.posa : null;
    let d = distanzaPer(raggio);
    let posizione: THREE.Vector3;
    if (posa) {
      controls.target.set(...posa.bersaglio);
      posizione = new V3(...posa.posizione);
      d = posizione.distanceTo(controls.target);
    } else {
      controls.target.copy(centro);
      // lo scatto di un'immagine ferma (scatta) inquadra il pezzo com'è, non il suo giro
      if (vetrina && !scatto) d = distanzaGiro(centro, DIREZIONI[vista]);
      posizione = centro.clone().addScaledVector(DIREZIONI[vista], d);
    }
    controls.minDistance = d * 0.25;
    controls.maxDistance = d * 3;
    camera.near = Math.max(0.5, d / 200);
    camera.far = d * 8;
    camera.updateProjectionMatrix();
    if (animata && !fermo()) Object.assign(anim, { da: camera.position.clone(), a: posizione, inizio: performance.now(), ms: 380, dolce: false });
    else {
      anim.ms = 0;
      camera.position.copy(posizione);
    }
    camera.up.set(0, 1, 0);
    // di fronte e di lato il piano dell'ombra si vedrebbe di taglio (una riga scura)
    ombra.visible = vista === "iso" && !vetrina;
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
  let larghezzaVista = 0;
  let altezzaVista = 0;
  const ro = new ResizeObserver(() => {
    if (!titolare || !stato) return;
    const w = titolare.el.clientWidth;
    const h = titolare.el.clientHeight;
    // stessa misura di prima: niente da rifare (e la camera resta dove l'ha messa chi guarda)
    if (w === larghezzaVista && h === altezzaVista) return;
    larghezzaVista = w;
    altezzaVista = h;
    misura();
    inquadra(stato.vista, false);
    if (stato.stile === "vetrina" && !daAnnunciare) allarga();
  });
  /** fuori dallo schermo la rotazione si ferma (nessun fotogramma sprecato) e riparte al ritorno */
  const io = new IntersectionObserver((voci) => {
    inVista = voci[voci.length - 1]?.isIntersecting ?? true;
    if (inVista) {
      giro.ultimo = performance.now();
      richiedi();
    }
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
    ingombro = null;
    giro.angolo = 0;
  };
  /** scatola del pezzo in scena (senza rotazione): serve a inquadrarlo mentre gira */
  let ingombro: THREE.Box3 | null = null;

  const quoteVisibili = (m: Modello, s: Stato) => m.quote.filter((q) => (s.vista === "iso" ? q.in3d !== false : q.viste.includes(s.vista)));

  const componi = (s: Stato): Esito => {
    svuota();
    const m = costruisciModello(s.config, cat);
    const aspetto = aspettoZone(s.config, cat);
    modello = m;
    const zone = creaMateriali(aspetto);
    materiali = zone;
    // flange: contorno come il corpo (vernice compresa, 07/12/2026), faccia di accoppiamento sempre metallo
    const perFlange = materialiFlangia(zone, aspetto);
    usaEGetta.push(perFlange[1]);
    const vetrina = s.stile === "vetrina";
    if (vetrina) {
      // metallo un poco più lucido: i pannelli dello studio si leggono come riflessi netti
      for (const mat of [...zone, perFlange[1]]) if (mat.metalness > 0.5) mat.roughness = Math.max(0.14, mat.roughness * 0.82);
      // l'interno della guida vede solo se stesso: senza questo rifletterebbe lo studio come una faccia
      // esterna e la bocca sembrerebbe illuminata da dentro (nella fotografia è in ombra)
      zone[0].color.multiplyScalar(0.13);
      zone[0].roughness = 0.6;
    }
    const g = new THREE.Group();
    const box = new THREE.Box3();
    const spigoli = new THREE.LineBasicMaterial({ color: COLORE_SPIGOLI, transparent: true, opacity: 0.42 });
    usaEGetta.push(spigoli);
    for (const parte of m.parti) {
      const mesh = new THREE.Mesh(parte.geometria, parte.ruolo === "flangia" ? perFlange : zone);
      mesh.name = parte.nome;
      g.add(mesh);
      box.union(parte.geometria.boundingBox!);
      // in vetrina niente spigoli disegnati: il pezzo deve sembrare una fotografia
      if (!vetrina && parte.geometria.getAttribute("position").count / 3 <= MAX_TRI_SPIGOLI) {
        const bordi = new THREE.EdgesGeometry(parte.geometria, 30);
        usaEGetta.push(bordi);
        g.add(new THREE.LineSegments(bordi, spigoli));
      }
    }
    const sfera = box.getBoundingSphere(new THREE.Sphere());
    ingombro = box.clone();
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
    const lati = box.getSize(new V3());
    ombra.scale.set(lati.x * 1.9 + sfera.radius * 0.7, lati.z * 1.5 + sfera.radius * 0.7, 1);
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
  canvas.addEventListener("pointerdown", () => {
    attivo = true;
    trascina = true;
    // chi prende il pezzo in mano ferma l'arretramento automatico della camera
    anim.ms = 0;
  });
  const fuori = (e: PointerEvent) => {
    if (e.target !== canvas) attivo = false;
  };
  window.addEventListener("pointerdown", fuori, { passive: true });
  const lascia = () => {
    if (!trascina) return;
    trascina = false;
    richiedi();
  };
  window.addEventListener("pointerup", lascia, { passive: true });
  window.addEventListener("pointercancel", lascia, { passive: true });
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
    io.disconnect();
    canvas.remove();
    titolare = null;
    stato = null;
    attivo = false;
    trascina = false;
    inVista = true;
    daAnnunciare = false;
    anim.ms = 0;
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
        larghezzaVista = chi.el.clientWidth;
        altezzaVista = chi.el.clientHeight;
        ro.observe(chi.el);
        io.observe(chi.el);
        misura();
      }
      const stile = s.stile ?? "chiaro";
      const cambiaStile = stile !== (stato?.stile ?? "chiaro") || stile !== stileOra;
      applicaStile(stile);
      const cambiaPezzo = !stato || cambiaStile || JSON.stringify(stato.config) !== JSON.stringify(s.config) || stato.quote !== s.quote || (s.quote && stato.vista !== s.vista);
      const cambiaVista = !stato || stato.vista !== s.vista;
      if (cambiaPezzo) {
        ultimoEsito = componi(s);
        compila();
      }
      if (nuovo || cambiaPezzo) daAnnunciare = true;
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
    /** Il visore torna alla sua immagine: riceve l'ultimo fotogramma (onCeduto) e lascia il canvas. */
    congeda(chi: Titolare) {
      if (titolare === chi) cedi();
    },
    /** Prepara in anticipo l'ambiente di uno stile (nel tempo libero del browser): il primo 3D parte subito. */
    prepara(stile: Stile) {
      void ambienteDi(stile);
    },
    /**
     * Immagine PNG di una configurazione (miniature): stessa scena, sfondo trasparente.
     * Funziona anche senza visore attivo; se ce n'è uno, dopo lo scatto torna com'era.
     */
    async scatta(config: Configurazione, opz: { larghezza: number; altezza: number; vista?: VistaVisore; quote?: boolean; trasparente?: boolean; stile?: Stile }): Promise<string> {
      const stile = opz.stile ?? "chiaro";
      const ambiente = await ambienteDi(stile);
      const prima = { titolare, stato };
      const finto: Titolare = { el: document.createElement("div") };
      if (titolare) stacca();
      applicaStile(stile);
      scene.environment = ambiente;
      titolare = finto;
      const s: Stato = { config, quote: Boolean(opz.quote), vista: opz.vista ?? "iso", stile };
      renderer.setPixelRatio(1);
      renderer.setSize(opz.larghezza, opz.altezza, false);
      camera.aspect = opz.larghezza / opz.altezza;
      camera.updateProjectionMatrix();
      componi(s);
      stato = s;
      scatto = true;
      inquadra(s.vista, false);
      scatto = false;
      cancelAnimationFrame(frame);
      frame = 0;
      if (sprites.length) {
        const k = (22 / opz.altezza) * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        for (const e of sprites) e.sprite.scale.set(k * e.rapporto, k, 1);
      }
      scene.background = opz.trasparente === false && stile === "chiaro" ? sfondo : null;
      ombra.visible = opz.trasparente === false && s.vista === "iso" && stile === "chiaro";
      controls.update();
      luce.position.copy(camera.position).add(new V3(0, raggio * 2, 0));
      sistemaEtichette(opz.larghezza, opz.altezza);
      renderer.render(scene, camera);
      const url = canvas.toDataURL("image/png");
      scene.background = stile === "chiaro" ? sfondo : null;
      titolare = null;
      stato = null;
      daAnnunciare = false;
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
        /** distanza della camera dal punto guardato e angolo della rotazione lenta (stile vetrina) */
        distanza: camera.position.distanceTo(controls.target),
        giro: giro.angolo,
        ingombro: ingombro ? [ingombro.min.toArray(), ingombro.max.toArray()] : null,
        bersaglio: controls.target.toArray(),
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
