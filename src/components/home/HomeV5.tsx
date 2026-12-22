import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Box, Factory, FileUp, FlaskConical, Mail, MessageCircle, Phone, Radar, SatelliteDish, ShieldCheck } from "lucide-react";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { localizedHref } from "@/components/ui/TrackedLink";
import { InlineScript } from "@/components/ui/InlineScript";
import { JsonLd } from "@/components/ui/JsonLd";
import { PhotoSlot } from "@/components/ui/PhotoSlot";
import { minuscolo } from "@/lib/seo";
import type { Locale } from "@/i18n/routing";
import { CERTIFICATIONS } from "@/data/certifications";
import { COMPANY, ENV, whatsappHref } from "@/data/site";
import { FLANGE, flangiaUsabile } from "@/data/flange";
import { WR } from "@/data/wr";
import { productFamilies } from "@/lib/product-families";
import type { PartType } from "@/data/configurator/types";
import { CATALOGO, configurazioneBase, configurazioneFlangia, prodottoDi } from "@/3d/dati";
import { disegnoDi } from "@/3d/disegni-interni";
import { urlMiniatura } from "@/3d/percorsi";
import { FINITURE_CARD, PEZZO_3D } from "@/3d/pezzo-famiglia";
import { fotoFlangia, fotoProdotto, inquadraturaFoto } from "@/lib/foto-prodotti";
import { FlangeCards3D, type CardFlangia } from "./FlangeCards3D";
import { HeroPezzo } from "./HeroPezzo";
import { POSTER_HERO_AVIF_640 } from "@/data/poster-hero";
import { FONT_HERO_BASE64 } from "@/data/font-hero";
import { Rivela } from "./Rivela";
import { Officina } from "./Officina";
import { Pellicola } from "./Pellicola";
import { Riflettore } from "./Riflettore";
import TRACCIA from "./hero-traccia.json";
import "./home-v5.css";
import "./home-wow.css";

/** Famiglie in home (le altre in /prodotti). */
const MAX_FAMIGLIE = 6;
const SALTA: PartType[] = ["spacer"];
/** Una flangia per tipo: piana, con gola, con choke. */
const FLANGE_HOME = ["UBR-100", "PBR-100", "CBR-100"];
/** Pezzi costruiti dal 1987: il titolare conferma «almeno 100.000» (18/12/2026). Non alzarlo senza conferma. */
const PEZZI_COSTRUITI = 100000;
/**
 * Configurazioni del configuratore, arrotondate PER DIFETTO (calcolo del 18/12/2026, REPORT-18-12.md).
 * Conteggio più prudente: solo misure confermate del catalogo, flange 1/2 invertite = stesso pezzo,
 * transizioni in un solo verso, senza guaina, geometria, accessori né voci «altro»: 43.941.
 * Contando tutto ciò che il configuratore permette sono 181.430. Se il catalogo cambia, ricalcolare.
 */
const CONFIGURAZIONI = 40000;
const FORMATI = ["STEP", "IGES", "STL", "PDF", "DWG", "DXF"];
const ICONE_SETTORI = [Radar, SatelliteDish, FlaskConical, Factory];

/**
 * Keyframe dell'impulso sopra il poster: gli stessi punti che percorre l'impulso 3D (asse della guida
 * proiettato nella posa di partenza, scripts/render-home-v5.mjs → hero-traccia.json), con la stessa
 * accelerazione e gli stessi tempi di src/3d/hero.ts (VIAGGIO 6% → 60% del ciclo). Solo transform e opacity.
 */
/**
 * Poster dell'hero: è l'elemento più grande del primo schermo (LCP). La versione AVIF da 640 px è scritta
 * dentro la pagina (data URI, src/data/poster-hero.ts): arriva con l'HTML e si disegna nel primo fotogramma,
 * senza aspettare un'altra richiesta. «sizes» sotto i 40rem dichiara apposta uno spazio piccolo (10rem):
 * così i telefoni, anche con schermo 3x o 4x, prendono sempre la versione in linea (640 px su ~290 px
 * di lato: oltre 2x) e non vanno a scaricare quella da 1200 px. Tablet e PC scelgono come prima.
 * decoding="sync": l'immagine è già in pagina, va disegnata insieme al testo e non un fotogramma dopo.
 * Chi non legge l'AVIF usa i WebP del tag img, come prima.
 */
function PosterHero({ alt }: { alt: string }) {
  return (
    <picture className="hv-pezzo-poster">
      <source type="image/avif" srcSet={`${POSTER_HERO_AVIF_640} 640w, /home/hero-pezzo-1200.avif 1200w`} sizes="(min-width: 64rem) 42vw, (min-width: 40rem) 22rem, 10rem" />
      <img
        src="/home/hero-pezzo-1200.webp"
        srcSet="/home/hero-pezzo-640.webp 640w, /home/hero-pezzo-1200.webp 1200w"
        sizes="(min-width: 64rem) 42vw, (min-width: 40rem) 22rem, 70vw"
        alt={alt}
        width={1200}
        height={1200}
        fetchPriority="high"
        decoding="sync"
        className="hv-pezzo-img"
      />
    </picture>
  );
}

function cssImpulso(punti: [number, number][]): string {
  const N = 18;
  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  const a = (u: number): [number, number] => {
    const f = u * (punti.length - 1);
    const i = Math.min(punti.length - 2, Math.floor(f));
    const k = f - i;
    return [punti[i][0] + (punti[i + 1][0] - punti[i][0]) * k, punti[i][1] + (punti[i + 1][1] - punti[i][1]) * k];
  };
  const riga = (pct: number, u: number, o: number) => {
    const [x, y] = a(u);
    return `${pct.toFixed(1)}%{transform:translate(${(x * 100).toFixed(1)}%,${(y * 100).toFixed(1)}%);opacity:${o.toFixed(2)}}`;
  };
  const righe = [riga(0, 0, 0), riga(6, 0, 0)];
  for (let j = 1; j < N; j++) {
    const u = ease(j / N);
    righe.push(riga(6 + (j / N) * 54, u, Math.min(1, u * 9, (1 - u) * 9)));
  }
  righe.push(riga(60, 1, 0), riga(100, 1, 0));
  return `@keyframes hv-impulso{${righe.join("")}}`;
}

/** Il pezzo dell'hero: curva in rame con l'interno argentato (forma generica, nessuna quota). */
const PEZZO_HERO = "curva-e";

/**
 * Home (05/12/2026, decisione del titolare): hero leggera con un pezzo in 3D che ruota piano, numeri
 * grandi, sezioni chiare e scure alternate, accento rame accanto al blu del logo.
 *   1) hero  2) numeri  3) prodotti e flange (3D al passaggio)  4) configuratore  5) su misura
 *   6) settori  7) perché Tecnolambro  8) preventivo e contatti.
 * Solo dati già presenti nel sito. Nessuna quota, nessun cliente o logo di terzi.
 */
export async function HomeV5() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("homeV5");
  const tr = await getTranslations("trust");
  const types = await getTranslations("configurator.types");
  const ts = await getTranslations("schede");
  const tutte = productFamilies(locale);
  const famiglie = tutte.filter((c) => !SALTA.includes(c.type)).slice(0, MAX_FAMIGLIE);
  const nFlange = FLANGE.filter(flangiaUsabile).length;

  const hero = prodottoDi(CATALOGO, PEZZO_HERO);
  const configHero = hero ? { ...configurazioneBase(CATALOGO, hero), parametri: { materiale: "rame" }, finitureInterne: ["interno-argentatura"] } : null;

  const prodotti: CardFlangia[] = [];
  for (const c of famiglie) {
    const pezzo = prodottoDi(CATALOGO, PEZZO_3D[c.type] ?? "");
    if (!pezzo) continue;
    prodotti.push({
      id: pezzo.id,
      nome: types(`${c.type}.name`),
      tipo: types(`${c.type}.short`),
      meta: `${c.range} · ${t("products.sizes", { count: c.sizes.length })}`,
      href: await localizedHref(c.href),
      config: { ...configurazioneBase(CATALOGO, pezzo), ...FINITURE_CARD[pezzo.id] },
      foto: fotoProdotto(pezzo.id, pezzo.famiglia),
      posa: inquadraturaFoto(pezzo.id),
      alt: t.has(`products.alt.${c.type}`) ? t(`products.alt.${c.type}`) : types(`${c.type}.name`),
    });
  }

  const flange: CardFlangia[] = [];
  for (const id of FLANGE_HOME) {
    const f = FLANGE.find((x) => x.id === id);
    if (!f) continue;
    const nomeFlangia = ts("flangia", { sigla: disegnoDi(id)?.sigla ?? f.nome });
    flange.push({
      id,
      nome: nomeFlangia,
      alt: t("products.flangeAlt", { nome: nomeFlangia, wr: f.perWR.join(", "), tipo: minuscolo(ts(f.stile === "piana" ? "tipoPiana" : f.stile === "gola" ? "tipoGola" : "tipoChoke"), locale) }),
      tipo: ts(f.stile === "piana" ? "tipoPiana" : f.stile === "gola" ? "tipoGola" : "tipoChoke"),
      meta: `${f.perWR.join(", ")} · ${f.standard}`,
      href: await localizedHref({ pathname: "/flange/[id]", params: { id } }),
      config: configurazioneFlangia(CATALOGO, f),
      foto: fotoFlangia(id),
      posa: inquadraturaFoto(id),
    });
  }

  const numeri = [
    { v: [COMPANY.founded], k: t("stats.since") },
    { v: [24, "/", 48], u: "h", k: t("stats.quote") },
    { v: [CERTIFICATIONS.length], u: "ISO", k: t("stats.iso", { list: CERTIFICATIONS.map((c) => c.standard).join(" · ") }) },
    // dato confermato dal titolare (18/12/2026): «almeno 100.000». Scrivere sempre 100.000+, mai di più.
    { v: [PEZZI_COSTRUITI, "+"], k: t("stats.pieces", { year: COMPANY.founded }), migliaia: true },
  ] satisfies { v: (number | string)[]; u?: string; k: string; migliaia?: boolean }[];
  // separatore delle migliaia della lingua (100.000 in IT/DE/ES, 100,000 in EN/ZH); l'anno resta senza
  const cifre = new Intl.NumberFormat(locale, { useGrouping: true });
  const passi = t.raw("config.steps") as string[];
  const settori = t.raw("sectors.items") as { title: string; text: string }[];
  const testoSettori = t.raw("sectors.text") as string[];
  const punti = t.raw("why.points") as { k: string; v: string }[];

  // dati strutturati: le famiglie di prodotto mostrate in home (schema.org ItemList di Product, senza prezzi)
  const assoluto = (percorso: string) => new URL(percorso, ENV.siteUrl).toString();
  const elencoProdotti = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: t("products.title"),
    itemListElement: prodotti.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: p.nome,
        description: `${p.tipo}. ${p.meta}`,
        url: assoluto(p.href),
        image: assoluto(urlMiniatura(p.id)),
        category: t("hero.eyebrow"),
        brand: { "@type": "Brand", name: COMPANY.brand },
        manufacturer: { "@id": `${ENV.siteUrl}/#organization` },
      },
    })),
  };

  return (
    <Rivela className="hv">
      <JsonLd data={elencoProdotti} />
      {/* Chrome aspetta a disegnare finché l'hero non è arrivato tutto (fino alla sezione dopo): con CSS e
          poster dentro l'HTML il primo disegno poteva partire a hero scritto a metà, e il testo poi si spostava.
          Gli altri browser ignorano la riga. */}
      <link rel="expect" href="#hv-dopo-hero" {...{ blocking: "render" }} />
      {/* 1) Hero */}
      <section className="hv-hero hv-dark" data-tone="dark" aria-labelledby="hv-title">
        {/* header scuro già al primo disegno (DarkHeaderSync lo farebbe solo dopo l'idratazione) */}
        <InlineScript html={'document.documentElement.dataset.darkHeader="on"'} />
        {/* percorso dell'impulso sul poster: stessi punti del 3D (hero-traccia.json) */}
        <style dangerouslySetInnerHTML={{ __html: cssImpulso(TRACCIA as [number, number][]) }} />
        {/* Carattere del titolo dentro l'HTML (8 KB) e registrato da uno script in linea PRIMA del primo disegno:
            passato come dati binari il browser lo ha pronto subito, quindi il titolo non cambia mai gli a capo a
            pagina aperta e l'hero non si sposta. Prima era un file a parte: quando arrivava tardi il titolo andava
            a capo in modo diverso e l'hero si spostava (CLS 0,15, PageSpeed del 06/12/2026). Un @font-face con
            data: non basta: viene attivato un attimo dopo il primo disegno. Senza JavaScript il titolo usa
            l'Archivo variabile (stesso disegno). */}
        <InlineScript
          html={`try{var b=atob("${FONT_HERO_BASE64}"),a=new Uint8Array(b.length),i=0;for(;i<b.length;i++)a[i]=b.charCodeAt(i);document.fonts.add(new FontFace("TL Hero",a,{weight:"800",style:"normal"}))}catch(e){}`}
        />
        <div className="hv-hero-in">
          <div className="hv-hero-copy">
            <p className="hv-eyebrow">{t("hero.eyebrow")}</p>
            <h1 id="hv-title" className="hv-h1">
              <span className="hv-h1-a">
                {t("hero.title1")
                  .split(" ")
                  .map((p, i) => (
                    <span key={i} className="hv-w" style={{ "--w": i } as React.CSSProperties}>
                      {p}{" "}
                    </span>
                  ))}
              </span>{" "}
              {/* «Collaudate una per una»: il testo pieno arriva con una passata di scansione (solo transform) */}
              <span className="hv-scan">
                <span className="hv-scan-base">{t("hero.title2")}</span>
                <span className="hv-scan-pieno" data-testo={t("hero.title2")} aria-hidden="true" />
              </span>
            </h1>
            <p className="hv-hero-text">{t("hero.text")}</p>
            <div className="hv-cta hv-hero-cta">
              <Link href={{ pathname: "/contatti", hash: "preventivo" }} className="hv-btn hv-btn--azione" data-track="cta_quote_click" data-source="home_hero">
                {t("cta.quote")}
                <ArrowRight aria-hidden="true" strokeWidth={2} />
              </Link>
              <Link href="/configuratore" className="hv-btn hv-btn--linea" data-track="cta_shop_click" data-source="home_hero">
                <Box aria-hidden="true" strokeWidth={1.75} />
                {t("hero.ctaConfig")}
              </Link>
            </div>
            <ul className="hv-hero-iso">
              <li className="hv-hero-tempo">{tr("quote24")}</li>
              {CERTIFICATIONS.map((c) => (
                <li key={c.id}>
                  <ShieldCheck aria-hidden="true" strokeWidth={1.75} />
                  {c.standard}
                </li>
              ))}
              <li>{t("hero.made")}</li>
            </ul>
          </div>
          <div className="hv-hero-stage">
            {configHero ? (
              <HeroPezzo config={configHero}>
                <PosterHero alt={t("hero.imgAlt")} />
              </HeroPezzo>
            ) : null}
            <p className="hv-hero-tag" aria-hidden="true">
              <span />
              {t("hero.tag")}
            </p>
          </div>
        </div>
      </section>

      {/* 2) Numeri: blocco scuro attaccato all'hero, cifre grandi con contatore */}
      <section id="hv-dopo-hero" className="hv-numeri hv-dark" data-tone="dark" aria-label={t("stats.aria")}>
        <dl className="hv-numeri-in" data-rv>
          {numeri.map((n, i) => (
            <div key={n.k} style={{ "--i": i } as React.CSSProperties}>
              <dt>
                <span className="hv-num-i" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className={"migliaia" in n && n.migliaia ? "hv-num-v hv-num-v--lungo" : "hv-num-v"}>
                  {n.v.map((x, j) => {
                    if (typeof x !== "number") return <span key={j}>{x}</span>;
                    const migliaia = "migliaia" in n && n.migliaia;
                    const testo = migliaia ? cifre.format(x) : String(x);
                    return (
                      <span key={j} data-conta={x} data-da={migliaia ? 0 : x > 1000 ? x - 60 : 0} data-lingua={migliaia ? locale : undefined} style={{ minWidth: migliaia ? `calc(${testo.length}ch - ${(testo.length * 0.055).toFixed(3)}em)` : `${testo.length}ch` }}>
                        {testo}
                      </span>
                    );
                  })}
                  {n.u ? <small>{n.u}</small> : null}
                </span>
              </dt>
              <dd>{n.k}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* 2b) Fascia fotografica: foto vera d'archivio delle guide flessibili */}
      <Pellicola />

      {/* 3) Prodotti e flange */}
      <Riflettore />
      <section className="hv-sec hv-light" aria-labelledby="hv-products" id="prodotti-principali">
        <header className="hv-head" data-rv>
          <p className="hv-eyebrow">{t("products.eyebrow")}</p>
          <h2 id="hv-products" className="hv-h2">
            {t("products.title")}
          </h2>
          <p className="hv-conteggio">{t("products.range", { families: tutte.length, sizes: WR.length, flanges: nFlange })}</p>
          <p className="hv-lead">{t("products.text")}</p>
        </header>
        <div data-rv>
          <FlangeCards3D cards={prodotti} hintMouse={t("products.hintMouse")} hintTouch={t("products.hintTouch")} open={t("products.openFamily")} track="home_family_click" className="hx-cards--prodotti" />
        </div>

        {flange.length ? (
          <div className="hv-flange" data-rv>
            <header className="hv-head hv-head--sub">
              <h3 className="hv-h3">{t("products.flangeTitle", { count: nFlange })}</h3>
              <p className="hv-lead">{t("products.flangeText")}</p>
            </header>
            <FlangeCards3D cards={flange} hintMouse={t("products.hintMouse")} hintTouch={t("products.hintTouch")} open={t("products.open")} className="hx-cards--flange" />
          </div>
        ) : null}

        <p className="hv-azioni" data-rv>
          <Link href={{ pathname: "/contatti", hash: "preventivo" }} className="hv-btn hv-btn--azione" data-track="cta_quote_click" data-source="home_products">
            {t("cta.quote")}
            <ArrowRight aria-hidden="true" strokeWidth={2} />
          </Link>
          <Link href="/prodotti" className="hv-link">
            {t("products.all")}
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
          <Link href="/flange" className="hv-link">
            {t("products.allFlange")}
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
        </p>
      </section>

      {/* 4) Configuratore */}
      <section className="hv-sec hv-dark hv-config" data-tone="dark" aria-labelledby="hv-config">
        <div className="hv-config-copy" data-rv>
          <p className="hv-eyebrow">{t("config.eyebrow")}</p>
          <h2 id="hv-config" className="hv-h2 hv-h2--xl">
            {t("config.title")}
          </h2>
          <p className="hv-conteggio">{t("config.count", { count: cifre.format(CONFIGURAZIONI) })}</p>
          <p className="hv-lead">{t("config.text")}</p>
          <ol className="hv-passi">
            {passi.map((p, i) => (
              <li key={p}>
                <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                {p}
              </li>
            ))}
          </ol>
          <div className="hv-cta">
            <Link href="/configuratore" className="hv-btn hv-btn--azione" data-track="cta_shop_click" data-source="home_config">
              {t("config.cta")}
              <ArrowRight aria-hidden="true" strokeWidth={2} />
            </Link>
          </div>
          <p className="hv-nota">{t("config.note")}</p>
        </div>
        <div className="hv-config-stage" data-rv style={{ "--i": 1 } as React.CSSProperties}>
          <Image src="/home/config-pezzo.webp" alt={t("config.imgAlt")} width={1400} height={1000} sizes="(min-width: 64rem) 50vw, 92vw" />
        </div>
      </section>

      {/* 5) Su misura */}
      <section className="hv-sec hv-light hv-misura" aria-labelledby="hv-custom">
        <div className="hv-misura-in" data-rv>
          <FileUp className="hv-misura-icona" aria-hidden="true" strokeWidth={1.25} />
          <div>
            <p className="hv-eyebrow">{t("custom.eyebrow")}</p>
            <h2 id="hv-custom" className="hv-h2">
              {t("custom.title")}
            </h2>
            <p className="hv-lead">{t("custom.text")}</p>
            <p className="hv-formati">
              <span className="sr-only">{t("custom.formatsLabel")}: </span>
              {FORMATI.map((f) => (
                <span key={f}>{f}</span>
              ))}
            </p>
            <div className="hv-cta">
              <Link href={{ pathname: "/configuratore", hash: "disegno" }} className="hv-btn hv-btn--azione" data-track="cta_drawing_click" data-source="home_custom">
                {t("custom.cta")}
                <ArrowRight aria-hidden="true" strokeWidth={2} />
              </Link>
              <Link href="/su-misura" className="hv-link">
                {t("custom.more")}
                <ArrowRight aria-hidden="true" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6) Settori */}
      <section className="hv-sec hv-light" aria-labelledby="hv-sectors">
        <header className="hv-head" data-rv>
          <p className="hv-eyebrow">{t("sectors.eyebrow")}</p>
          <h2 id="hv-sectors" className="hv-h2">
            {t("sectors.title")}
          </h2>
          {/* testo tecnico discorsivo: cosa costruiamo, flange, collaudo, preventivo */}
          {testoSettori.map((p) => (
            <p key={p} className="hv-lead">
              {p}
            </p>
          ))}
        </header>
        <ul className="hv-settori">
          {settori.map((s, i) => {
            const Icona = ICONE_SETTORI[i % ICONE_SETTORI.length];
            return (
              <li key={s.title} data-rv style={{ "--i": i } as React.CSSProperties}>
                <Icona aria-hidden="true" strokeWidth={1.4} />
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            );
          })}
        </ul>
        <p className="hv-azioni" data-rv>
          <Link href={{ pathname: "/contatti", hash: "preventivo" }} className="hv-btn hv-btn--azione" data-track="cta_quote_click" data-source="home_sectors">
            {t("cta.quote")}
            <ArrowRight aria-hidden="true" strokeWidth={2} />
          </Link>
          <Link href="/configuratore" className="hv-link" data-track="cta_shop_click" data-source="home_sectors">
            {t("hero.ctaConfig")}
            <ArrowRight aria-hidden="true" strokeWidth={1.75} />
          </Link>
        </p>
      </section>

      {/* 6b) Dentro l'officina: sei foto vere nell'ordine del lavoro */}
      <Officina />

      {/* 7) Perché Tecnolambro */}
      <section className="hv-sec hv-dark hv-perche" data-tone="dark" aria-labelledby="hv-why">
        <div className="hv-perche-copy" data-rv>
          <p className="hv-eyebrow">{t("why.eyebrow")}</p>
          <h2 id="hv-why" className="hv-h2 hv-h2--xl">
            {t("why.title")}
          </h2>
          <p className="hv-lead">{t("why.text")}</p>
          <ul className="hv-punti">
            {punti.map((p) => (
              <li key={p.k}>
                <strong>{p.k}</strong>
                <span>{p.v}</span>
              </li>
            ))}
          </ul>
          <div className="hv-iso">
            {CERTIFICATIONS.map((c) => (
              <Link key={c.id} href={{ pathname: "/azienda", hash: "qualita" }} className="hv-iso-badge">
                <ShieldCheck aria-hidden="true" strokeWidth={1.75} />
                {c.standard}
              </Link>
            ))}
            <Link href="/azienda" className="hv-link">
              {t("why.more")}
              <ArrowRight aria-hidden="true" strokeWidth={1.75} />
            </Link>
          </div>
          <div className="hv-cta">
            <Link href={{ pathname: "/contatti", hash: "preventivo" }} className="hv-btn hv-btn--azione" data-track="cta_quote_click" data-source="home_why">
              {t("cta.quote")}
              <ArrowRight aria-hidden="true" strokeWidth={2} />
            </Link>
          </div>
        </div>
        {/* foto vere: guide flessibili finite (public/foto/wow) e una flangia montata. Fresatura e collaudo sono in «Dentro l'officina» */}
        <div className="hv-foto hw-foto2" data-rv style={{ "--i": 1 } as React.CSSProperties}>
          <figure className="photo-slot">
            <div className="photo-slot-frame">
              <Image src="/foto/wow/dettaglio-flessibili.webp" alt={t("why.photos.flexAlt")} fill sizes="(min-width: 64rem) 22vw, 46vw" className="object-cover" />
            </div>
            <figcaption>{t("why.photos.flex")}</figcaption>
          </figure>
          <PhotoSlot id="montaggio-flange" alt={t("why.photos.flangesAlt")} caption={t("why.photos.flanges")} orientation="portrait" sizes="(min-width: 64rem) 22vw, 46vw" />
        </div>
      </section>

      {/* 8) Preventivo e contatti */}
      <section className="hv-sec hv-dark hv-finale" data-tone="dark" aria-labelledby="hv-cta">
        <div className="hv-finale-in" data-rv>
          <h2 id="hv-cta" className="hv-h2 hv-h2--xl">
            {t("cta.title")}
          </h2>
          <p className="hv-lead">{t("cta.text")}</p>
          <div className="hv-cta">
            <Link href={{ pathname: "/contatti", hash: "preventivo" }} className="hv-btn hv-btn--azione" data-track="cta_quote_click" data-source="home_final">
              {t("cta.quote")}
              <ArrowRight aria-hidden="true" strokeWidth={2} />
            </Link>
            <Link href="/configuratore" className="hv-btn hv-btn--linea" data-track="cta_shop_click" data-source="home_final">
              {t("cta.config")}
            </Link>
          </div>
          <dl className="hv-contatti">
            <div>
              <dt>
                <Phone aria-hidden="true" strokeWidth={1.5} />
                {t("cta.phone")}
              </dt>
              <dd>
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
                {t("cta.email")}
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
    </Rivela>
  );
}
