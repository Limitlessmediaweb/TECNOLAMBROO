"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Configurazione } from "@/data/types";
import type { ScenaHero } from "@/3d/hero";
import { webglLento } from "@/lib/gpu";

/** Durata del ciclo dell'impulso (s): la stessa di PERIODO in src/3d/hero.ts e di --hv-periodo nel CSS. */
const PERIODO_MS = 3600;

/**
 * Il pezzo dell'hero. Subito il poster statico (è lui il primo disegno della pagina, entra con una
 * rotazione in solo transform; lo scrive il server e arriva qui come children, così l'immagine in linea
 * non finisce nel JavaScript) con l'impulso e gli anelli in CSS; poi, a pagina caricata e browser
 * libero, la scena 3D nella STESSA posa (src/3d/hero.ts): le flange si serrano, l'impulso corre dentro la
 * guida a tempo con gli anelli, il pezzo segue mouse o inclinazione.
 * Resta il poster (versione leggera) senza scheda video vera, con «risparmio dati» e sui telefoni deboli.
 */
export function HeroPezzo({ config, children }: { config: Configurazione; children: ReactNode }) {
  const scena = useRef<HTMLDivElement>(null);
  const anelli = useRef<HTMLSpanElement>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    const el = scena.current;
    if (!el) return;
    let annullato = false;
    let viva: ScenaHero | null = null;
    let idle = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    const risparmio = nav.connection?.saveData === true;
    // telefoni deboli: poca memoria o pochi core → versione leggera (poster + impulso in CSS)
    const touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    const debole = touch && ((nav.deviceMemory !== undefined && nav.deviceMemory < 6) || (navigator.hardwareConcurrency || 4) < 6);

    // fase del ciclo letta dall'animazione CSS degli anelli: impulso 3D e anelli restano a tempo
    const fase = () => {
      const a = anelli.current?.firstElementChild?.getAnimations?.()[0];
      const t = a?.currentTime;
      return typeof t === "number" ? (t % PERIODO_MS) / PERIODO_MS : null;
    };

    const avvia = () => {
      if (annullato || risparmio || debole || webglLento()) return;
      const fermo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      import("@/3d/hero")
        .then(({ avviaHero }) => avviaHero(el, config, { fermo, fase, onPronto: () => !annullato && setPronto(true) }))
        .then((s) => {
          if (annullato) return s.ferma();
          viva = s;
          if (process.env.NODE_ENV !== "production") Object.assign(window, { __tlHeroFoto: s.foto, __tlHeroTraccia: s.traccia });
        })
        .catch(() => {
          // resta il poster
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
      {/* anelli: il fronte d'onda che parte quando l'impulso esce dalla flangia */}
      <span ref={anelli} className="hv-anelli" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {/* il poster (<picture class="hv-pezzo-poster">) lo scrive il server: vedi PosterHero in HomeV5 */}
      {children}
      {/* impulso in CSS sopra il poster (stesso percorso del 3D, generato da scripts/render-home-v5.mjs) */}
      <span className="hv-impulso" aria-hidden="true">
        <i />
      </span>
      <div ref={scena} className="hv-pezzo-scena" />
    </div>
  );
}
