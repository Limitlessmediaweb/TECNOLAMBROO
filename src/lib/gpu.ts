/**
 * WebGL disegnato in SOFTWARE (nessuna accelerazione della scheda video: PC senza driver, GPU in lista
 * nera di Chrome, macchine virtuali, browser headless). Lì ogni scena 3D blocca la pagina per secondi
 * (misurato il 04/12/2026: fino a 160 s di blocco sul configuratore), quindi il sito mostra la versione
 * statica: foto, disegni e testi restano, il configuratore e il preventivo funzionano lo stesso.
 * Calcolato una volta sola per pagina.
 */
let cache: boolean | undefined;

export function webglLento(): boolean {
  if (cache !== undefined) return cache;
  cache = true;
  try {
    const canvas = document.createElement("canvas");
    // failIfMajorPerformanceCaveat: il browser rifiuta il contesto se dovrebbe disegnarlo in software
    const opts = { failIfMajorPerformanceCaveat: true };
    const gl = (canvas.getContext("webgl2", opts) ?? canvas.getContext("webgl", opts)) as WebGLRenderingContext | null;
    if (!gl) return cache;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    cache = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    cache = true;
  }
  return cache;
}

/** Errore lanciato al posto del 3D: i componenti lo trattano come «3D non disponibile». */
export class NoFastWebGL extends Error {
  constructor() {
    super("WebGL senza accelerazione: 3D non avviato");
  }
}
