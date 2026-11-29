"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { HERO_CLIP } from "@/data/clips";
import { MQ } from "@/lib/motion";

/**
 * Clip in loop a tutto schermo dietro al 3D dell'hero (src/data/clips.ts, portata dal branch datasheet-hero-29-11).
 * Nessun peso sul caricamento: nell'HTML del server non c'è nulla; dopo l'idratazione mostra il poster e
 * scarica il video solo a pagina caricata e browser libero. Si ferma quando l'hero esce dallo schermo.
 * Con «riduci movimento» o risparmio dati resta il poster.
 */
const noSubscribe = () => () => {};
const isSmall = () => window.matchMedia("(max-width: 47.99rem)").matches;
const onClient = () => true;

export function HeroClip() {
  const client = useSyncExternalStore(noSubscribe, onClient, () => false);
  const small = useSyncExternalStore(noSubscribe, isSmall, () => false);
  const ref = useRef<HTMLVideoElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const video = ref.current;
    const box = boxRef.current;
    if (!client || !video || !box) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (window.matchMedia(MQ.reduce).matches || nav.connection?.saveData) {
      box.setAttribute("data-playing", ""); // solo poster, fermo
      return;
    }
    let io: IntersectionObserver | null = null;
    let idle = 0;
    const begin = () => {
      video.muted = true;
      video.src = small ? HERO_CLIP.mobile : HERO_CLIP.desktop;
      video.load();
      io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) void video.play().catch(() => {});
        else video.pause();
      });
      io.observe(box);
    };
    const later = () => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      idle = ric ? ric(begin, { timeout: 2500 }) : window.setTimeout(begin, 1200);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    const shown = () => box.setAttribute("data-playing", "");
    video.addEventListener("playing", shown);
    return () => {
      window.removeEventListener("load", later);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (cic) cic(idle);
      window.clearTimeout(idle);
      io?.disconnect();
      video.removeEventListener("playing", shown);
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [client, small]);

  if (!client) return null;
  const poster = small ? HERO_CLIP.posterMobile : HERO_CLIP.poster;
  return (
    // il poster sta solo sul video, che compare in dissolvenza quando parte: nessun riquadro a tutto
    // schermo dipinto dopo l'idratazione (non diventa l'elemento LCP)
    <div ref={boxRef} className="sj-clip" aria-hidden="true">
      <video ref={ref} muted loop playsInline preload="none" poster={poster} disablePictureInPicture disableRemotePlayback />
    </div>
  );
}
