"use client";

import NextLink from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * Due varianti dell'hero da far scegliere a Riccardo (29/11/2026), visibili SOLO in anteprima:
 * /?hero=a  «Tecnico»  – riga di codice in monospace, testo concreto, CTA, video vero dal reparto;
 * /?hero=b  «Officina» – stessa base, al posto del video tre foto vere della ditta (21/11/2026).
 * Senza il parametro la home resta quella di sempre. Testi solo in italiano finché non si sceglie.
 */
export type HeroVariantId = "a" | "b";

/** Gamma reale del catalogo: dal WR-22 (33–50 GHz) al WR-284 (2,6–3,95 GHz) */
const CODE = "CAT. WR-22 → WR-284 · 2,6–50 GHz · FLANGE IEC / EIA · ISO 9001 · ISO 14001";
const LEAD =
  "Guide d’onda rigide e flessibili, curve, twist e transizioni. Le progettiamo, costruiamo e collaudiamo nella nostra officina dal 1987: configuri il pezzo online e il preventivo arriva in 24/48 ore.";

const PHOTOS = [
  { src: "/hero-varianti/avvolgitrice.webp", n: "01", label: "Avvolgitrice delle flessibili" },
  { src: "/hero-varianti/flessibili-dorate.webp", n: "02", label: "Flessibili dorate" },
  { src: "/hero-varianti/twist-alluminio.webp", n: "03", label: "Twist in alluminio" },
];

export function readHeroVariant(): HeroVariantId | null {
  try {
    const v = new URLSearchParams(window.location.search).get("hero");
    return v === "a" || v === "b" ? v : null;
  } catch {
    return null;
  }
}

/** Riga di codice tecnico sopra il titolo */
export function HeroCode() {
  return (
    <p className="sjv-code" aria-label="Gamma di catalogo">
      <span className="sjv-code-dot" aria-hidden="true" />
      {CODE}
    </p>
  );
}

export function HeroLead() {
  return <p className="sj-text sjv-lead">{LEAD}</p>;
}

/** CTA principale + secondaria */
export function HeroCtas({ configHref, quoteHref }: { configHref: string; quoteHref: string }) {
  return (
    <div className="sjv-ctas">
      <NextLink href={configHref} className="sj-btn sj-btn--primary" data-track="cta_config_click" data-source="hero_variant">
        Configura il tuo pezzo
        <ArrowRight aria-hidden="true" strokeWidth={1.75} />
      </NextLink>
      <NextLink href={quoteHref} className="sjv-link" data-track="cta_quote_click" data-source="hero_variant">
        Richiedi un preventivo
        <ArrowRight aria-hidden="true" strokeWidth={1.75} />
      </NextLink>
    </div>
  );
}

/** Media vero accanto ai numeri: video (A) o tre foto (B) */
export function HeroMedia({ variant }: { variant: HeroVariantId }) {
  if (variant === "a") {
    return (
      <figure className="sjv-media sjv-media--video">
        <video src="/hero-varianti/flessibile-mano.mp4" poster="/hero-varianti/flessibile-mano.webp" muted loop playsInline autoPlay width={720} height={900} aria-label="Flessibile twistabile dorata piegata a mano" />
        <figcaption>
          <span>REC · 21/11/2026</span>
          Flessibile twistabile, piegata a mano in reparto
        </figcaption>
      </figure>
    );
  }
  return (
    <ul className="sjv-media sjv-media--photos" aria-label="Foto dalla ditta">
      {PHOTOS.map((p) => (
        <li key={p.src}>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto piccole già ottimizzate (640×800 webp) */}
          <img src={p.src} alt={p.label} width={640} height={800} loading="lazy" decoding="async" />
          <span>
            <b>{p.n}</b> {p.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
