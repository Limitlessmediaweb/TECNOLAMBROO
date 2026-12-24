import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, Check, FilePlus2 } from "lucide-react";
import { routing, type Locale } from "@/i18n/routing";
import { VISIBLE_FAMILIES, familyBySlug, familySlug } from "@/data/families";
import { absoluteUrl, buildMetadata, organizationId } from "@/lib/seo";
import { originDi } from "@/i18n/domini";
import { COMPANY } from "@/data/site";
import { breadcrumbsFor } from "@/lib/page";
import { familyTexts } from "@/lib/families-text";
import { Breadcrumbs, PageHeader, WithTodo, visibleTexts, type FotoTesta } from "@/components/ui/Bits";
import { JsonLd } from "@/components/ui/JsonLd";
import { PageMessages } from "@/components/ui/PageMessages";
import { QuoteLink, ShopLink, localizedHref } from "@/components/ui/TrackedLink";
import { SplitReveal } from "@/components/motion/SplitReveal";
import { Stagger } from "@/components/motion/Stagger";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { ProductGrid } from "@/components/sections/ProductsSection";
import { SpecTables } from "@/components/tables/SpecTables";
import { AddCustomButton } from "@/components/request/AddCustomButton";
import { SchedaProdotto } from "@/components/schede/SchedaProdotto";
import { PRODOTTI_ATTIVI } from "@/lib/configurazione";
import { familyRender } from "@/lib/family-media";

type Props = PageProps<"/[locale]/prodotti/[famiglia]">;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => VISIBLE_FAMILIES.map((f) => ({ locale, famiglia: familySlug(f, locale) })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, famiglia } = await params;
  const family = familyBySlug(famiglia, locale as Locale);
  if (!family) return {};
  const t = await getTranslations({ locale, namespace: "products.items" });
  const m = await getTranslations({ locale, namespace: "meta.family" });
  const name = t(`${family.key}.name`);
  const description = t(`${family.key}.description`);
  return buildMetadata({
    locale: locale as Locale,
    href: Object.fromEntries(routing.locales.map((l) => [l, { pathname: "/prodotti/[famiglia]" as const, params: { famiglia: familySlug(family, l) } }])) as Record<Locale, { pathname: "/prodotti/[famiglia]"; params: { famiglia: string } }>,
    // titolo SEO della famiglia con le parole che cercano i buyer (meta.family.byKey); ripiego sul nome
    title: m("title", { name: m.has(`byKey.${family.key}`) ? m(`byKey.${family.key}`) : name }),
    // descrizione SEO scritta per la famiglia (140–155 caratteri, meta.family.descByKey); ripiego sul testo della pagina
    description: m.has(`descByKey.${family.key}`) ? m(`descByKey.${family.key}`) : fitDescription(description),
  });
}

/** ≤ 155 caratteri: frasi intere se bastano a una buona lunghezza, altrimenti taglio a fine parola. */
function fitDescription(text: string): string {
  if (text.length <= 155) return text;
  const sentence = text.slice(0, text.lastIndexOf(".", 154) + 1);
  if (sentence.length >= 100) return sentence;
  const cut = text.slice(0, 152);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

export default async function FamilyPage({ params }: Props) {
  const { locale, famiglia } = await params;
  setRequestLocale(locale);
  const family = familyBySlug(famiglia, locale as Locale);
  if (!family) notFound();

  const t = await getTranslations("products");
  const page = await getTranslations("products.page");
  const nav = await getTranslations("nav");
  const name = t(`items.${family.key}.name`);
  const applications = visibleTexts(t.raw(`items.${family.key}.applications`) as string[]);
  // scheda tecnica: caratteristiche e materiali (i segnaposto [DA COMPLETARE …] si vedono solo in anteprima)
  const specs = visibleTexts(t.raw(`items.${family.key}.specs`) as string[]);
  // testo discorsivo (a cosa serve, quando si sceglie, materiali, collaudo, preventivo): solo sulle famiglie che lo hanno
  const intro = t.has(`items.${family.key}.intro`) ? (t.raw(`items.${family.key}.intro`) as string[]) : [];
  const href = { pathname: "/prodotti/[famiglia]" as const, params: { famiglia: familySlug(family, locale) } };
  const { names } = await familyTexts();
  const shopPath = await localizedHref("/configuratore");
  const prodotti = PRODOTTI_ATTIVI.filter((p) => p.famiglia === family.key);
  const shopQuery = prodotti.length ? { famiglia: family.key } : undefined;
  // foto vera, foto di studio o miniatura 3D della famiglia (la stessa delle card), per il Product
  const immagine = familyRender(family);
  const COMPOSE: Record<string, string> = { bends: "composeBends", twists: "composeTwists", offsets: "composeOffsets" };
  const composeLabel = COMPOSE[family.key] ? page(COMPOSE[family.key]) : nav("shop");
  // foto VERA d'archivio nell'intestazione, solo per le famiglie che ne hanno una (public/foto/wow, scripts/foto-wow-22-12.py)
  const wow = await getTranslations("wow");
  const film = await getTranslations("homeV5.film");
  const FOTO_TESTA: Record<string, FotoTesta> = {
    twistable: { src: "/foto/wow/famiglia-twistabile.webp", width: 1600, height: 1200, alt: wow("twistableAlt"), didascalia: film("credit") },
    seamless: { src: "/foto/wow/famiglia-seamless.webp", width: 1600, height: 1200, alt: film("alt"), didascalia: film("credit") },
  };

  return (
    <PageMessages namespaces={["tables", "configurator"]}>
      <JsonLd
        data={await breadcrumbsFor(locale as Locale, [
          { name: page("title"), href: "/prodotti" },
          { name, href },
        ])}
      />
      {/* dati strutturati della famiglia: Product senza prezzi (si fa preventivo), produttore = l'organizzazione */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name,
          description: t(`items.${family.key}.description`),
          url: absoluteUrl(href, locale as Locale),
          category: page("title"),
          brand: { "@type": "Brand", name: COMPANY.brand },
          manufacturer: { "@id": organizationId(locale as Locale) },
          ...(immagine ? { image: new URL(immagine, originDi(locale as Locale)).toString() } : {}),
          ...(family.sizes.length ? { additionalProperty: [{ "@type": "PropertyValue", name: "WR", value: family.sizes.join(", ") }] } : {}),
        }}
      />
      <PageHeader
        crumbs={<Breadcrumbs items={[{ label: page("title"), href: "/prodotti" }, { label: name }]} />}
        title={
          <SplitReveal as="h1" immediate className="text-display-l font-extrabold uppercase wdth-wide [overflow-wrap:break-word] [hyphens:auto] md:[overflow-wrap:normal] lg:text-[clamp(3rem,5.4vw,5.5rem)]">
            {name}
          </SplitReveal>
        }
        intro={<p>{t(`items.${family.key}.description`)}</p>}
        foto={FOTO_TESTA[family.key]}
      >
        <div className="flex flex-wrap gap-3">
          {prodotti.length ? (
            <MagneticButton>
              <ShopLink source={`family_${family.key}`} query={shopQuery} hash="configura" className="btn btn-primary">
                {composeLabel}
              </ShopLink>
            </MagneticButton>
          ) : null}
          <QuoteLink source={`family_${family.key}`} href={{ pathname: "/contatti", query: { famiglia: family.key }, hash: "preventivo" }} className={prodotti.length ? "btn btn-ghost" : "btn btn-primary"}>
            {nav("quote")}
            <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </QuoteLink>
        </div>
      </PageHeader>

      {intro.length ? (
        <section className="container-site pb-12" aria-labelledby="about-title" data-family-intro>
          <div className="ww-riga ww-rv grid gap-4 pt-8 lg:grid-cols-12 lg:gap-8">
            <h2 id="about-title" className="text-display-s font-bold lg:col-span-4">
              {page("aboutTitle")}
            </h2>
            <div className="grid max-w-[68ch] gap-4 text-lead text-muted lg:col-span-8">
              {intro.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* schede dei prodotti della famiglia: dati, misure, flange, finiture, 3D con quote, download */}
      <div className="container-site">
        {prodotti.map((p) => (
          <SchedaProdotto key={p.id} prodotto={p} configurePath={shopPath} headingLevel={2} />
        ))}
      </div>

      {specs.length ? (
        <section className="ww-riga section-y" aria-labelledby="specs-title" data-family-specs>
          <div className="container-site grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-8">
            <h2 id="specs-title" className="ww-rv text-display-m font-bold lg:col-span-4">
              {page("specsTitle")}
            </h2>
            <div className="grid gap-10 sm:grid-cols-2 lg:col-span-8">
              {[[page("featuresTitle"), specs]].map(([label, list]) =>
                (list as string[]).length ? (
                  <div key={label as string}>
                    <h3 className="annot uppercase tracking-[0.14em] text-muted">{label as string}</h3>
                    <ul className="mt-4 grid gap-3 border-t border-line pt-4">
                      {(list as string[]).map((s) => (
                        <li key={s} className="flex gap-3">
                          <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-accent" strokeWidth={2} />
                          <span>
                            <WithTodo text={s} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null,
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* tabelle elettriche (twistabile e seamless): solo banda e dati elettrici, nessuna quota in mm */}
      <section id="tabelle" className="ww-riga section-y scroll-mt-24" aria-labelledby="sizes-title">
        <div className="container-site">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 id="sizes-title" className="text-display-m font-bold">
              {family.table ? page("tableTitle") : page("onRequestTitle")}
            </h2>
          </div>
          {family.table ? (
            <SpecTables defaultTab={family.table} configurePath={shopPath} familyNames={names} headingLevel={3} />
          ) : (
            <div className="grid gap-6 border border-accent/50 bg-[color-mix(in_srgb,var(--c-accent)_8%,var(--c-bg))] p-7 md:grid-cols-[1fr_auto] md:items-center">
              <p className="max-w-[60ch] text-lead">{page("onRequestBody")}</p>
              <AddCustomButton
                href={await localizedHref("/shop/richiesta")}
                label={family.partType ? nav("quote") : page("requestFamily", { name })}
                detail={name}
                icon={<FilePlus2 aria-hidden="true" className="size-4" strokeWidth={1.75} />}
              />
            </div>
          )}
        </div>
      </section>

      {applications.length ? (
        <section className="ww-riga section-y" aria-labelledby="apps-title">
          <div className="container-site grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-8">
            <h2 id="apps-title" className="ww-rv text-display-m font-bold lg:col-span-4">
              {page("applicationsTitle")}
            </h2>
            <Stagger as="ul" className={`grid gap-px border border-line bg-line lg:col-span-8 ${applications.length % 3 === 0 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {applications.map((a) => (
                <li key={a} className="ww-rf flex flex-col gap-4 bg-bg p-6">
                  <Check aria-hidden="true" className="size-5 text-accent" strokeWidth={2} />
                  <span className="font-medium">
                    <WithTodo text={a} />
                  </span>
                </li>
              ))}
            </Stagger>
          </div>
        </section>
      ) : null}

      <section className="ww-riga ww-finale" aria-label={page("quoteTitle")}>
        <div className="container-site grid gap-4 py-16 md:grid-cols-2">
          <div className="ww-rf flex flex-col gap-4 border border-accent/50 bg-[color-mix(in_srgb,var(--c-accent)_9%,var(--c-bg))] p-7">
            <h2 className="text-display-s font-bold">{page("quoteTitle")}</h2>
            <p className="text-muted">{page("quoteBody")}</p>
            <QuoteLink
              source={`family_bottom_${family.key}`}
              href={{ pathname: "/contatti", query: { famiglia: family.key }, hash: "preventivo" }}
              className="btn btn-primary mt-auto self-start"
            >
              {nav("quote")}
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </QuoteLink>
          </div>
          <div className="ww-rf flex flex-col gap-4 border border-line bg-surface p-7">
            <h2 className="text-display-s font-bold">{page("shopTitle")}</h2>
            <p className="text-muted">{page("shopBody")}</p>
            <ShopLink source={`family_bottom_${family.key}`} query={shopQuery} hash="configura" className="btn btn-ghost mt-auto self-start">
              {nav("shop")}
            </ShopLink>
          </div>
        </div>
      </section>

      <section className="ww-riga section-y" aria-labelledby="others-title">
        <div className="container-site">
          <h2 id="others-title" className="ww-rv mb-10 text-display-m font-bold">
            {page("others")}
          </h2>
          <ProductGrid exclude={family.key} images={false} />
        </div>
      </section>
    </PageMessages>
  );
}
