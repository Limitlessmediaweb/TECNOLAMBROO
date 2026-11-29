/**
 * Logo testuale Tecnolambro, lo stesso dell'header del sito (components/ui/Header.tsx → Wordmark):
 * «TECNOLAMBRO» largo e pieno, sotto «MICROWAVE COMPONENTS» in monospazio blu.
 * Versione SVG per datasheet, disegno tecnico e schede PDF (public/brand/tecnolambro-wordmark.svg/.png,
 * rigenerati con npm run logo:wordmark). Larghezze bloccate con textLength: identico con qualsiasi font.
 */
export const WORDMARK_VIEWBOX = { w: 600, h: 112 } as const;

export function wordmarkInner(colors: { ink: string; accent: string } = { ink: "#0f1a24", accent: "#0066cc" }): string {
  return (
    `<text x="0" y="64" textLength="600" lengthAdjust="spacingAndGlyphs" font-family="'Arial Black', 'Archivo Black', 'Segoe UI', Arial, sans-serif" font-size="72" font-weight="900" fill="${colors.ink}">TECNOLAMBRO</text>` +
    `<text x="2" y="104" textLength="520" lengthAdjust="spacing" font-family="Consolas, 'JetBrains Mono', 'Courier New', monospace" font-size="27" font-weight="400" fill="${colors.accent}">MICROWAVE COMPONENTS</text>`
  );
}

/** Logo in un gruppo SVG largo `w` (altezza proporzionale), con l'angolo in alto a sinistra in (x, y). */
export function wordmarkGroup(x: number, y: number, w: number, colors?: { ink: string; accent: string }): string {
  const k = w / WORDMARK_VIEWBOX.w;
  return `<g transform="translate(${x} ${y}) scale(${k})">${wordmarkInner(colors)}</g>`;
}

/** File SVG completo (sfondo trasparente) */
export function wordmarkFile(colors?: { ink: string; accent: string }): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WORDMARK_VIEWBOX.w}" height="${WORDMARK_VIEWBOX.h}" viewBox="0 0 ${WORDMARK_VIEWBOX.w} ${WORDMARK_VIEWBOX.h}"><title>Tecnolambro Microwave Components</title>${wordmarkInner(colors)}</svg>`;
}
