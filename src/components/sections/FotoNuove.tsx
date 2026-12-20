import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { pick } from "@/i18n/locales";
import type { Locale } from "@/i18n/routing";
import { Gallery, type Photo } from "@/components/ui/Gallery";
import { PHOTO_ALTS, PHOTO_DIRS, workshopArea } from "@/data/photos";
import { publicImages } from "@/lib/public-files";

/**
 * Galleria delle foto nuove degli interni: legge public/foto-nuove/ alla build. Basta copiare lì i file
 * (JPG, PNG, WebP, AVIF): next/image li ridimensiona e li serve in AVIF/WebP, con caricamento differito.
 * Cartella vuota = il blocco non esiste e nella pagina restano le foto attuali.
 * Didascalia dal nome del file (lavorazione, collaudo, magazzino; altrimenti «Officina»).
 *
 * Prima della galleria, le foto vere dell'officina in public/foto/officina-nuove/ (officina-*.webp, verticali):
 * una griglia a tre, ognuna nel suo formato, senza tagli pesanti.
 */
export async function FotoNuove() {
  const files = publicImages(PHOTO_DIRS.nuove);
  const verticali = publicImages(PHOTO_DIRS.officinaNuove).filter((f) => /\/officina-[^/]+$/.test(f));
  if (!files.length && !verticali.length) return null;
  const t = await getTranslations("workshop");
  const g = await getTranslations("gallery");
  const locale = (await getLocale()) as Locale;
  const photos: Photo[] = files.map((src, i) => {
    const area = workshopArea(src);
    const what = area ? t(`areas.${area}`) : t("generic");
    return { src, alt: (PHOTO_ALTS[src] ? pick(PHOTO_ALTS[src], locale) : undefined) ?? t("alt", { what: what.toLowerCase(), n: i + 1 }) };
  });
  return (
    <section id="officina" className="section-y scroll-mt-20 border-t border-line" aria-labelledby="foto-nuove-title">
      <div className="container-site">
        <h2 id="foto-nuove-title" className="text-display-l font-bold">
          {t("title")}
        </h2>
        <p className="mt-4 max-w-[56ch] text-lead text-muted">{t("body")}</p>
        {verticali.length ? (
          <ul className="mt-10 grid max-w-5xl gap-4 sm:grid-cols-3" data-officina-vere={verticali.length}>
            {verticali.map((src, i) => (
              <li key={src} className="photo-slot">
                <div className="photo-slot-frame aspect-[3/4]">
                  <Image src={src} alt={(PHOTO_ALTS[src] ? pick(PHOTO_ALTS[src], locale) : undefined) ?? t("alt", { what: t("generic").toLowerCase(), n: i + 1 })} fill sizes="(min-width: 64rem) 20rem, (min-width: 40rem) 30vw, 92vw" className="object-cover" />
                </div>
              </li>
            ))}
          </ul>
        ) : null}
        {photos.length ? (
          <div className="mt-10 max-w-5xl">
            <Gallery photos={photos} labels={{ open: g("open"), close: g("close"), prev: g("prev"), next: g("next"), counter: g("counter") }} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
