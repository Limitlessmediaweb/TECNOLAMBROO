import Image from "next/image";
import { publicExists, publicVersioned } from "@/lib/public-files";
import { cn } from "@/lib/cn";

/**
 * Spazi per le foto vere dell'officina (lista degli scatti in FOTO-DA-FARE.md).
 * Basta copiare il file in public/foto/officina/<id>.webp (o .jpg) e la foto prende il posto
 * dell'immagine provvisoria alla build successiva, senza toccare il codice.
 * Provvisoria: una foto già nostra (fresatura, collaudo) oppure un riquadro tecnico sobrio, mai un testo segnaposto.
 */
export type PhotoSlotId = "cnc" | "montaggio-flange" | "collaudo" | "magazzino" | "esterno-sede" | "sede";

/** Foto già disponibili usate finché non arriva lo scatto definitivo. */
const PROVISIONAL: Partial<Record<PhotoSlotId, string>> = {
  cnc: "/journey/fresatura.webp",
  collaudo: "/journey/collaudo.webp",
  "montaggio-flange": "/journey/flessibili.webp",
  // sede: riquadro orizzontale con tutto l'edificio. PROVVISORIA (PROVVISORIE.md) finché non c'è public/foto/officina/sede.webp
  sede: "/foto/officina/sede-provvisoria.webp",
};

/** public/foto/officina/<id>.v<n>.webp (versione più recente) oppure <id>.webp/.jpg/.png */
export function realPhoto(id: PhotoSlotId): string | null {
  return publicVersioned("foto/officina", id);
}

export function PhotoSlot({
  id,
  alt,
  caption,
  provisionalCaption,
  orientation = "landscape",
  sizes = "(min-width: 64rem) 33vw, 92vw",
  className,
  vera,
}: {
  /**
   * Foto VERA già disponibile in un'altra cartella (es. public/foto/officina-nuove/): si usa quando
   * public/foto/officina/<id>.* non c'è, al posto dell'immagine provvisoria, con il suo formato.
   */
  vera?: { src: string; orientation: "landscape" | "portrait" | "wide" };
  id: PhotoSlotId;
  alt: string;
  caption: string;
  /** didascalia/alt da usare finché c'è la foto provvisoria (se mostra un soggetto diverso dallo scatto previsto) */
  provisionalCaption?: string;
  orientation?: "landscape" | "portrait" | "wide";
  sizes?: string;
  className?: string;
}) {
  const propria = realPhoto(id);
  const altra = !propria && vera && publicExists(vera.src) ? vera : null;
  const real = propria ?? altra?.src ?? null;
  if (altra) orientation = altra.orientation;
  const src = real ?? PROVISIONAL[id] ?? null;
  const label = !real && src && provisionalCaption ? provisionalCaption : null;
  const altText = label ?? alt;
  const captionText = label ?? caption;
  return (
    <figure className={cn("photo-slot", className)} data-photo-slot={id} data-provisional={real ? undefined : "1"}>
      <div className={cn("photo-slot-frame", orientation === "portrait" ? "aspect-[4/5]" : orientation === "wide" ? "aspect-[16/9]" : "aspect-[4/3]")}>
        {src ? (
          <Image src={src} alt={altText} fill sizes={sizes} className="object-cover" />
        ) : (
          <div className="photo-slot-blank" role="img" aria-label={altText}>
            <svg viewBox="0 0 120 80" aria-hidden="true">
              <rect x="22" y="30" width="76" height="20" />
              <path d="M16 26v28M104 26v28M22 40h76" />
            </svg>
          </div>
        )}
      </div>
      <figcaption>{captionText}</figcaption>
    </figure>
  );
}
