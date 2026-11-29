import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

/**
 * Logo ORIGINALE Tecnolambro (29/11/2026): unico punto del sito che lo mostra.
 * File: public/brand/tecnolambro-logo.svg, tracciati copiati 1:1 dal datasheet aziendale
 * TFTG-R100-WR90-WG16.pdf (scripts/brand/estrai-logo.py). Regole: non si ridisegna, non si ricolora,
 * non si ritaglia, proporzioni bloccate (altezza decisa dal contenitore, larghezza dal rapporto
 * originale via aspect-ratio). Non esiste una versione ufficiale per fondo scuro: il logo sta sempre
 * su un riquadro bianco.
 * Gli stili essenziali sono inline, così le proporzioni restano giuste anche se il CSS non arriva.
 */
export const LOGO_SRC = "/brand/tecnolambro-logo.svg";
/** dimensioni del viewBox originale (pt): rapporto 5,313 : 1 */
export const LOGO_W = 228.788;
export const LOGO_H = 43.063;

const PLATE: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  flex: "none",
  boxSizing: "border-box",
  padding: "0.3rem 0.5rem",
  borderRadius: "0.375rem",
  background: "#fff",
  boxShadow: "0 0 0 1px rgb(16 24 32 / 0.08)",
};
const IMG: CSSProperties = {
  display: "block",
  height: "100%",
  width: "auto",
  maxWidth: "none",
  aspectRatio: `${LOGO_W} / ${LOGO_H}`,
  objectFit: "contain",
};

export function BrandLogo({ alt, className, priority = false }: { alt: string; className?: string; priority?: boolean }) {
  return (
    <span className={cn("brand-plate h-9", className)} style={PLATE}>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG vettoriale originale, nessuna ottimizzazione */}
      <img
        src={LOGO_SRC}
        alt={alt}
        width={Math.round(LOGO_W * 4)}
        height={Math.round(LOGO_H * 4)}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        style={IMG}
      />
    </span>
  );
}
