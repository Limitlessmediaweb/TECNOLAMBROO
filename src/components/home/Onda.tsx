import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Box } from "lucide-react";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { FLANGE } from "@/data/flange";
import { bandaDitta } from "@/data/waveguides";
import { WR } from "@/data/wr";
import { CONFIG_GUIDA } from "@/3d/config-guida";
import { disegnoDi } from "@/3d/disegni-interni";
import { GuidaOnda } from "./GuidaOnda";

/**
 * «Dentro la guida» (23/12/2026): un tratto dritto WR-90 con due flange UBR 100 in 3D, che ruota seguendo lo
 * scorrimento e mostra in trasparenza il campo del modo TE10. Su PC il riquadro resta fermo (position: sticky,
 * solo CSS) mentre i tre testi scorrono; su telefono scorre con la pagina.
 * Tutti i numeri scritti qui vengono dai dati del sito (sezione, banda della ditta, sigla della flangia).
 * Il 3D è in GuidaOnda.tsx; chi non lo può avere vede la stessa scena come immagine (scripts/render-guida-onda.mjs).
 */
export async function Onda() {
  const locale = await getLocale();
  const t = await getTranslations("homeV5.wave");
  const tc = await getTranslations("homeV5");
  const wr = WR.find((x) => x.id === CONFIG_GUIDA.wr);
  const flangia = FLANGE.find((x) => x.id === CONFIG_GUIDA.flangiaA);
  if (!wr || !flangia) return null;
  const banda = bandaDitta(wr.id, wr);
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const sigla = disegnoDi(flangia.id)?.sigla ?? flangia.nome;
  const passi = t.raw("steps") as { k: string; t: string }[];
  const dati = [
    { k: t("specs.section"), v: `${n.format(wr.a)} × ${n.format(wr.b)} mm` },
    { k: t("specs.band"), v: `${n.format(banda.min)}–${n.format(banda.max)} GHz` },
    { k: t("specs.flanges"), v: sigla },
  ];
  return (
    <section className="hw-onda hv-dark" data-tone="dark" aria-labelledby="hw-onda-title">
      <div className="hw-onda-in">
        <div className="hw-onda-testo">
          <header className="hw-onda-testa">
            <p className="hv-eyebrow">{[wr.id, wr.iec, wr.wg].filter(Boolean).join(" · ")}</p>
            <h2 id="hw-onda-title" className="hv-h2">
              {t("title")}
            </h2>
            <p className="hv-lead">{t("text")}</p>
          </header>
          {passi.map((p) => (
            <div key={p.k} className="hw-onda-passo">
              <h3>{p.k}</h3>
              <p>{p.t}</p>
            </div>
          ))}
          <div className="hv-cta hw-onda-cta">
            <Link href="/configuratore" className="hv-btn hv-btn--azione" data-track="cta_shop_click" data-source="home_wave">
              <Box aria-hidden="true" strokeWidth={1.75} />
              {tc("config.cta")}
            </Link>
            <Link href={{ pathname: "/contatti", hash: "preventivo" }} className="hv-link" data-track="cta_quote_click" data-source="home_wave">
              {tc("cta.quote")}
              <ArrowRight aria-hidden="true" strokeWidth={1.75} />
            </Link>
          </div>
        </div>
        <figure className="hw-onda-fig">
          <GuidaOnda frequenza={(banda.min + banda.max) / 2}>
            {/* stessa scena del 3D, già aperta: è quello che resta dove il 3D non parte */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="hw-onda-img" src="/home/guida-onda-1200.webp" srcSet="/home/guida-onda-720.webp 720w, /home/guida-onda-1200.webp 1200w" sizes="(min-width: 64rem) 52vw, 92vw" alt={t("alt")} width={1200} height={960} loading="lazy" decoding="async" />
          </GuidaOnda>
          <figcaption>
            <dl className="hw-onda-dati">
              {dati.map((d) => (
                <div key={d.k}>
                  <dt>{d.k}</dt>
                  <dd>{d.v}</dd>
                </div>
              ))}
            </dl>
            <p className="hw-onda-nota">{t("note")}</p>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
