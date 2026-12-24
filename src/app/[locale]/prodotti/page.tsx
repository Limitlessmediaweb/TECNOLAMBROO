import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { pageMetadata, breadcrumbsFor } from "@/lib/page";
import { familyTexts } from "@/lib/families-text";
import { productFamilies } from "@/lib/product-families";
import { familySlug } from "@/data/families";
import { SIZES, range } from "@/data/waveguides";
import { wrSlug } from "@/lib/wr-page";
import { Breadcrumbs, PageHeader } from "@/components/ui/Bits";
import { JsonLd } from "@/components/ui/JsonLd";
import { PageMessages } from "@/components/ui/PageMessages";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { QuoteLink, localizedHref } from "@/components/ui/TrackedLink";
import { SpecTables } from "@/components/tables/SpecTables";
import { PartGlyph } from "@/components/home/PartGlyph";
import { Fascia } from "@/components/wow/Fascia";
import { Settori } from "@/components/wow/Settori";
import { Fragment } from "react";
import { WR } from "@/data/wr";
import { FLANGE, flangiaUsabile } from "@/data/flange";
import Image from "next/image";
import { STUDIO_FLANGES, STUDIO_PART } from "@/data/studio-photos";
import { CATALOGO, configurazioneBase, prodottoDi } from "@/3d/dati";
import { FINITURE_CARD, PEZZO_3D } from "@/3d/pezzo-famiglia";
import { Foto3D } from "@/3d/Foto3D";
import { fotoProdotto, inquadraturaFoto } from "@/lib/foto-prodotti";
import { absoluteUrl, organizationId } from "@/lib/seo";
import { familyRender } from "@/lib/family-media";
import { originDi } from "@/i18n/domini";
import { COMPANY } from "@/data/site";

/** Elenco delle flange di una riga. «*» nel catalogo ufficiale = qualsiasi flangia della misura (regola del titolare, src/data/catalogo.ts). */
function flangeText(list: string[], all: string): string {
  if (!list.length) return "—";
  return list.every((x) => x === "*") ? all : list.filter((x) => x !== "*").join(" · ");
}

export async function generateMetadata({ params }: PageProps<"/[locale]/prodotti">): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "products", "/prodotti");
}

/**
 * Prodotti: tutte le famiglie del catalogo con almeno una misura confermata. Per ognuna descrizione
 * breve, misure disponibili, tabella (codici e flange dal catalogo ufficiale; per le flessibili anche i
 * dati elettrici) e i due bottoni «Configura» e «Chiedi preventivo». In fondo le misure WR (#tabelle):
 * solo sigle e banda. Nessuna quota in mm sul sito: quote e tolleranze si danno nel preventivo.
 */
export default async function ProductsPage({ params }: PageProps<"/[locale]/prodotti">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("productsPage");
  const page = await getTranslations("products.page");
  const types = await getTranslations("configurator.types");
  const tables = await getTranslations("tables");
  const common = await getTranslations("common");
  const home = await getTranslations("homeV5.products");
  const wow = await getTranslations("wow");
  const film = await getTranslations("homeV5.film");
  const families = productFamilies(locale as Locale);
  const configurePath = await localizedHref("/configuratore");
  const { names } = await familyTexts();
  // conteggi della riga sopra il titolo: gli stessi della home (stesso calcolo, stessi testi)
  const nFlange = FLANGE.filter(flangiaUsabile).length;
  // la fascia fotografica sta dopo l'ultima famiglia flessibile, prima di curve, twist e degli altri pezzi rigidi
  const primaRigida = families.findLastIndex((f) => f.type === "twistable" || f.type === "seamless") + 1;

  // dati strutturati: le famiglie elencate nella pagina (schema.org ItemList di Product, senza prezzi)
  const elencoFamiglie = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: page("title"),
    numberOfItems: families.length,
    itemListElement: families.map((f, i) => {
      const immagine = f.family ? familyRender(f.family) : null;
      return {
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Product",
          name: types(`${f.type}.name`),
          description: `${types(`${f.type}.short`)}. ${f.range}`,
          url: absoluteUrl(f.href, locale as Locale),
          ...(immagine ? { image: new URL(immagine, originDi(locale as Locale)).toString() } : {}),
          category: page("title"),
          brand: { "@type": "Brand", name: COMPANY.brand },
          manufacturer: { "@id": organizationId(locale as Locale) },
        },
      };
    }),
  };

  return (
    <PageMessages namespaces={["tables", "configurator"]}>
      <JsonLd data={await breadcrumbsFor(locale as Locale, [{ name: page("title"), href: "/prodotti" }])} />
      <JsonLd data={elencoFamiglie} />
      <PageHeader
        crumbs={<Breadcrumbs items={[{ label: page("title") }]} />}
        title={<h1 className="text-display-l font-extrabold uppercase wdth-wide [overflow-wrap:break-word] [hyphens:auto] md:[overflow-wrap:normal] lg:text-[clamp(3rem,5.4vw,5.5rem)]">{page("title")}</h1>}
        occhiello={home("range", { families: families.length, sizes: WR.length, flanges: nFlange })}
        intro={<p>{t("intro")}</p>}
      />

      {/* indice delle famiglie: resta in alto mentre si scorre (solo CSS, position: sticky) */}
      <nav className="ww-indice" aria-label={t("indexLabel")}>
        <ul className="container-site">
          {families.map((f) => (
            <li key={f.type}>
              <a href={`#${f.anchor}`}>{types(`${f.type}.name`)}</a>
            </li>
          ))}
          <li>
            <a href="#flange" className="ww-indice-2">
              {t("flangesTitle")}
            </a>
          </li>
          <li>
            <a href="#tabelle" className="ww-indice-2">
              {t("wrTitle")}
            </a>
          </li>
        </ul>
      </nav>

      {families.map((f, i) => {
        const name = types(`${f.type}.name`);
        const pair = f.type === "transition";
        // fotografia della famiglia: foto vera se c'è (public/foto-prodotti/<famiglia>/), altrimenti il render
        // da catalogo del pezzo che la rappresenta; al passaggio del mouse o al tocco diventa 3D
        const pezzo = prodottoDi(CATALOGO, PEZZO_3D[f.type] ?? "");
        const foto = pezzo ? fotoProdotto(pezzo.id, pezzo.famiglia) : null;
        return (
          <Fragment key={f.type}>
          {/* tra le flessibili e i pezzi rigidi: fascia con una foto vera d'archivio */}
          {i === primaRigida && i > 0 ? (
            <Fascia id="ww-rigidi" src="/foto/wow/prodotti-rigidi.webp" srcMobile="/foto/wow/prodotti-rigidi-m.webp" alt={wow("productsBand.alt")} titolo={wow("productsBand.title")} testo={wow("productsBand.text")} credito={film("credit")} posizione="50% 40%" />
          ) : null}
          <section id={f.anchor} className={i === 0 || (i === primaRigida && i > 0) ? "scroll-mt-4 py-14 lg:py-20" : "ww-riga scroll-mt-4 py-14 lg:py-20"} aria-labelledby={`${f.anchor}-title`} data-family-block={f.type}>
            <div className="container-site grid gap-10 lg:grid-cols-12 lg:gap-8">
              <div className="ww-rv grid content-start gap-5 lg:col-span-4">
                {pezzo && foto ? (
                  <Foto3D
                    config={{ ...configurazioneBase(CATALOGO, pezzo), ...FINITURE_CARD[pezzo.id] }}
                    foto={foto}
                    posa={inquadraturaFoto(pezzo.id)}
                    alt={home.has(`alt.${f.type}`) ? home(`alt.${f.type}`) : t("photoAlt", { name })}
                    nome={name}
                    hintMouse={home("hintMouse")}
                    hintTouch={home("hintTouch")}
                    sizes="(min-width: 64rem) 24rem, (min-width: 26rem) 24rem, 92vw"
                    className="ww-rf max-w-[24rem] border border-line"
                  />
                ) : STUDIO_PART[f.type] ? (
                  <span className="relative block aspect-[4/3] max-w-[18rem] overflow-hidden border border-line bg-[#e9eaec]">
                    <Image src={STUDIO_PART[f.type]!} alt={t("photoAlt", { name })} fill sizes="18rem" className="object-cover" />
                  </span>
                ) : (
                  <span className="grid aspect-[4/3] max-w-[18rem] place-items-center border border-line bg-[#e9eaec] p-6 text-[#2a3440]">
                    <PartGlyph type={f.type} />
                  </span>
                )}
                <h2 id={`${f.anchor}-title`} className="text-display-m font-bold">
                  {t.has(`headings.${f.type}`) ? t(`headings.${f.type}`) : name}
                </h2>
                <p className="max-w-[44ch] text-muted">{t(`families.${f.type}`)}</p>
                <p className="annot text-primary-ink">
                  {f.range} · {t("sizes", { count: f.sizes.length })}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link href={{ pathname: "/configuratore", query: { tipo: f.anchor } }} className="btn btn-primary" data-track="cta_shop_click" data-source={`products_${f.type}`}>
                    {t("configure")}
                    {/* «Configura» ripetuto 9 volte: il nome della famiglia per lettori di schermo e motori */}
                    <span className="sr-only"> {name}</span>
                    <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  </Link>
                  <QuoteLink source={`products_${f.type}`} href={{ pathname: "/contatti", query: { famiglia: f.family?.key ?? f.anchor }, hash: "preventivo" }} className="btn btn-ghost">
                    {t("quote")}
                  </QuoteLink>
                </div>
                {f.family ? (
                  <Link
                    href={{ pathname: "/prodotti/[famiglia]", params: { famiglia: familySlug(f.family, locale) } }}
                    className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium underline decoration-accent underline-offset-4 hover:text-accent"
                  >
                    {t("familyPage", { name })}
                    <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  </Link>
                ) : null}
              </div>

              <div className="grid min-w-0 content-start gap-10 lg:col-span-8">
                <div className="data-table-wrap" role="region" aria-label={t("tableLabel", { name })} tabIndex={0}>
                  <table className="data-table min-w-[34rem]">
                    <caption className="sr-only">{t("tableLabel", { name })}</caption>
                    <thead>
                      <tr>
                        <th scope="col" className="sticky-col">
                          {t("colSize")}
                        </th>
                        <th scope="col">{t("colCode")}</th>
                        <th scope="col">{t("colFlanges")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {f.rows.map((r, i) => (
                        <tr key={`${r.wr}-${r.wr2 ?? ""}-${r.plane ?? ""}-${i}`}>
                          <th scope="row" className="sticky-col whitespace-nowrap font-display font-bold">
                            {pair && r.wr2 ? `${r.wr} → ${r.wr2}` : r.wr}
                            {r.plane ? <span className="annot ml-2 font-normal text-muted">{t("plane", { plane: r.plane })}</span> : null}
                          </th>
                          <td className="tabular whitespace-nowrap">{r.code ?? "—"}</td>
                          <td className="min-w-[16rem] whitespace-normal text-muted">{flangeText([...new Set([...r.flanges, ...(r.flanges2 ?? [])])], t("allFlanges"))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {f.type === "twistable" || f.type === "seamless" ? (
                  <SpecTables only={f.type === "twistable" ? "twist" : "seamless"} configurePath={configurePath} familyNames={names} headingLevel={3} />
                ) : null}
              </div>
            </div>
          </section>
          </Fragment>
        );
      })}

      <section id="flange" className="ww-riga scroll-mt-4 py-14 lg:py-20" aria-labelledby="flanges-title">
        <div className="container-site grid gap-8">
          <div className="grid gap-3">
            <h2 id="flanges-title" className="text-display-m font-bold">
              {t("flangesTitle")}
            </h2>
            <p className="max-w-[60ch] text-muted">{t("flangesText")}</p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
            {STUDIO_FLANGES.map((fl) => {
              const label = fl.gasket ? t("gasket") : fl.label;
              return (
                <li key={fl.id} className="grid gap-2">
                  <span className="ww-rf relative block aspect-[4/3] overflow-hidden border border-line bg-[#e9eaec]">
                    <Image src={fl.src} alt={t("flangeAlt", { name: label })} fill sizes="(min-width: 64rem) 22vw, (min-width: 40rem) 30vw, 46vw" className="object-cover" />
                  </span>
                  <span className="annot font-medium">{label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* misure WR: sigle e banda, con il link alla pagina della misura. Niente quote in mm. */}
      <section id="tabelle" className="ww-riga scroll-mt-4 py-14 lg:py-20" aria-labelledby="wr-title">
        <div className="container-site grid gap-6">
          <h2 id="wr-title" className="text-display-m font-bold">
            {t("wrTitle")}
          </h2>
          <p className="max-w-[60ch] text-muted">{t("wrText")}</p>
          <div className="data-table-wrap" role="region" aria-label={t("wrTitle")} tabIndex={0}>
            <table className="data-table min-w-[30rem]">
              <caption className="sr-only">{t("wrTitle")}</caption>
              <thead>
                <tr>
                  <th scope="col" className="sticky-col">
                    {t("colSize")}
                  </th>
                  <th scope="col">IEC</th>
                  <th scope="col">WG</th>
                  <th scope="col" className="num">
                    {tables("freq")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {SIZES.map((s) => (
                  <tr key={s.wr}>
                    <th scope="row" className="sticky-col whitespace-nowrap font-display font-bold">
                      <Link href={{ pathname: "/prodotti/guida-flessibile/[wr]", params: { wr: wrSlug(s.wr) } }} className="underline decoration-accent underline-offset-4 hover:text-accent">
                        {s.wr}
                      </Link>
                    </th>
                    <td className="tabular">{s.iec}</td>
                    <td className="tabular">{s.wg}</td>
                    <td className="num">{range(s.min, s.max, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted">{common("quoteNota")}</p>
        </div>
      </section>

      <Settori />

      <section className="ww-riga ww-finale" aria-labelledby="custom-cta">
        <div className="container-site flex flex-col gap-5 py-16 md:flex-row md:items-center md:justify-between">
          <div className="grid gap-2">
            <h2 id="custom-cta" className="text-display-s font-bold">
              {t("customTitle")}
            </h2>
            <p className="max-w-[56ch] text-muted">{t("customText")}</p>
          </div>
          <Link href="/su-misura" className="btn btn-primary self-start md:self-auto">
            {t("customCta")}
            <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </Link>
        </div>
      </section>
    </PageMessages>
  );
}
