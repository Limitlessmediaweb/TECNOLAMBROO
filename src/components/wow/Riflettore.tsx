"use client";

import { useEffect } from "react";

/**
 * Riflesso rame che segue il mouse sulle card (solo PC con puntatore vero): scrive la posizione in due
 * variabili CSS (--rx, --ry) sulla card sotto il cursore, al massimo una volta per fotogramma. Il disegno è in
 * CSS: home-wow.css (.hx-fcard::before, card della home) e wow.css (.ww-rf::before, pagine interne).
 * Montato una volta sola nel layout: vale per tutte le pagine. Nessun effetto su telefono, né con «riduci movimento».
 */
export function Riflettore() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let ultimo: PointerEvent | null = null;
    const disegna = () => {
      frame = 0;
      const e = ultimo;
      const card = (e?.target as Element | null)?.closest?.<HTMLElement>(".hx-fcard, .ww-rf");
      if (!e || !card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--rx", `${e.clientX - r.left}px`);
      card.style.setProperty("--ry", `${e.clientY - r.top}px`);
    };
    const muovi = (e: PointerEvent) => {
      ultimo = e;
      frame ||= requestAnimationFrame(disegna);
    };
    document.addEventListener("pointermove", muovi, { passive: true });
    return () => {
      document.removeEventListener("pointermove", muovi);
      cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
