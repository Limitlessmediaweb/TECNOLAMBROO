"use client";

import { useEffect, useRef, useState } from "react";
import type { Configurazione } from "@/data/types";
import type { ScenaHero } from "@/3d/hero";
import { webglLento } from "@/lib/gpu";

/**
 * Il pezzo dell'hero: subito l'immagine statica (è lei il primo disegno della pagina), poi, a pagina
 * caricata e browser libero, la scena 3D che ruota piano e segue mouse e scroll (src/3d/hero.ts).
 * Senza scheda video vera (src/lib/gpu.ts) o con «risparmio dati» resta l'immagine: stessa posa.
 */
export function HeroPezzo({ config, alt }: { config: Configurazione; alt: string }) {
  const scena = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    const el = scena.current;
    if (!el) return;
    let annullato = false;
    let viva: ScenaHero | null = null;
    let idle = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const risparmio = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

    const avvia = () => {
      if (annullato || risparmio || webglLento()) return;
      const fermo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      import("@/3d/hero")
        .then(({ avviaHero }) => avviaHero(el, config, { fermo, onPronto: () => !annullato && setPronto(true) }))
        .then((s) => {
          if (annullato) return s.ferma();
          viva = s;
          if (process.env.NODE_ENV !== "production") (window as Window & { __tlHeroFoto?: ScenaHero["foto"] }).__tlHeroFoto = s.foto;
        })
        .catch(() => {
          // resta l'immagine statica
        });
    };
    const quandoLibero = () => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(avvia, { timeout: 2000 });
      else timer = setTimeout(avvia, 600);
    };
    if (document.readyState === "complete") quandoLibero();
    else window.addEventListener("load", quandoLibero, { once: true });

    return () => {
      annullato = true;
      window.removeEventListener("load", quandoLibero);
      if (idle && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      clearTimeout(timer);
      viva?.ferma();
    };
  }, [config]);

  return (
    <div className="hv-pezzo" data-pronto={pronto ? "1" : "0"} data-hero-pezzo>
      <span className="hv-pezzo-anelli" aria-hidden="true" />
      <picture>
        <source type="image/avif" srcSet="/home/hero-pezzo-640.avif 640w, /home/hero-pezzo-1200.avif 1200w" sizes="(min-width: 64rem) 46vw, 88vw" />
        <img
          src="/home/hero-pezzo-1200.webp"
          srcSet="/home/hero-pezzo-640.webp 640w, /home/hero-pezzo-1200.webp 1200w"
          sizes="(min-width: 64rem) 46vw, 88vw"
          alt={alt}
          width={1200}
          height={1200}
          fetchPriority="high"
          decoding="async"
          className="hv-pezzo-img"
        />
      </picture>
      <div ref={scena} className="hv-pezzo-scena" />
    </div>
  );
}
