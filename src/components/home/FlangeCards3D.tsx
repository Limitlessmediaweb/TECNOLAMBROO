"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Box } from "lucide-react";
import type { Configurazione } from "@/data/types";
import type { Motore, Titolare } from "@/3d/motore";
import { urlMiniatura } from "@/3d/percorsi";
import { NoFastWebGL, webglLento } from "@/lib/gpu";

export type CardFlangia = { id: string; nome: string; tipo: string; meta: string; href: string; config: Configurazione };

/**
 * Card 3D in home (flange e, dal 03/12/2026, anche le famiglie di prodotto): miniatura WebP che diventa 3D al passaggio del mouse (PC) o al tocco
 * (telefono). UN SOLO contesto WebGL per tutta la pagina (src/3d/motore.ts): il canvas si sposta
 * sulla card attiva, la card che lo cede torna alla sua miniatura.
 * three.js arriva con import dinamico solo quando la sezione entra nello schermo; appena caricato il
 * motore viene creato nel tempo libero del browser (renderer, ambiente e shader compilati in anticipo),
 * così il primo passaggio del mouse non blocca la pagina.
 */
export function FlangeCards3D({ cards, hintMouse, hintTouch, open, track = "home_flange_click", className = "hx-cards--flange" }: { cards: CardFlangia[]; hintMouse: string; hintTouch: string; open: string; track?: string; className?: string }) {
  const sezione = useRef<HTMLUListElement>(null);
  const motore = useRef<Motore | null>(null);
  const caricamento = useRef<Promise<Motore> | null>(null);
  const titolari = useRef(new Map<string, Titolare>());
  const [attiva, setAttiva] = useState<string | null>(null);

  const carica = () => {
    caricamento.current ??= (webglLento() ? Promise.reject(new NoFastWebGL()) : import("@/3d/motore")).then(({ prendiMotore }) => {
      motore.current = prendiMotore();
      return motore.current;
    });
    return caricamento.current;
  };

  // la sezione entra nello schermo: si scarica three.js e si prepara il motore quando il browser è libero
  useEffect(() => {
    const el = sezione.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (voci) => {
        if (!voci.some((v) => v.isIntersecting)) return;
        io.disconnect();
        const pronto = () => void carica().catch(() => {});
        if ("requestIdleCallback" in window) window.requestIdleCallback(pronto, { timeout: 2500 });
        else setTimeout(pronto, 400);
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(
    () => () => {
      for (const t of titolari.current.values()) motore.current?.rilascia(t);
    },
    [],
  );

  const attiva3d = (c: CardFlangia, el: HTMLElement | null) => {
    if (!el || attiva === c.id) return;
    carica()
      .then((m) => {
        let t = titolari.current.get(c.id);
        if (!t || t.el !== el) {
          t = { el, onCeduto: () => setAttiva((ora) => (ora === c.id ? null : ora)) };
          titolari.current.set(c.id, t);
        }
        m.mostra(t, { config: c.config, quote: false, vista: "iso" });
        setAttiva(c.id);
      })
      .catch(() => {});
  };

  return (
    <ul className={`hx-cards ${className}`} ref={sezione} data-count={cards.length}>
      {cards.map((c) => (
        <FlangeCard key={c.id} card={c} attiva={attiva === c.id} onAttiva={attiva3d} hintMouse={hintMouse} hintTouch={hintTouch} open={open} track={track} />
      ))}
    </ul>
  );
}

function FlangeCard({ card, attiva, onAttiva, hintMouse, hintTouch, open, track }: { card: CardFlangia; attiva: boolean; onAttiva: (c: CardFlangia, el: HTMLElement | null) => void; hintMouse: string; hintTouch: string; open: string; track: string }) {
  const scena = useRef<HTMLDivElement>(null);
  return (
    <li className="hx-fcard" data-flangia={card.id} data-attiva={attiva ? "1" : "0"}>
      <div
        className="hx-fcard-art"
        onPointerEnter={(e) => e.pointerType === "mouse" && onAttiva(card, scena.current)}
        onClick={() => onAttiva(card, scena.current)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onAttiva(card, scena.current))}
        role="button"
        tabIndex={attiva ? -1 : 0}
        aria-label={`${card.nome}: ${hintTouch}`}
        aria-pressed={attiva}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- miniatura WebP statica già ottimizzata, riquadro a rapporto fisso */}
        <img src={urlMiniatura(card.config.prodottoId)} alt="" width={640} height={480} loading="lazy" decoding="async" className="hx-fcard-img" />
        <div ref={scena} className="hx-fcard-scena" />
        {!attiva ? (
          <span className="hx-fcard-hint" aria-hidden="true">
            <Box strokeWidth={1.75} />
            <span className="hx-hint-mouse">{hintMouse}</span>
            <span className="hx-hint-touch">{hintTouch}</span>
          </span>
        ) : null}
      </div>
      <a href={card.href} className="hx-fcard-body" data-track={track} data-source={card.id}>
        <span className="hx-card-name">{card.nome}</span>
        <span className="hx-card-short">{card.tipo}</span>
        <span className="hx-card-meta">
          <span>{card.meta}</span>
        </span>
        <span className="hx-fcard-open">
          {open}
          <ArrowUpRight aria-hidden="true" strokeWidth={1.5} />
        </span>
      </a>
    </li>
  );
}
