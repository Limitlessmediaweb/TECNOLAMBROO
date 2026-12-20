"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Configurazione } from "@/data/types";
import type { FotoCard, InquadraturaFoto } from "@/lib/foto-prodotti";
import { Foto3D } from "@/3d/Foto3D";

export type CardFlangia = {
  id: string;
  nome: string;
  tipo: string;
  meta: string;
  href: string;
  config: Configurazione;
  /** foto vera o render da catalogo (src/lib/foto-prodotti.ts); senza, la miniatura del 3D */
  foto?: FotoCard | null;
  /** inquadratura del render: il 3D della card parte da lì */
  posa?: InquadraturaFoto | null;
  /** testo alternativo della foto (descrive il pezzo) */
  alt?: string;
};

/**
 * Card in home (flange e famiglie di prodotto): fotografia da catalogo che diventa 3D al passaggio del
 * mouse (PC) o al tocco (telefono). Il riquadro, il caricamento del 3D solo quando serve e la
 * dissolvenza foto → 3D sono in src/3d/Foto3D.tsx; qui restano il testo e il collegamento alla scheda.
 */
export function FlangeCards3D({ cards, hintMouse, hintTouch, open, track = "home_flange_click", className = "hx-cards--flange" }: { cards: CardFlangia[]; hintMouse: string; hintTouch: string; open: string; track?: string; className?: string }) {
  return (
    <ul className={`hx-cards ${className}`} data-count={cards.length}>
      {cards.map((c) => (
        <FlangeCard key={c.id} card={c} hintMouse={hintMouse} hintTouch={hintTouch} open={open} track={track} />
      ))}
    </ul>
  );
}

function FlangeCard({ card, hintMouse, hintTouch, open, track }: { card: CardFlangia; hintMouse: string; hintTouch: string; open: string; track: string }) {
  const [attiva, setAttiva] = useState(false);
  return (
    <li className="hx-fcard" data-flangia={card.id} data-attiva={attiva ? "1" : "0"}>
      <Foto3D config={card.config} foto={card.foto} posa={card.posa} alt={card.alt} nome={card.nome} hintMouse={hintMouse} hintTouch={hintTouch} className="hx-fcard-art" onFase={(f) => setAttiva(f === "3d")} />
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
