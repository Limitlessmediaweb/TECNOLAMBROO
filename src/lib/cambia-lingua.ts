import type { MouseEvent } from "react";
import { casaDi, destinazione, sitoDi } from "@/i18n/domini";
import type { Locale } from "@/i18n/locales";
import { bagaglioRichiesta } from "./request";

/**
 * Clic su una lingua che sta sull'altro dominio. L'HTML contiene già l'indirizzo vero (serve ai motori di ricerca);
 * qui si aggiunge quello che il browser non porta da un dominio all'altro: la lista «La tua richiesta».
 * Sul PC e sulle anteprime si resta nello stesso ambiente invece di uscire sul sito vero.
 */
export function versoAltroDominio(e: MouseEvent<HTMLAnchorElement>, href: string, lingua: Locale): void {
  if (!href.startsWith("http") || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const { location } = window;
  const url = destinazione(casaDi(location.host), location, sitoDi(lingua), new URL(href).pathname, location.search);
  if (url.origin !== location.origin) url.hash = bagaglioRichiesta();
  e.preventDefault();
  location.assign(url);
}
