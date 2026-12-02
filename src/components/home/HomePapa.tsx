import Image, { getImageProps } from "next/image";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, ArrowUpRight, Mail, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { localizedHref } from "@/components/ui/TrackedLink";
import { InlineScript } from "@/components/ui/InlineScript";
import type { Locale } from "@/i18n/routing";
import { CERTIFICATIONS } from "@/data/certifications";
import { COMPANY, whatsappHref } from "@/data/site";
import { FLANGE } from "@/data/flange";
import { productFamilies } from "@/lib/product-families";
import type { PartType } from "@/data/configurator/types";
import { CATALOGO, configurazioneFlangia } from "@/3d/dati";
import { disegnoDi } from "@/3d/disegni-interni";
import { flangiaVerificata } from "@/3d/verificati";
import { PartGlyph } from "./PartGlyph";
import { Backdrop, cardImage } from "./HomeNext";
import { FlangeCards3D, type CardFlangia } from "./FlangeCards3D";
import "./home-next.css";
import "./home-papa.css";

/** Famiglie in home (le altre in /prodotti). */
const MAX_FAMIGLIE = 6;
const SALTA: PartType[] = ["spacer"];
/** Una flangia per tipo, tutte con 3D verificato: piana, con gola, con choke. */
const FLANGE_HOME = ["UBR-100", "PBR-100", "CBR-100"];

/**
 * Home per l'anteprima di papà (03/12/2026), in 4 blocchi:
 *   1) hero (A leggera o B «Segui il segnale», scelta in page.tsx)  2) prodotti principali
 *   3) perché Tecnolambro  4) richiedi un preventivo.
 * Qui i blocchi 2–4. Tutto scuro come la scena (data-tone="dark": header scuro con blur).
 * Solo dati già presenti nel sito: nessun numero nuovo.
 */
export async function HomePapa() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("homePapa");
  const tn = await getTranslations("homeNext");
  const types = await getTranslations("configurator.types");
  const ts = await getTranslations("schede");
  const famiglie = productFamilies(locale).filter((c) => !SALTA.includes(c.type)).slice(0, MAX_FAMIGLIE);

  const cards: CardFlangia[] = [];
  for (const id of FLANGE_HOME) {
    const f = FLANGE.find((x) => x.id === id);
    if (!f || !flangiaVerificata(id)) continue;
    const sigla = disegnoDi(id)?.sigla ?? f.nome;
    cards.push({
      id,
      nome: ts("flangia", { sigla }),
      tipo: ts(f.stile === "piana" ? "tipoPiana" : f.stile === "gola" ? "tipoGola" : "tipoChoke"),
      meta: `${f.perWR.join(", ")} · ${f.standard}`,
      href: await localizedHref({ pathname: "/flange/[id]", params: { id } }),
      config: configurazioneFlangia(CATALOGO, f),
    });
  }

  const punti = [
    { k: t("why.p1k"), v: t("why.p1v") },
    { k: CERTIFICATIONS.map((c) => c.standard).join(" · "), v: t("why.p2v") },
    { k: t("why.p3k"), v: t("why.p3v") },
    { k: t("why.p4k"), v: t("why.p4v") },
  ];

  return (
    <>
      {/* 2) Prodotti principali */}
      <section className="hx-section" aria-labelledby="hx-products" id="prodotti-principali">
        <header className="hx-head">
          <p className="hx-eyebrow">{t("products.eyebrow")}</p>
          <h2 id="hx-products" className="hx-title">
            {t("products.title")}
          </h2>
          <p className="hx-lead">{t("products.text")}</p>
        </header>
        <ul className="hx-cards" data-count={famiglie.length}>
          {famiglie.map((c) => {
            const img = cardImage(c.type);
            return (
              <li key={c.type}>
                <Link href={c.href} className="hx-card" data-track="home_family_click" data-source={c.type}>
                  <span className="hx-card-art" data-kind={img?.kind}>
                    {img ? (
                      <Image src={img.src} alt={tn("products.imgAlt", { name: types(`${c.type}.name`) })} fill sizes="(min-width: 80rem) 18vw, (min-width: 64rem) 30vw, (min-width: 40rem) 46vw, 88px" loading="lazy" />
                    ) : (
                      <PartGlyph type={c.type} />
                    )}
                  </span>
                  <span className="hx-card-body">
                    <span className="hx-card-name">{types(`${c.type}.name`)}</span>
                    <span className="hx-card-short">{types(`${c.type}.short`)}</span>
                    <span className="hx-card-meta">
                      <span>{c.range}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tn("products.sizes", { count: c.sizes.length })}</span>
                    </span>
                  </span>
                  <ArrowUpRight className="hx-card-arrow" aria-hidden="true" strokeWidth={1.5} />
                </Link>
              </li>
            );
          })}
        </ul>

        {cards.length ? (
          <div className="hx-flange">
            <header className="hx-flange-head">
              <h3 className="hx-subtitle">{t("products.flangeTitle")}</h3>
              <p className="hx-lead">{t("products.flangeText")}</p>
            </header>
            <FlangeCards3D cards={cards} hintMouse={t("products.hintMouse")} hintTouch={t("products.hintTouch")} open={t("products.open")} />
          </div>
        ) : null}

        <p className="hx-more">
          <Link href="/prodotti" className="hx-link">
            {tn("products.all")}
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
          <Link href="/flange" className="hx-link">
            {t("products.allFlange")}
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
        </p>
      </section>

      {/* 3) Perché Tecnolambro */}
      <section className="hx-section" aria-labelledby="hx-why">
        <header className="hx-head">
          <p className="hx-eyebrow">{t("why.eyebrow")}</p>
          <h2 id="hx-why" className="hx-title">
            {t("why.title")}
          </h2>
        </header>
        <ul className="hx-why">
          {punti.map((p) => (
            <li key={p.k}>
              <p className="hx-why-k">{p.k}</p>
              <p className="hx-why-v">{p.v}</p>
            </li>
          ))}
        </ul>
        <div className="hx-iso">
          {CERTIFICATIONS.map((c) => (
            <Link key={c.id} href={{ pathname: "/azienda", hash: "qualita" }} className="sj-iso-badge">
              <ShieldCheck aria-hidden="true" strokeWidth={1.75} />
              {c.standard}
            </Link>
          ))}
          <Link href="/azienda" className="hx-link">
            {tn("about.more")}
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
        </div>
      </section>

      {/* 4) Richiedi un preventivo */}
      <section className="hx-section hx-cta" aria-labelledby="hx-cta">
        <div className="hx-cta-inner hx-has-bg">
          <Backdrop src="/foto/sfondi/bg-rame.webp" />
          <h2 id="hx-cta" className="hx-title hx-title--xl">
            {t("cta.title")}
          </h2>
          <p className="hx-lead">{t("cta.text")}</p>
          <div className="hx-cta-row">
            <Link href={{ pathname: "/contatti", hash: "preventivo" }} className="sj-btn sj-btn--primary hx-btn" data-track="cta_quote_click" data-source="home_final">
              {tn("cta.quote")}
              <ArrowRight aria-hidden="true" strokeWidth={1.75} />
            </Link>
          </div>
          <dl className="hx-contacts">
            <div>
              <dt>
                <Phone aria-hidden="true" strokeWidth={1.5} />
                {tn("cta.phone")}
              </dt>
              <dd>
                <a href={COMPANY.phoneHref} data-track="contact_phone_click" data-source="home_final">
                  {COMPANY.phone}
                </a>
              </dd>
            </div>
            <div>
              <dt>
                <MessageCircle aria-hidden="true" strokeWidth={1.5} />
                WhatsApp
              </dt>
              <dd>
                <a href={whatsappHref(locale)} target="_blank" rel="noopener" data-track="contact_whatsapp_click" data-source="home_final">
                  {COMPANY.phone}
                </a>
              </dd>
            </div>
            <div>
              <dt>
                <Mail aria-hidden="true" strokeWidth={1.5} />
                {tn("cta.email")}
              </dt>
              <dd>
                <a href={`mailto:${COMPANY.email}`} data-track="contact_email_click" data-source="home_final">
                  {COMPANY.email}
                </a>
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
}

/** Foto dell'hero per telefono, letta alla build (la home è statica). */
const FOTO_TELEFONO = `data:image/avif;base64,${readFileSync(join(process.cwd(), "public", "foto", "hero-a", "flessibile-dorata-480.avif")).toString("base64")}`;

/**
 * Hero A «leggera»: titolo, sottotitolo, due bottoni e a destra una foto statica (WebP/AVIF da
 * next/image, con priorità). Niente 3D né animazioni sopra la piega.
 */
export async function HeroA() {
  const t = await getTranslations("homePapa.hero");
  const { props: fotoComputer } = getImageProps({ src: "/foto/hero-a/flessibile-dorata.webp", alt: t("imgAlt"), width: 1200, height: 1200, quality: 60, sizes: "36vw", fetchPriority: "high", loading: "eager" });
  return (
    <section className="hxa" aria-labelledby="hxa-title">
      {/* header scuro già al primo disegno (DarkHeaderSync lo farebbe solo dopo l'idratazione: niente lampo chiaro) */}
      <InlineScript html={'document.documentElement.dataset.darkHeader="on"'} />
      <div className="hxa-copy">
        <p className="hx-eyebrow">{t("eyebrow")}</p>
        <h1 id="hxa-title" className="hxa-title">
          {t("title")}
        </h1>
        <p className="hxa-text">{t("text")}</p>
        <div className="hxa-cta">
          <Link href={{ pathname: "/contatti", hash: "preventivo" }} className="sj-btn sj-btn--primary hx-btn" data-track="cta_quote_click" data-source="home_hero_a">
            {t("ctaQuote")}
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
          <Link href="/configuratore" className="sj-btn hx-btn hxa-btn-ghost" data-track="cta_shop_click" data-source="home_hero_a">
            {t("ctaConfig")}
          </Link>
        </div>
      </div>
      <div className="hxa-foto">
        <picture>
          {/* telefono e tablet: foto piccola (AVIF 480 px, 5 KB) dentro l'HTML, si vede insieme al testo senza
              aspettare la rete (LCP). Computer: next/image normale, AVIF/WebP alla misura giusta. */}
          <source media="(max-width: 63.99rem)" type="image/avif" srcSet={FOTO_TELEFONO} />
          {/* eslint-disable-next-line jsx-a11y/alt-text -- props (alt incluso) da getImageProps */}
          <img {...fotoComputer} />
        </picture>
      </div>
    </section>
  );
}
