"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Entrata delle sezioni della home: gli elementi con data-rv salgono di poco e appaiono quando
 * entrano nello schermo (una volta sola, solo transform e opacity, nessuna libreria).
 * Lo stato nascosto è in CSS e vale solo con JavaScript attivo e senza prefers-reduced-motion.
 *
 * Contatori: un elemento con data-conta="1987" (e, se serve, data-da="1960"; data-lingua="it" per scrivere
 * 100.000 con il separatore delle migliaia della lingua) conta fino al suo numero
 * quando entra nello schermo. Il numero vero è già nell'HTML del server: senza JavaScript o con
 * «riduci movimento» si legge subito. Cifre tabulari e larghezza fissa (CSS): nessuno spostamento.
 */
export function Rivela({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const voci = root.querySelectorAll<HTMLElement>("[data-rv]");
    const fermo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!("IntersectionObserver" in window)) {
      voci.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const frame = new Set<number>();
    const conta = (el: HTMLElement) => {
      const fine = Number(el.dataset.conta);
      if (!Number.isFinite(fine) || fermo) return;
      const inizio = Number(el.dataset.da ?? 0);
      // data-lingua: cifre con il separatore delle migliaia della lingua (100.000 / 100,000); senza, come l'anno
      const lingua = el.dataset.lingua;
      const scrivi = lingua ? new Intl.NumberFormat(lingua, { useGrouping: true }).format : String;
      const durata = lingua ? 1400 : 900;
      let t0 = 0;
      const passo = (t: number) => {
        t0 ||= t;
        const k = Math.min(1, (t - t0) / durata);
        // uscita decelerata: rallenta arrivando al numero
        el.textContent = scrivi(Math.round(inizio + (fine - inizio) * (1 - (1 - k) ** 3)));
        if (k < 1) frame.add(requestAnimationFrame(passo));
      };
      el.textContent = scrivi(inizio);
      frame.add(requestAnimationFrame(passo));
    };
    const io = new IntersectionObserver(
      (lista) => {
        for (const v of lista) {
          if (!v.isIntersecting) continue;
          v.target.classList.add("is-in");
          v.target.querySelectorAll<HTMLElement>("[data-conta]").forEach(conta);
          io.unobserve(v.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    voci.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      frame.forEach((id) => cancelAnimationFrame(id));
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
