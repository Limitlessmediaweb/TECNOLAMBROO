import type { Locale } from "@/i18n/routing";

/**
 * Foto reali (in arrivo). Cartelle:
 *   public/foto/prodotti/<famiglia>/   twistable, seamless, bends, twists, offsets
 *   public/foto/officina/              es. lavorazione-1.jpg, collaudo-1.jpg, magazzino-1.jpg
 *   public/foto/persone/marco-pasquini.jpg
 *   public/foto-nuove/                 foto nuove degli interni (galleria automatica in Azienda)
 * I blocchi compaiono quando i file ci sono. Testi alternativi: qui per nome di file; se manca,
 * se ne genera uno descrittivo dal contesto (famiglia o reparto dell'officina).
 */
export const PHOTO_DIRS = {
  products: (family: string) => `foto/prodotti/${family}`,
  workshop: "foto/officina",
  people: "foto/persone",
  /** foto nuove degli interni: galleria automatica nella pagina Azienda (components/sections/FotoNuove.tsx) */
  nuove: "foto-nuove",
  /** foto vere dell'officina (verticali, 05/12/2026): officina-*.webp nella sezione «L'officina», chisiamo-esterno.webp è la sede */
  officinaNuove: "foto/officina-nuove",
} as const;

/**
 * INTERRUTTORE foto della sede in /azienda («Storia di famiglia»), 18/12/2026.
 * false = il riquadro si vede SOLO se c'è la foto vera public/foto/officina/sede.(webp|jpg|png); altrimenti
 * è nascosto e il testo prende tutta la riga. La foto oggi disponibile (foto/officina-nuove/chisiamo-esterno.webp)
 * è rielaborata (cancello e luce diversi dalla sede vera): il 30/11 era stata tolta come «generata».
 * true = mostra di nuovo chisiamo-esterno.webp finché non arriva sede.webp.
 */
export const MOSTRA_SEDE_PROVVISORIA = false;

export const OWNER_PHOTO = ["foto/persone/marco-pasquini.jpg", "foto/persone/marco-pasquini.webp"] as const;

/** Testi alternativi specifici (chiave = percorso pubblico, es. "/foto/officina/collaudo-1.jpg"). */
export const PHOTO_ALTS: Record<string, Partial<Record<Locale, string>> & { it: string; en: string }> = {
  // foto vere del 18/12/2026 (scripts/foto-18-12.py): descrivono solo ciò che si vede
  "/foto/officina-nuove/officina-1.v1812.webp": {
    it: "Macchine per la produzione delle guide d’onda flessibili seamless",
    en: "Machines for producing seamless flexible waveguides",
    es: "Máquinas para la producción de guías de onda flexibles sin costura",
    zh: "无缝软波导生产设备",
    de: "Maschinen für die Fertigung nahtloser flexibler Hohlleiter",
  },
  "/foto/officina-nuove/officina-2.v1812.webp": {
    it: "Banchi di saldatura con bracci di aspirazione dei fumi",
    en: "Welding benches with fume extraction arms",
    es: "Bancos de soldadura con brazos de aspiración de humos",
    zh: "配有烟尘抽吸臂的焊接工作台",
    de: "Schweißplätze mit Absaugarmen",
  },
  "/foto/officina-nuove/officina-3.v1812.webp": {
    it: "Banchi di saldatura con bracci di aspirazione dei fumi, seconda vista",
    en: "Welding benches with fume extraction arms, second view",
    es: "Bancos de soldadura con brazos de aspiración de humos, segunda vista",
    zh: "配有烟尘抽吸臂的焊接工作台（另一视角）",
    de: "Schweißplätze mit Absaugarmen, zweite Ansicht",
  },
  "/foto-nuove/lavorazione-1.webp": {
    it: "Tubi di guida d’onda rettangolare in ottone in officina",
    en: "Rectangular brass waveguide tubes in the workshop",
    es: "Tubos de guía de onda rectangular de latón en el taller",
    zh: "车间里的黄铜矩形波导管",
    de: "Rechteckige Hohlleiterrohre aus Messing in der Werkstatt",
  },
  "/foto-nuove/lavorazione-2.webp": {
    it: "Componente per guida d’onda in alluminio fresato, con flange",
    en: "Machined aluminium waveguide component with flanges",
    es: "Componente de guía de onda de aluminio mecanizado, con bridas",
    zh: "带法兰的铝制机加工波导元件",
    de: "Gefrästes Hohlleiterbauteil aus Aluminium mit Flanschen",
  },
  "/foto-nuove/lavorazione-3.webp": {
    it: "Componente per guida d’onda in alluminio fresato, con flange, seconda vista",
    en: "Machined aluminium waveguide component with flanges, second view",
    es: "Componente de guía de onda de aluminio mecanizado, con bridas, segunda vista",
    zh: "带法兰的铝制机加工波导元件（另一视角）",
    de: "Gefrästes Hohlleiterbauteil aus Aluminium mit Flanschen, zweite Ansicht",
  },
};

/** Reparti dell'officina riconosciuti dal nome del file. */
export const WORKSHOP_AREAS = ["lavorazione", "collaudo", "magazzino"] as const;
export type WorkshopArea = (typeof WORKSHOP_AREAS)[number];

export function workshopArea(path: string): WorkshopArea | null {
  const name = path.toLowerCase();
  return WORKSHOP_AREAS.find((a) => name.includes(a)) ?? null;
}
