import { getImageProps } from "next/image";
import "./wow.css";

/**
 * Fascia fotografica a tutta larghezza per le pagine interne (22/12/2026 sera): la stessa della home
 * (components/home/Pellicola), con foto, titolo e testo a scelta. Solo foto VERE (public/foto/wow,
 * scripts/foto-wow-22-12.py). Il movimento è in CSS (wow.css): si apre e scorre più lenta della pagina;
 * senza supporto o con «riduci movimento» resta ferma. Due ritagli in un <picture>: il browser ne scarica uno.
 */
export function Fascia({
  id,
  src,
  srcMobile,
  alt,
  titolo,
  testo,
  credito,
  posizione = "50% 50%",
}: {
  id: string;
  /** ritaglio 16:9, 2400×1350 */
  src: string;
  /** ritaglio 4:5, 1200×1500 */
  srcMobile: string;
  alt: string;
  titolo: string;
  testo?: string;
  credito?: string;
  /** object-position del ritaglio largo */
  posizione?: string;
}) {
  const comune = { alt, sizes: "100vw" };
  const largo = getImageProps({ ...comune, src, width: 2400, height: 1350 }).props;
  const alto = getImageProps({ ...comune, src: srcMobile, width: 1200, height: 1500 }).props;
  return (
    <section className="ww-fascia" data-tone="dark" aria-labelledby={id}>
      <div className="ww-fascia-quadro">
        <picture>
          <source media="(min-width: 48rem)" srcSet={largo.srcSet} sizes="100vw" />
          <img {...alto} alt={alt} style={{ objectPosition: posizione }} />
        </picture>
        <div className="ww-fascia-testo container-site">
          <h2 id={id} className="ww-fascia-titolo">
            {titolo}
          </h2>
          {testo ? <p className="ww-fascia-sotto">{testo}</p> : null}
          {credito ? <p className="ww-credito">{credito}</p> : null}
        </div>
      </div>
    </section>
  );
}
