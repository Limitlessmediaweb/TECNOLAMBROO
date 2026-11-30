import type { PartType } from "@/data/configurator/types";

/**
 * Immagini di studio dei prodotti (29/11/2026): tutte 1600×1200 (4:3), stesso fondo grigio chiaro e
 * stesso taglio (il pezzo occupa ~74% del riquadro). Sorgenti in
 * 00_MATERIALE/immagini-sito/prodotti, conversione con scripts/studio-photos.py.
 * Le famiglie senza immagine qui tengono la foto/il render di prima (es. terminazione: render a una flangia).
 */
export const STUDIO_PART: Partial<Record<PartType, string>> = {
  straight: "/foto/studio/prod-tratto-rigido.webp",
  // PROVVISORIE (30/11/2026, elenco in PROVVISORIE.md): si sostituiscono con le foto vere fatte in ditta
  twistable: "/foto/studio/prod-twistabile.webp",
  twist: "/foto/studio/prod-twist.webp",
  seamless: "/foto/studio/prod-flex-seamless-nuda.webp",
  bend: "/foto/studio/prod-curva-E.webp",
  offset: "/foto/studio/prod-disassato.webp",
};

/** Seconda vista per le curve (piano H). */
export const STUDIO_BEND_H = "/foto/studio/prod-curva-H.webp";

/** Flange e accessori mostrati nella sezione «Flange» di /prodotti. `label` = sigla della norma, non si traduce. */
export const STUDIO_FLANGES: { id: string; label: string; src: string; gasket?: boolean }[] = [
  { id: "pbr", label: "IEC-PBR", src: "/foto/studio/flangia-PBR.webp" },
  { id: "pdr", label: "IEC-PDR", src: "/foto/studio/flangia-PDR.webp" },
  { id: "udr", label: "IEC-UDR", src: "/foto/studio/flangia-UDR.webp" },
  { id: "uar", label: "IEC-UAR", src: "/foto/studio/flangia-UAR.webp" },
  { id: "cpr-f", label: "CPR F", src: "/foto/studio/flangia-CPR-F.webp" },
  { id: "cpr-g", label: "CPR G", src: "/foto/studio/flangia-CPR-G.webp" },
  { id: "ug", label: "UG", src: "/foto/studio/flangia-UG.webp" },
  { id: "gasket", label: "O-ring", src: "/foto/studio/acc-guarnizione.webp", gasket: true },
];
