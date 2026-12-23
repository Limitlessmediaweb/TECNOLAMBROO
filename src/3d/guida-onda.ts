/**
 * «Dentro la guida» (home, 23/12/2026): un tratto dritto WR-90 con due flange UBR 100 che ruota piano
 * seguendo lo scorrimento; la parete verso chi guarda diventa trasparente e dentro si vede avanzare il
 * campo elettrico del modo fondamentale TE10.
 *
 *  - Geometria e materiali sono quelli del visore (costruisciModello, creaMateriali): sezione, parete e
 *    flangia arrivano dai dati del sito (src/data/wr.ts, src/data/flange.ts), qui non c'è nessuna quota.
 *  - L'onda è fisica da manuale, non un dato di catalogo: E ∝ sin(πx/a)·cos(βz − ωt), massimo al centro
 *    del lato largo e zero sulle pareti strette. La lunghezza d'onda in guida è calcolata dal lato «a»
 *    alla frequenza di centro banda; l'ampiezza è solo grafica (non in scala).
 *  - Un solo renderer, creato da GuidaOnda.tsx quando la sezione si avvicina allo schermo; disegna solo
 *    mentre la sezione è visibile e la scheda del browser è in primo piano.
 *  - Lo scroll non muove niente da solo: il listener non c'è, la posizione si legge nel fotogramma.
 */
import * as THREE from "three";
import type { Configurazione } from "@/data/types";
import { ambienteSenzaBlocchi, entro } from "./ambiente";
import { CONFIG_GUIDA } from "./config-guida";
import { CATALOGO, sezioneDi } from "./dati";
import { aspettoZone, creaMateriali, materialiFlangia } from "./materiali";
import { costruisciModello, liberaModello } from "./modello";

const FOV = 24;
/** velocità della luce in mm·GHz */
const C = 299.792458;
/** rotazione lenta anche a pagina ferma: un giro ogni 3 minuti circa */
const DERIVA = (Math.PI * 2) / 180;

export interface ScenaGuida {
  ferma(): void;
  /** PNG trasparente a un dato punto dello scorrimento (solo per generare l'immagine statica) */
  foto(larghezza: number, altezza: number, avanzamento: number): string;
}

export interface OpzioniGuida {
  /** telefono o tablet: meno pixel e maglia dell'onda più rada */
  leggero: boolean;
  /** frequenza a cui è disegnata l'onda (GHz): il centro della banda della misura */
  frequenza: number;
  /** avanzamento dello scorrimento, da 0 (la sezione entra) a 1 (esce) */
  avanzamento: () => number;
  onPronto?: () => void;
}

const limita = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
const gradino = (da: number, a: number, x: number) => {
  const t = limita((x - da) / (a - da));
  return t * t * (3 - 2 * t);
};

const VERTICE = /* glsl */ `
  uniform float uFase;
  uniform float uOnde;
  uniform float uAmpiezza;
  uniform float uVerso;
  varying float vCampo;
  varying vec2 vUv;
  void main() {
    // TE10: mezza sinusoide sul lato largo, onda che avanza lungo la guida
    float campo = sin(3.14159265 * uv.x) * cos(6.2831853 * uOnde * uv.y - uFase);
    vCampo = campo * uVerso;
    vUv = uv;
    vec3 p = position;
    p.y += campo * uAmpiezza * uVerso;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const FRAMMENTO = /* glsl */ `
  uniform float uAcceso;
  uniform float uForza;
  uniform vec3 uRame;
  uniform vec3 uAzzurro;
  varying float vCampo;
  varying vec2 vUv;
  void main() {
    float forza = abs(vCampo);
    vec3 colore = mix(uAzzurro, uRame, smoothstep(-0.35, 0.35, vCampo));
    // reticolo sottile: fa leggere la superficie come una misura, non come una fiamma
    float righe = max(smoothstep(0.9, 1.0, abs(sin(vUv.x * 3.14159265 * 6.0))), smoothstep(0.94, 1.0, abs(sin(vUv.y * 3.14159265 * 36.0))));
    // sfuma alle due bocche: l'onda entra ed esce dalle flange senza un taglio netto
    float bocche = smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
    float alfa = (0.07 + 0.6 * forza * forza + 0.3 * righe * (0.2 + forza)) * uForza * uAcceso * bocche;
    gl_FragColor = vec4(colore * (0.5 + 0.6 * forza), alfa);
  }
`;

/** Lo studio che il metallo riflette: scatola scura, un bank dall'alto, una lama calda, una fredda, un riempimento. */
function studio(): THREE.Scene {
  const s = new THREE.Scene();
  const pannello = (colore: number, forza: number, w: number, h: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colore).multiplyScalar(forza), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x4a545f, side: THREE.BackSide })));
  pannello(0xfff1dc, 7, 9, 9, [0, 9, 2]);
  pannello(0xffd2a0, 14, 2.2, 10, [9, 2, 3]);
  pannello(0x7fcaff, 9, 2.2, 10, [-9, 1, -5]);
  pannello(0xfff0de, 3.4, 16, 12, [0, 1, 12]);
  pannello(0xffe2c0, 5, 8, 5, [4, 6, 9]);
  pannello(0xffc890, 1.6, 16, 16, [0, -9, 0]);
  return s;
}

export async function avviaGuidaOnda(el: HTMLElement, opz: OpzioniGuida): Promise<ScenaGuida> {
  const dpr = () => Math.min(window.devicePixelRatio || 1, opz.leggero ? 1.5 : 2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: opz.leggero ? "default" : "high-performance" });
  renderer.debug.checkShaderErrors = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(dpr());
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;outline:none";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  // studio fotografico: fondo scuro e pochi pannelli luminosi. Sulle facce piane delle flange il riflesso
  // cambia mentre il pezzo gira (una stanza tutta chiara le lascerebbe di un colore solo, come cartone)
  const stanza = studio();
  scene.environmentIntensity = 1;
  const ambiente = await ambienteSenzaBlocchi(renderer, stanza, 0.03);
  scene.environment = ambiente.texture;
  stanza.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose?.();
    (mesh.material as THREE.Material | undefined)?.dispose?.();
  });
  // luce chiave calda e controluce freddo, come nell'hero: il metallo prende i due colori del sito
  const chiave = new THREE.DirectionalLight(0xffd9b0, 2.3);
  const contro = new THREE.DirectionalLight(0x6fc4ff, 2.2);
  scene.add(chiave, contro);

  // ------------------------------------------------------------ il pezzo: quote dal catalogo
  const sez = sezioneDi(CATALOGO, CONFIG_GUIDA.wr);
  if (!sez) throw new Error("sezione mancante");
  // lunghezza d'onda in guida del TE10: λg = λ0 / √(1 − (λ0 / 2a)²)
  const lambda0 = C / opz.frequenza;
  const lambdaG = lambda0 / Math.sqrt(1 - (lambda0 / (2 * sez.a)) ** 2);
  // tratto lungo tre lunghezze d'onda esatte: l'onda entra ed esce dalle flange nella stessa fase
  const ONDE = 3;
  const lunghezza = Math.round(lambdaG * ONDE * 10) / 10;
  const config: Configurazione = { ...CONFIG_GUIDA, parametri: { ...CONFIG_GUIDA.parametri, lunghezza } };

  const modello = costruisciModello(config, CATALOGO);
  const aspetto = aspettoZone(config, CATALOGO);
  const zone = creaMateriali(aspetto);
  const perFlange = materialiFlangia(zone, aspetto);
  // la parete esterna del corpo è l'unica che diventa trasparente: da qualunque lato si guardi, sparisce
  // la parete verso la camera e resta quella dietro (di cui si vede l'interno)
  const parete = zone[1];
  parete.transparent = true;
  const materiali = [...zone, perFlange[1]];
  for (const m of materiali) m.polygonOffset = false;
  // resa da ottone lavorato: tono più profondo e superficie più liscia di quella del visore tecnico (solo aspetto)
  const OTTONE = new THREE.Color("#b88a3c");
  for (const m of [zone[1], perFlange[1]]) {
    m.color.copy(OTTONE);
    m.roughness = 0.27;
    m.envMapIntensity = 1.25;
  }
  // faccia di accoppiamento: fresata, più chiara e più lucida
  zone[2].color.set("#c79a4a");
  zone[2].roughness = 0.17;
  zone[2].envMapIntensity = 1.35;
  // l'interno fa da fondale all'onda: quando la parete si apre si scurisce, così il campo si legge
  const interno = zone[0];
  const internoChiaro = new THREE.Color("#a67c36");
  const internoScuro = new THREE.Color("#2a1d0c");
  interno.roughness = 0.4;

  const pezzo = new THREE.Group();
  const box = new THREE.Box3();
  const spigoli: THREE.LineSegments[] = [];
  const matSpigoli = new THREE.LineBasicMaterial({ color: 0xf0a368, transparent: true, opacity: 0, depthWrite: false });
  for (const parte of modello.parti) {
    const mesh = new THREE.Mesh(parte.geometria, parte.ruolo === "flangia" ? perFlange : zone);
    mesh.renderOrder = parte.ruolo === "flangia" ? 0 : 2;
    pezzo.add(mesh);
    box.union(parte.geometria.boundingBox ?? new THREE.Box3().setFromBufferAttribute(parte.geometria.getAttribute("position") as THREE.BufferAttribute));
    if (parte.ruolo === "corpo") {
      // spigoli del corpo: restano come disegno quando la parete sparisce
      const linee = new THREE.LineSegments(new THREE.EdgesGeometry(parte.geometria, 30), matSpigoli);
      linee.renderOrder = 3;
      spigoli.push(linee);
      pezzo.add(linee);
    }
  }

  // ------------------------------------------------------------ l'onda: un foglio sul piano medio
  const asse = modello.asse && modello.asse.length > 1 ? modello.asse : [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -lunghezza)];
  const inizio = asse[0];
  const fine = asse[asse.length - 1];
  const lungo = fine.clone().sub(inizio);
  const nx = opz.leggero ? 10 : 16;
  const nz = opz.leggero ? 96 : 168;
  const foglio = new THREE.PlaneGeometry(sez.a, lungo.length(), nx, nz);
  // il piano nasce in XY: la lunghezza (Y del piano) va sull'asse della guida, la larghezza resta sul lato «a»
  foglio.rotateX(-Math.PI / 2);
  const uniformi = (verso: number, forza: number) => ({
    uFase: { value: 0 },
    uOnde: { value: ONDE },
    uAmpiezza: { value: sez.b * 0.4 },
    uVerso: { value: verso },
    uAcceso: { value: 0 },
    uForza: { value: forza },
    uRame: { value: new THREE.Color(0xff9440) },
    uAzzurro: { value: new THREE.Color(0x2fb4ff) },
  });
  const matOnda = [uniformi(1, 1), uniformi(-1, 0.32)].map(
    (u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTICE, fragmentShader: FRAMMENTO, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  const centro = inizio.clone().add(fine).multiplyScalar(0.5);
  for (const m of matOnda) {
    const onda = new THREE.Mesh(foglio, m);
    onda.position.copy(centro);
    // uv.y cresce verso −Z del piano ruotato: lo giro se l'asse va nell'altro verso, così l'onda va da A a B
    if (lungo.z > 0) onda.rotation.y = Math.PI;
    onda.renderOrder = 1;
    onda.frustumCulled = false;
    pezzo.add(onda);
  }

  const sfera = box.getBoundingSphere(new THREE.Sphere());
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
    // il pezzo è lungo e basso: su schermi larghi può stare più vicino della sfera che lo contiene
    const d = (raggio / Math.sin(Math.min(meta, metaOrizz))) * (camera.aspect > 1.2 ? 0.86 : 1.0);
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

  let prima = 0;
  let frame = 0;
  let visibile = true;
  let fermato = false;
  let orologio = 0;
  let deriva = 0;
  let p = limita(opz.avanzamento());

  const posa = (k: number) => {
    // parte vista di tre quarti dalla flangia A, finisce di tre quarti dalla B: poco più di un quarto di giro
    perno.rotation.y = -1.02 + k * 2.05 + deriva;
    inclinato.rotation.x = 0.36 - k * 0.14;
    inclinato.rotation.z = -0.05 + k * 0.1;
    const aperto = gradino(0.2, 0.42, k);
    parete.opacity = 1 - aperto * 0.9;
    parete.depthWrite = aperto < 0.02;
    matSpigoli.opacity = aperto * 0.55;
    interno.color.lerpColors(internoChiaro, internoScuro, aperto);
    interno.envMapIntensity = 1 - aperto * 0.75;
    for (const m of matOnda) {
      m.uniforms.uAcceso.value = aperto;
      // un periodo ogni 2,4 secondi: si segue con l'occhio
      m.uniforms.uFase.value = (orologio / 2.4) * Math.PI * 2;
    }
  };
  const disegna = (t: number) => {
    frame = 0;
    if (fermato) return;
    const dt = prima ? Math.min(0.05, (t - prima) / 1000) : 0;
    prima = t;
    orologio += dt;
    deriva += dt * DERIVA;
    // lo scroll dà solo l'obiettivo: la posa lo raggiunge con un ritardo morbido
    p += (limita(opz.avanzamento()) - p) * Math.min(1, dt * 5);
    posa(p);
    renderer.render(scene, camera);
    if (visibile && !document.hidden) frame = requestAnimationFrame(disegna);
  };
  const richiedi = () => {
    if (!frame && !fermato) {
      prima = 0;
      frame = requestAnimationFrame(disegna);
    }
  };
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
  posa(p);
  // shader compilati in parallelo: il primo fotogramma non ferma la pagina
  await entro(renderer.compileAsync(scene, camera));
  document.addEventListener("visibilitychange", richiedi);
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
      document.removeEventListener("visibilitychange", richiedi);
      liberaModello(modello);
      for (const s of spigoli) s.geometry.dispose();
      foglio.dispose();
      for (const m of materiali) m.dispose();
      for (const m of matOnda) m.dispose();
      matSpigoli.dispose();
      ambiente.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
    foto(larghezza, altezza, avanzamento) {
      const stato = { deriva, orologio };
      deriva = 0;
      orologio = 0.35;
      renderer.setPixelRatio(1);
      renderer.setSize(larghezza, altezza, false);
      camera.aspect = larghezza / altezza;
      camera.updateProjectionMatrix();
      inquadra();
      posa(avanzamento);
      renderer.render(scene, camera);
      const url = canvas.toDataURL("image/png");
      deriva = stato.deriva;
      orologio = stato.orologio;
      misura();
      richiedi();
      return url;
    },
  };
}
