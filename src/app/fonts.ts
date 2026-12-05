import localFont from "next/font/local";

/*
 * Font self-hosted e alleggeriti (fontTools: solo latino + simboli usati, niente hinting, assi variabili
 * limitati ai valori usati). Licenza SIL Open Font License 1.1 (Archivo, IBM Plex).
 * Dal 05/12/2026 DUE sole famiglie: Archivo (titoli e testo) e IBM Plex Mono (numeri e dati tecnici).
 * Tolto IBM Plex Sans (22 KB in meno e una richiesta in meno prima del primo disegno).
 */

/**
 * Archivo variabile limitato ai valori usati nel sito: wght 400-800, wdth 100-125 (50 KB invece di 72).
 * Titoli (wdth 110-125) e testo (wdth 100). Ricavato con fontTools varLib.instancer dal file completo.
 */
export const archivo = localFont({
  src: [{ path: "./fonts/archivo-var-latin.woff2", weight: "400 800", style: "normal" }],
  variable: "--font-archivo",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "100% 125%" }],
  // Niente «Arial corretto» generato da Next (@font-face con src: local(Arial)): la ricerca del font locale
  // costava quasi metà del primo layout a freddo (misurato il 05/12/2026 con scripts/prova-freddo.mjs).
  // Arial semplice è largo quasi uguale (differenza 2,8%): lo scambio non sposta i blocchi (CLS verificato).
  adjustFontFallback: false,
  // niente preload: sopra la piega della home il titolo usa il font statico qui sotto (8 KB invece di 72)
  preload: false,
});

/**
 * Titolo dell'hero: Archivo statico 800 largo (istanza del variabile a wght 800 / wdth 116), solo latino,
 * 6,6 KB, con preload. Creato con fontTools da archivo-var-latin.woff2 (varLib.instancer + subset).
 */
export const archivoHero = localFont({
  src: [{ path: "./fonts/archivo-800-hero.woff2", weight: "800", style: "normal" }],
  variable: "--font-hero",
  display: "swap",
  adjustFontFallback: "Arial",
});

/** IBM Plex Mono 400 e 500 (dati tecnici, numeri tabulari). */
export const plexMono = localFont({
  src: [
    { path: "./fonts/ibm-plex-mono-400-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-mono-500-latin.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-plex-mono",
  display: "swap",
  // solo per etichette e numeri tecnici: niente preload, non compete con il poster dell'hero
  preload: false,
  adjustFontFallback: false,
});

export const fontVariables = `${archivo.variable} ${archivoHero.variable} ${plexMono.variable}`;
