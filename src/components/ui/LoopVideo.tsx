"use client";

import { useEffect, useRef } from "react";
import { MQ } from "@/lib/motion";

/**
 * Clip in loop leggera (public/video): muted, loop, playsinline, nessun audio.
 * Nell'HTML c'è solo il poster jpg; il video si scarica quando il riquadro si avvicina allo schermo
 * (file piccolo sotto i 768 px) e si ferma quando esce. «Riduci movimento» o risparmio dati: solo poster.
 */
export type LoopClip = { src: string; srcSmall: string; poster: string; posterSmall: string; width: number; height: number };

export function LoopVideo({ clip, label, className }: { clip: LoopClip; label: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (window.matchMedia(MQ.reduce).matches || nav.connection?.saveData) return;
    const small = window.matchMedia("(max-width: 47.99rem)").matches;
    if (small) video.poster = clip.posterSmall;
    let loaded = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (!loaded) {
            loaded = true;
            video.muted = true;
            video.src = small ? clip.srcSmall : clip.src;
            video.load();
          }
          void video.play().catch(() => {});
        } else if (loaded) video.pause();
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(video);
    return () => {
      io.disconnect();
      video.pause();
    };
  }, [clip]);

  return (
    <video
      ref={ref}
      className={className}
      width={clip.width}
      height={clip.height}
      muted
      loop
      playsInline
      preload="none"
      poster={clip.poster}
      disablePictureInPicture
      disableRemotePlayback
      role="img"
      aria-label={label}
    />
  );
}
