"use client";

import { useMemo } from "react";
import { drawingSvg, drawingDate, type DrawingInput, type DrawingLabels } from "@/lib/drawing";
import { cn } from "@/lib/cn";

type Props = Omit<DrawingInput, "palette" | "labels" | "locale" | "date" | "logoHref"> & {
  labels: DrawingLabels;
  locale: string;
  /** testo alternativo del disegno (role="img") */
  alt: string;
  className?: string;
};

/**
 * Disegno schematico a schermo, SENZA quote (decisione del titolare, 04/12/2026). L'SVG è costruito
 * da lib/drawing.ts solo con dati del sito (codici, sigle delle flange): nessun testo inserito dall'utente.
 */
export function TechDrawing({ labels, locale, alt, className, spec, flangeA, flangeB, code, generic, title }: Props) {
  const key = JSON.stringify(spec);
  const svg = useMemo(
    () => drawingSvg({ spec, flangeA, flangeB, code, generic, title, labels, locale, palette: "screen", logoHref: "/brand/tecnolambro-wordmark.svg", date: drawingDate(locale) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, flangeA, flangeB, code, generic, title, labels, locale],
  );
  return (
    <div
      role="img"
      aria-label={alt}
      className={cn("tech-drawing w-full [&_svg]:h-auto [&_svg]:w-full", className)}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
