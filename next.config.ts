import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * CSP completa, APPLICATA dal 04/12/2026: prima era solo "Report-Only"; i test Playwright su tutte le
 * pagine, configuratore e invio con allegato non hanno mostrato violazioni, quindi ora blocca davvero.
 * Sulle preview Vercel permette anche vercel.live (la barra commenti di Vercel), in produzione no.
 * 'unsafe-inline' sugli script resta finché lo script del tema e il JSON-LD non hanno nonce o hash.
 */
const VERCEL_LIVE = process.env.VERCEL_ENV === "preview" ? " https://vercel.live https://*.pusher.com wss://*.pusher.com" : "";
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com https://plausible.io${VERCEL_LIVE}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${VERCEL_LIVE}`,
  "font-src 'self' data:",
  `connect-src 'self' blob: data: https://vitals.vercel-insights.com https://plausible.io https://vercel.com https://*.blob.vercel-storage.com${VERCEL_LIVE}`,
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  VERCEL_LIVE ? "frame-src https://vercel.live" : "frame-src 'none'",
  "manifest-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

/**
 * Modalità anteprima (badge "Versione demo", "manca: …", note interne): solo con NEXT_PUBLIC_DEMO=true
 * esplicito, e MAI nel deploy di produzione Vercel. Calcolata qui una volta sola e inserita uguale nel
 * codice del server e del browser, così non può differire tra i due.
 */
const DEMO = process.env.NEXT_PUBLIC_DEMO === "true" && process.env.VERCEL_ENV !== "production";

const nextConfig: NextConfig = {
  // Cartella di build alternativa (NEXT_DIST_DIR), per avviare due server di sviluppo sulla stessa copia senza che si sovrascrivano.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Build in locale su PC con poca memoria: BUILD_CPUS=4 limita i processi che generano le pagine. Su Vercel non è impostata.
  experimental: {
    ...(process.env.BUILD_CPUS ? { cpus: Number(process.env.BUILD_CPUS) } : {}),
    // CSS dentro la pagina (<style>) invece che in due file esterni: il primo fotogramma non aspetta altre
    // richieste. Il CSS compare due volte nell'HTML (style + dati RSC): con la compressione Brotli di Vercel
    // la seconda copia pesa poche centinaia di byte. Il 03/12/2026 era stato provato e tolto misurando in
    // locale, dove `next start` comprime in gzip e la copia doppia pesa davvero. Si spegne con CSS_ESTERNO=1.
    inlineCss: process.env.CSS_ESTERNO !== "1",
  },
  poweredByHeader: false,
  env: { TL_DEMO: DEMO ? "true" : "false" },
  // Il catalogo (catalogo/catalogo.csv) si legge alla build; incluso anche nelle funzioni che rendono
  // pagine al volo (404, menu), dove serve per sapere se mostrare Catalogo e Trattamenti.
  outputFileTracingIncludes: { "/**": ["./catalogo/catalogo.csv"], "/api/dev-disegni/[nome]": ["./docs/disegni-interni/png/**"] },
  // I redirect (vecchie pagine, lingue sul dominio giusto, www) stanno in src/proxy.ts, src/i18n/instrada.ts e
  // src/i18n/vecchi-indirizzi.ts. Anche la barra finale si toglie lì, così /prodotti/ sul .com fa un solo salto.
  skipTrailingSlashRedirect: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Niente "includeSubDomains" né "preload": webmail.tecnolambro.it (Aruba) risponde solo in HTTP
          // e i browser la renderebbero irraggiungibile dopo una visita al sito (verificato il 15/10/2026).
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // "interest-cohort" non esiste più: Chrome segnalava un errore in console su ogni pagina.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // 60: foto dell'hero A (più leggera su telefono); 75: tutte le altre (valore predefinito)
    qualities: [60, 75],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
