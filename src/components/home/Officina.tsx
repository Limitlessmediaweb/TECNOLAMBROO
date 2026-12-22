import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { LocalLink as Link } from "@/components/ui/LocalLink";

/** Le sei foto vere, nell'ordine del lavoro (scripts/foto-wow-22-12.py). */
const FOTO = ["officina-1-materiale", "officina-2-fresatura", "officina-3-formatura", "officina-4-saldatura", "officina-5-collaudo", "officina-6-imballo"];

/**
 * «Dentro l'officina» (22/12/2026): sei fotografie vere nell'ordine del lavoro, dal tubo di ottone al pezzo imballato.
 * PC con mouse: la sezione resta ferma e la fila scorre in orizzontale mentre si scende (position: sticky +
 * animation-timeline in CSS, home-wow.css: nessun JavaScript). Telefono, tablet, browser senza supporto e
 * «riduci movimento»: fila scorrevole con il dito o la tastiera (scroll-snap). I numeri ci sono perché è una sequenza.
 */
export async function Officina() {
  const t = await getTranslations("homeV5.workshop");
  const passi = t.raw("steps") as { k: string; t: string; alt: string }[];
  return (
    <section className="hw-off hv-dark" data-tone="dark" aria-labelledby="hw-off-title" style={{ "--n": passi.length } as React.CSSProperties}>
      <div className="hw-off-fermo">
        <div className="hw-off-riga">
          <header className="hw-off-testa">
            <p className="hv-eyebrow">{t("eyebrow")}</p>
            <h2 id="hw-off-title" className="hv-h2 hv-h2--xl">
              {t("title")}
            </h2>
            <p className="hv-lead">{t("text")}</p>
            <Link href={{ pathname: "/azienda", hash: "officina" }} className="hv-link">
              {t("cta")}
              <ArrowRight aria-hidden="true" strokeWidth={1.75} />
            </Link>
            <p className="hw-off-invito" aria-hidden="true">
              {t("hint")}
            </p>
          </header>
          <ol className="hw-off-fila" tabIndex={0} aria-label={t("eyebrow")}>
            {passi.map((p, i) => (
              <li key={p.k} className="hw-off-passo" style={{ "--k": i } as React.CSSProperties}>
                <figure>
                  <div className="hw-off-foto">
                    <Image src={`/foto/wow/${FOTO[i]}.webp`} alt={p.alt} width={1200} height={1500} sizes="(min-width: 64rem) 30rem, 78vw" />
                  </div>
                  <figcaption>
                    <span className="hw-off-n" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <strong>{p.k}</strong>
                    <span>{p.t}</span>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ol>
        </div>
        <span className="hw-off-avanza" aria-hidden="true" />
      </div>
    </section>
  );
}
