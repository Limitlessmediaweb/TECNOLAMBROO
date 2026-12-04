import { getImageProps } from "next/image";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, FileUp, Mail, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { localizedHref } from "@/components/ui/TrackedLink";
import { InlineScript } from "@/components/ui/InlineScript";
import type { Locale } from "@/i18n/routing";
import { CERTIFICATIONS } from "@/data/certifications";
import { COMPANY, whatsappHref } from "@/data/site";
import { FLANGE } from "@/data/flange";
import { productFamilies } from "@/lib/product-families";
import type { PartType } from "@/data/configurator/types";
import { CATALOGO, configurazioneBase, configurazioneFlangia, prodottoDi } from "@/3d/dati";
import { disegnoDi } from "@/3d/disegni-interni";
import { flangiaVerificata } from "@/3d/verificati";
import { PhotoSlot } from "@/components/ui/PhotoSlot";
import { Backdrop } from "./HomeNext";
import { HomePart3D } from "./HomePart3D";
import { FlangeCards3D, type CardFlangia } from "./FlangeCards3D";
import "./home-next.css";
import "./home-papa.css";

/** Famiglie in home (le altre in /prodotti). */
const MAX_FAMIGLIE = 6;
const SALTA: PartType[] = ["spacer"];
/** Una flangia per tipo, tutte con 3D verificato: piana, con gola, con choke. */
const FLANGE_HOME = ["UBR-100", "PBR-100", "CBR-100"];
/** Famiglia del catalogo → pezzo del motore 3D (src/data/prodotti.ts) mostrato nella card. */
const PEZZO_3D: Partial<Record<PartType, string>> = {
  straight: "dritto",
  twistable: "twistabile",
  seamless: "seamless",
  bend: "curva-e",
  twist: "twist",
  offset: "disassato",
  transition: "transizione-112-90",
  termination: "terminazione",
  pressure: "pressurizzatore",
};
const FORMATI = ["STEP", "IGES", "STL", "PDF", "DWG", "DXF"];

/**
 * Home per l'anteprima di papà (03/12/2026):
 *   1) hero (A leggera o B «Segui il segnale», scelta in page.tsx)  2) prodotti principali, tutti con il 3D
 *   3) configuratore 3D  4) su misura  5) settori  6) perché Tecnolambro con le foto dell'officina
 *   7) richiedi un preventivo.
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

  // famiglie di prodotto: stessa card delle flange (miniatura che diventa 3D al passaggio o al tocco)
  const prodotti: CardFlangia[] = [];
  for (const c of famiglie) {
    const pezzo = prodottoDi(CATALOGO, PEZZO_3D[c.type] ?? "");
    if (!pezzo) continue;
    prodotti.push({
      id: pezzo.id,
      nome: types(`${c.type}.name`),
      tipo: types(`${c.type}.short`),
      meta: `${c.range} · ${tn("products.sizes", { count: c.sizes.length })}`,
      href: await localizedHref(c.href),
      config: configurazioneBase(CATALOGO, pezzo),
    });
  }

  const settori = tn.raw("sectors.items") as { title: string; text: string }[];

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
        <FlangeCards3D cards={prodotti} hintMouse={t("products.hintMouse")} hintTouch={t("products.hintTouch")} open={t("products.openFamily")} track="home_family_click" className="hx-cards--flange hx-cards--prodotti" />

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

      {/* 3) Configuratore 3D */}
      <section className="hx-section hx-config hx-band" aria-labelledby="hx-config">
        <Backdrop src="/foto/sfondi/bg-segnale.webp" />
        <div className="hx-config-copy">
          <p className="hx-eyebrow">{tn("config.eyebrow")}</p>
          <h2 id="hx-config" className="hx-title hx-title--xl">
            {tn("config.title")}
          </h2>
          <p className="hx-lead">{tn("config.text")}</p>
          <Link href="/configuratore" className="sj-btn sj-btn--primary hx-btn" data-track="cta_shop_click" data-source="home_config">
            {tn("config.cta")}
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
        </div>
        <div className="hx-config-stage">
          <HomePart3D poster={locale === "it" ? "/home/configuratore.webp" : "/home/configurator-en.webp"} alt={tn("config.imgAlt")} />
        </div>
      </section>

      {/* 4) Su misura */}
      <section className="hx-section hx-custom" aria-labelledby="hx-custom">
        <div className="hx-custom-inner">
          <FileUp className="hx-custom-icon" aria-hidden="true" strokeWidth={1.25} />
          <div>
            <p className="hx-eyebrow">{tn("custom.eyebrow")}</p>
            <h2 id="hx-custom" className="hx-title">
              {tn("custom.title")}
            </h2>
            <p className="hx-lead">{tn("custom.text")}</p>
            <p className="hx-formats">
              <span className="sr-only">{tn("custom.formatsLabel")}: </span>
              {FORMATI.map((f) => (
                <span key={f}>{f}</span>
              ))}
            </p>
            <div className="hx-cta-row">
              <Link href={{ pathname: "/configuratore", hash: "disegno" }} className="sj-btn sj-btn--primary hx-btn" data-track="cta_drawing_click" data-source="home_custom">
                {tn("custom.cta")}
                <ArrowRight aria-hidden="true" strokeWidth={1.75} />
              </Link>
              <Link href="/su-misura" className="hx-link">
                {tn("custom.more")}
                <ArrowRight aria-hidden="true" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5) Settori */}
      <section className="hx-section" aria-labelledby="hx-sectors">
        <header className="hx-head">
          <p className="hx-eyebrow">{tn("sectors.eyebrow")}</p>
          <h2 id="hx-sectors" className="hx-title">
            {tn("sectors.title")}
          </h2>
        </header>
        <ul className="hx-why">
          {settori.map((p) => (
            <li key={p.title}>
              <p className="hx-why-k">{p.title}</p>
              <p className="hx-why-v">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 6) Perché Tecnolambro */}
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
        {/* foto vere dell'officina (public/foto/officina) */}
        <div className="hx-photos">
          <div>
            <PhotoSlot id="cnc" alt={tn("about.photos.cncAlt")} caption={tn("about.photos.cnc")} sizes="(min-width: 48rem) 62vw, 92vw" />
          </div>
          <div>
            <PhotoSlot id="montaggio-flange" alt={tn("about.photos.flangesAlt")} caption={tn("about.photos.flanges")} sizes="(min-width: 48rem) 36vw, 92vw" />
          </div>
          <div>
            <PhotoSlot id="collaudo" alt={tn("about.photos.testAlt")} caption={tn("about.photos.test")} sizes="(min-width: 48rem) 36vw, 92vw" />
          </div>
        </div>
      </section>

      {/* 7) Richiedi un preventivo */}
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
              <dd className="grid">
                {COMPANY.phones.map((p) => (
                  <a key={p.number} href={p.href} data-track="contact_phone_click" data-source="home_final">
                    {p.number}
                  </a>
                ))}
              </dd>
            </div>
            <div>
              <dt>
                <MessageCircle aria-hidden="true" strokeWidth={1.5} />
                WhatsApp
              </dt>
              <dd>
                <a href={whatsappHref(locale)} target="_blank" rel="noopener" data-track="contact_whatsapp_click" data-source="home_final">
                  {COMPANY.whatsappDisplay}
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
