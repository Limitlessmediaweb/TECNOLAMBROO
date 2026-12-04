"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Entrata delle sezioni della home: gli elementi con data-rv salgono di poco e appaiono quando
 * entrano nello schermo (una volta sola, solo transform e opacity, nessuna libreria).
 * Lo stato nascosto è in CSS e vale solo con JavaScript attivo e senza prefers-reduced-motion.
 */
export function Rivela({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const voci = root.querySelectorAll<HTMLElement>("[data-rv]");
    if (!("IntersectionObserver" in window)) {
      voci.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (lista) => {
        for (const v of lista) {
          if (!v.isIntersecting) continue;
          v.target.classList.add("is-in");
          io.unobserve(v.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    voci.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
