/**
 * Colori del brand per i contesti dove le variabili CSS non arrivano
 * (meta theme-color, immagine Open Graph generata sul server, fallback del canvas).
 * Devono restare allineati ai token in src/app/globals.css.
 * Origine: scripts/extract-logo-colors.mjs su public/brand/logo.png.
 */
export const LOGO = {
  blue: "#0070bd",
  grey: "#a1adb7",
  graphite: "#3c404c",
} as const;

export const THEME = {
  light: { bg: "#f4f7f9", surface: "#fcfdfe", surface2: "#e6ecf1", line: "#ccd6de", lineStrong: "#6e8191", fg: "#101823", muted: "#475564", primary: LOGO.blue, accent: "#0062c4" },
  dark: { bg: "#060b11", surface: "#0b131c", surface2: "#111c28", line: "#1e2c3a", fg: "#eaf0f5", muted: "#9aabbb", primary: "#5cb6f0", accent: "#4cc2ff", copper: "#f0a368" },
} as const;

/**
 * Colori dei file generati nel browser (disegno PDF, scheda tecnica, modello 3D), dove le
 * variabili CSS non arrivano. Il PDF usa il tema chiaro; l'ottone è il colore del materiale
 * della guida (OT 80), solo per il modello 3D.
 */
export const PRINT = { paper: "#ffffff", ink: THEME.light.fg, muted: THEME.light.muted, line: THEME.light.lineStrong, fill: THEME.light.surface2, accent: THEME.light.accent } as const;
export const BRASS = { color: "#c9a24a", flange: "#b8913f" } as const;
