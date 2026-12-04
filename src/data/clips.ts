import type { LoopClip } from "@/components/ui/LoopVideo";

/**
 * Clip del sito (29/11/2026), da 00_MATERIALE/video-sito/kling-29-11: 5 s di sorgente, montate avanti e
 * indietro (10 s, loop senza stacco), senza audio, H.264 faststart. Versione piccola per i telefoni.
 */

/** Il reparto in movimento (oggi non usata: la hero con il tunnel e la clip della flessibile sono state tolte il 05/12/2026). */
export const OFFICINA_CLIP: LoopClip = {
  src: "/video/officina-960.mp4",
  srcSmall: "/video/officina-640.mp4",
  poster: "/video/officina-960-poster.jpg",
  posterSmall: "/video/officina-640-poster.jpg",
  width: 960,
  height: 720,
};
