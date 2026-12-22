import Image from "next/image";
import { getTranslations } from "next-intl/server";

/**
 * Fascia fotografica a tutta larghezza (22/12/2026): una foto VERA d'archivio delle guide flessibili,
 * che si apre e scorre più lenta della pagina. Il movimento è tutto in CSS (animation-timeline: view(),
 * home-wow.css): niente JavaScript, niente librerie. Dove il browser non lo supporta o con «riduci movimento»
 * la foto resta ferma. Due ritagli: orizzontale per PC e tablet, verticale per telefono (il browser scarica
 * solo quello che si vede).
 */
export async function Pellicola() {
  const t = await getTranslations("homeV5.film");
  return (
    <section className="hw-film hv-dark" data-tone="dark" aria-labelledby="hw-film-title">
      <div className="hw-film-quadro">
        <Image className="hw-film-img hw-film-img--largo" src="/foto/wow/pellicola.webp" alt={t("alt")} width={2400} height={1350} sizes="100vw" />
        <Image className="hw-film-img hw-film-img--alto" src="/foto/wow/pellicola-m.webp" alt={t("alt")} width={1200} height={1500} sizes="100vw" />
        <div className="hw-film-testo">
          <h2 id="hw-film-title" className="hw-film-titolo">
            {t("title")}
          </h2>
          <p className="hw-film-sotto">{t("text")}</p>
          <p className="hw-film-credito">{t("credit")}</p>
        </div>
      </div>
    </section>
  );
}
