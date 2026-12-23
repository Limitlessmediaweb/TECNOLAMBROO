"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ScenaGuida } from "@/3d/guida-onda";
import { webglLento } from "@/lib/gpu";

/**
 * Riquadro della guida d'onda in 3D (23/12/2026). Subito l'immagine statica scritta dal server (children);
 * il 3D (src/3d/guida-onda.ts) si scarica e parte solo quando la sezione si avvicina allo schermo, quindi
 * non pesa sul primo caricamento. Un solo renderer, acceso solo mentre il riquadro è visibile.
 * Resta l'immagine statica: con «riduci movimento», con «risparmio dati», sui telefoni deboli e dove
 * manca una scheda video vera (src/lib/gpu.ts).
 */
export function GuidaOnda({ frequenza, children }: { frequenza: number; children: ReactNode }) {
  const riquadro = useRef<HTMLDivElement>(null);
  const scena = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    const el = scena.current;
    const box = riquadro.current;
    if (!el || !box) return;
    let annullato = false;
    let viva: ScenaGuida | null = null;
    const sezione = box.closest("section") ?? box;
    const largo = window.matchMedia("(min-width: 64rem)");

    // PC: il riquadro resta fermo mentre il testo scorre, quindi conta la posizione della sezione;
    // telefono: il riquadro scorre con la pagina e conta la sua.
    const avanzamento = () => {
      const vh = window.innerHeight || 1;
      if (largo.matches) {
        const r = sezione.getBoundingClientRect();
        return (vh * 0.75 - r.top) / Math.max(1, r.height);
      }
      const r = box.getBoundingClientRect();
      return (vh - r.top) / (vh + r.height);
    };

    const avvia = () => {
      if (annullato) return;
      const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
      const touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
      const debole = touch && ((nav.deviceMemory !== undefined && nav.deviceMemory < 4) || (navigator.hardwareConcurrency || 4) < 6);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || nav.connection?.saveData === true || debole || webglLento()) return;
      import("@/3d/guida-onda")
        .then(({ avviaGuidaOnda }) => avviaGuidaOnda(el, { leggero: touch || !largo.matches, frequenza, avanzamento, onPronto: () => !annullato && setPronto(true) }))
        .then((s) => {
          if (annullato) return s.ferma();
          viva = s;
          if (process.env.NODE_ENV !== "production") Object.assign(window, { __tlGuidaFoto: s.foto });
        })
        .catch(() => {
          // resta l'immagine statica
        });
    };
    // parte un po' prima che il riquadro entri nello schermo: quando arriva è già pronto
    const io = new IntersectionObserver(
      (voci) => {
        if (!voci.some((v) => v.isIntersecting)) return;
        io.disconnect();
        avvia();
      },
      { rootMargin: "700px 0px" },
    );
    io.observe(box);

    return () => {
      annullato = true;
      io.disconnect();
      viva?.ferma();
    };
  }, [frequenza]);

  return (
    <div ref={riquadro} className="hw-onda-quadro" data-pronto={pronto ? "1" : "0"}>
      {children}
      <div ref={scena} className="hw-onda-scena" />
    </div>
  );
}
