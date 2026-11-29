import type { LoopClip } from "@/components/ui/LoopVideo";

/**
 * Clip del sito (29/11/2026), da 00_MATERIALE/video-sito/kling-29-11: 5 s di sorgente, montate avanti e
 * indietro (10 s, loop senza stacco), senza audio, H.264 faststart. Versione piccola per i telefoni.
 */

/** Hero: tunnel della guida d'onda con il segnale, a tutto schermo dietro al 3D (16:9 desktop, 9:16 telefono). */
export const HERO_CLIP = {
  desktop: "/video/hero-tunnel-1280.mp4",
  mobile: "/video/hero-tunnel-540.mp4",
  poster: "/video/hero-tunnel-1280-poster.jpg",
  posterMobile: "/video/hero-tunnel-540-poster.jpg",
};

/** Capitolo «La flessibile» del percorso: flessibile corrugata dorata (al posto del riquadro «video in arrivo»). */
export const FLEX_CLIP: LoopClip = {
  src: "/video/flex-960.mp4",
  srcSmall: "/video/flex-640.mp4",
  poster: "/video/flex-960-poster.jpg",
  posterSmall: "/video/flex-640-poster.jpg",
  width: 960,
  height: 720,
};

/** Home, «Chi siamo»: il reparto in movimento. */
export const OFFICINA_CLIP: LoopClip = {
  src: "/video/officina-960.mp4",
  srcSmall: "/video/officina-640.mp4",
  poster: "/video/officina-960-poster.jpg",
  posterSmall: "/video/officina-640-poster.jpg",
  width: 960,
  height: 720,
};
