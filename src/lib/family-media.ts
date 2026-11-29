import "server-only";
import { publicExists, publicImages } from "./public-files";
import { PHOTO_DIRS } from "@/data/photos";
import { familyModel, type Family } from "@/data/families";
import { STUDIO_PART } from "@/data/studio-photos";
import type { PartType } from "@/data/configurator/types";

/** Chiave della miniatura 3D statica (public/render/<chiave>.webp) per il modello della famiglia */
const RENDER: Record<string, string> = { twistable: "twistable", seamless: "seamless", bend: "bend-E", twist: "twist", offset: "offset" };

/**
 * Immagine della card di una famiglia: la prima foto vera (public/foto/prodotti/<key>/), poi l'immagine di
 * studio (src/data/studio-photos.ts), altrimenti la miniatura del modello 3D; null = si usa il disegno a linee.
 */
export function familyRender(f: Family): string | null {
  const photo = publicImages(PHOTO_DIRS.products(f.key))[0];
  if (photo) return photo;
  const model = familyModel(f);
  const studio = model ? STUDIO_PART[model as PartType] : undefined;
  if (studio && publicExists(studio)) return studio;
  const key = model ? RENDER[model] : undefined;
  return key && publicExists(`render/${key}.webp`) ? `/render/${key}.webp` : null;
}
