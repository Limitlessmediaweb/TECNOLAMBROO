import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Factory, Landmark, PencilRuler, MapPin, Warehouse } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { pageMetadata, breadcrumbsFor } from "@/lib/page";
import { Breadcrumbs, PageHeader } from "@/components/ui/Bits";
import { PhotoSlot } from "@/components/ui/PhotoSlot";
import { JsonLd } from "@/components/ui/JsonLd";
import { Stagger } from "@/components/motion/Stagger";
import { CertificationCards } from "@/components/sections/Certifications";
import { FinalCta } from "@/components/sections/HomeSections";
import { FotoNuove } from "@/components/sections/FotoNuove";
import { COMPANY } from "@/data/site";
import { CERTIFICATIONS } from "@/data/certifications";
import { PEZZI_COSTRUITI } from "@/data/numeri";

export async function generateMetadata({ params }: PageProps<"/[locale]/azienda">): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "about", "/azienda");
}

function mapsUrl(a: { street: string; postalCode: string; city: string; province: string }) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${a.street}, ${a.postalCode} ${a.city} ${a.province}`)}`;
}

/**
 * Azienda: storia di famiglia, officina e lavorazioni, #qualita (ISO 9001 e 14001, collaudo al 100%),
 * #finiture (una riga per lavorazione) e sedi.
 * Dal 22/12/2026 (sera) parla la lingua della home: apertura con la foto vera della sede a tutto schermo,
 * i numeri della home accanto alla storia, mosaico delle lavorazioni, riflesso rame sulle card (wow.css).
 */
export default async function AboutPage({ params }: PageProps<"/[locale]/azienda">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("aboutPage");
  const nav = await getTranslations("nav");
  const common = await getTranslations("common");
  const work = [
    { icon: PencilRuler, title: t("officeTitle"), body: t("officeBody") },
    { icon: Factory, title: t("productionTitle"), body: t("productionBody") },
    { icon: Warehouse, title: t("stockTitle"), body: t("stockBody") },
  ];
  const finishes = t.raw("finishes") as { name: string; text: string }[];
  const stats = await getTranslations("homeV5.stats");
  // gli stessi numeri della home (stessi dati e stessi testi: nessuna cifra nuova)
  const cifre = new Intl.NumberFormat(locale, { useGrouping: true });
  const numeri = [
    { v: String(COMPANY.founded), k: stats("since") },
    { v: "24/48", u: "h", k: stats("quote") },
    { v: String(CERTIFICATIONS.length), u: "ISO", k: stats("iso", { list: CERTIFICATIONS.map((c) => c.standard).join(" · ") }) },
    // cifra lunga (1.000.000+): si stringe sulla larghezza della casella, così resta su una riga (wow.css, .ww-num-lungo)
    { v: `${cifre.format(PEZZI_COSTRUITI)}+`, k: stats("pieces", { year: COMPANY.founded }), lungo: true },
  ] satisfies { v: string; u?: string; k: string; lungo?: boolean }[];
  const sede = COMPANY.operationalAddress;
  // sede operativa (visite, mappa) e sede legale, distinte: dati di src/data/site.ts
  const sites = [
    { label: t("operational"), address: COMPANY.operationalAddress, main: true },
    { label: t("legal"), address: COMPANY.legalAddress, main: false },
  ];

  return (
    <>
      <JsonLd data={await breadcrumbsFor(locale as Locale, [{ name: nav("about"), href: "/azienda" }])} />
      <PageHeader
        crumbs={<Breadcrumbs items={[{ label: nav("about") }]} />}
        occhiello={`${sede.city} (${sede.province})`}
        title={<h1 className="max-w-[16ch] text-display-l font-extrabold uppercase wdth-wide [overflow-wrap:break-word] [hyphens:auto] md:max-w-[20ch] md:[overflow-wrap:normal] md:[hyphens:manual] lg:text-[clamp(3rem,5.4vw,5.5rem)]">{t("title")}</h1>}
        intro={<p>{t("intro")}</p>}
        foto={{ posto: "sfondo", src: "/foto/wow/azienda-sede.webp", srcMobile: "/foto/wow/azienda-sede-m.webp", width: 2400, height: 1350, alt: t("photos.siteAlt"), didascalia: t("photos.site") }}
      />

      {/* Storia di famiglia, con i numeri della home */}
      <section className="section-y" aria-labelledby="family-title">
        <div className="container-site grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="ww-rv grid gap-5 lg:col-span-5">
            <h2 id="family-title" className="text-display-l font-bold">
              {t("familyTitle")}
            </h2>
            <p className="text-lead text-muted">{t("familyBody")}</p>
            <p className="text-muted">{t("familyBody2")}</p>
          </div>
          <dl className="ww-numeri ww-rv lg:col-span-6 lg:col-start-7" aria-label={stats("aria")}>
            {numeri.map((n) => (
              <div key={n.k}>
                <dt className={"lungo" in n && n.lungo ? "ww-num-lungo" : undefined}>
                  {n.v}
                  {n.u ? <small>{n.u}</small> : null}
                </dt>
                <dd>{n.k}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Officina e lavorazioni */}
      <section className="ww-riga section-y" aria-labelledby="workshop-title">
        <div className="container-site">
          <h2 id="workshop-title" className="text-display-l font-bold">
            {t("workshopTitle")}
          </h2>
          <p className="mt-4 max-w-[60ch] text-lead text-muted">{t("workshopBody")}</p>
          <Stagger className="mt-10 grid gap-px border border-line bg-line md:grid-cols-3">
            {work.map(({ icon: Icon, title, body }) => (
              <div key={title} className="ww-rf flex flex-col gap-4 bg-bg p-7">
                <Icon aria-hidden="true" className="size-7 text-accent" strokeWidth={1.5} />
                <h3 className="text-display-s font-bold">{title}</h3>
                <p className="text-muted">{body}</p>
              </div>
            ))}
          </Stagger>
          {/* mosaico: la fresatura grande, flange e pezzi imballati a lato (su PC scorrono a velocità diverse) */}
          <div className="ww-mosaico mt-10">
            <PhotoSlot id="cnc" alt={t("photos.cncAlt")} caption={t("photos.cnc")} sizes="(min-width: 48rem) 62vw, 92vw" />
            <PhotoSlot id="montaggio-flange" alt={t("photos.flangesAlt")} caption={t("photos.flanges")} provisionalCaption={t("photos.flangesProvisional")} sizes="(min-width: 48rem) 32vw, 46vw" />
            <PhotoSlot id="magazzino" alt={t("photos.stockAlt")} caption={t("photos.stock")} sizes="(min-width: 48rem) 32vw, 46vw" />
          </div>
        </div>
      </section>

      {/* Foto nuove degli interni: compaiono quando ci sono file in public/foto-nuove/ */}
      <FotoNuove />

      {/* Qualità */}
      <section id="qualita" className="ww-riga section-y scroll-mt-20" aria-labelledby="quality-title">
        <div className="container-site grid gap-10">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="ww-rv grid content-start gap-5 lg:col-span-6">
              <h2 id="quality-title" className="text-display-l font-bold">
                {t("qualityTitle")}
              </h2>
              <p className="text-lead text-muted">{t("qualityBody")}</p>
              <div className="border-l-2 border-accent pl-5">
                <h3 className="text-display-s font-bold">{t("labTitle")}</h3>
                <p className="mt-2 text-muted">{t("testBody")}</p>
              </div>
            </div>
            <div className="ww-scopri lg:col-span-6">
              <PhotoSlot id="collaudo" alt={t("photos.testAlt")} caption={t("photos.test")} sizes="(min-width: 64rem) 45vw, 92vw" />
            </div>
          </div>
          <CertificationCards />
        </div>
      </section>

      {/* Finiture e trattamenti */}
      <section id="finiture" className="ww-riga section-y scroll-mt-20" aria-labelledby="finish-title">
        <div className="container-site grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="ww-rv grid content-start gap-4 lg:col-span-5">
            <h2 id="finish-title" className="text-display-l font-bold">
              {t("finishTitle")}
            </h2>
            <p className="text-lead text-muted">{t("finishBody")}</p>
          </div>
          <dl className="grid border-t border-line lg:col-span-7">
            {finishes.map((f) => (
              <div key={f.name} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[14rem_1fr] sm:gap-6">
                <dt className="font-display text-lg font-bold">{f.name}</dt>
                <dd className="text-muted">{f.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Sedi */}
      <section id="sedi" className="ww-riga section-y scroll-mt-20" aria-labelledby="sites-title">
        <div className="container-site">
          <h2 id="sites-title" className="text-display-l font-bold">
            {t("sitesTitle")}
          </h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-2">
            {sites.map(({ label, address, main }) => (
              <li key={label} className={main ? "ww-rf flex flex-col gap-3 border border-accent/50 bg-surface p-7" : "ww-rf flex flex-col gap-3 border border-line p-7"}>
                {main ? <MapPin aria-hidden="true" className="size-6 text-accent" strokeWidth={1.5} /> : <Landmark aria-hidden="true" className="size-6 text-muted" strokeWidth={1.5} />}
                <h3 className="text-display-s font-bold">{label}</h3>
                <address className="not-italic text-muted">
                  {address.street}
                  <br />
                  {address.postalCode} {address.city} ({address.province})
                </address>
                {/* La mappa solo per la sede operativa: la sede legale non riceve visite */}
                {main ? (
                  <a href={mapsUrl(address)} target="_blank" rel="noopener" className="mt-2 self-start text-sm underline decoration-accent underline-offset-4 hover:text-accent">
                    {t("mapLink")}
                    <span className="sr-only"> {common("opensNewTab")}</span>
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <FinalCta />
    </>
  );
}
