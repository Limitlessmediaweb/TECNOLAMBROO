import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, FileDown } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { LOCALES, intlLocale } from "@/i18n/locales";
import { pageMetadata, breadcrumbsFor } from "@/lib/page";
import { Breadcrumbs, PageHeader } from "@/components/ui/Bits";
import { JsonLd } from "@/components/ui/JsonLd";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { localizedHref } from "@/components/ui/TrackedLink";
import { Viewer3D } from "@/3d/Viewer3D";
import { CATALOGO, configurazioneFlangia } from "@/3d/dati";
import { DISEGNI, disegnoDi } from "@/3d/disegni-interni";
import { urlDisegno, urlScheda } from "@/3d/percorsi";
import { flangiaVerificata } from "@/3d/verificati";
import { DisegnoSuRichiesta, RichiediPezzo } from "@/components/schede/RichiediPezzo";
import { FLANGE, flangiaUsabile } from "@/data/flange";
import { PRODOTTI_ATTIVI } from "@/lib/configurazione";

const perId = (id: string) => FLANGE.find((f) => f.id === id && flangiaUsabile(f));

/** Pagine pronte alla build: le 37 flange rifatte dai nostri disegni. Le altre si generano alla prima visita. */
export function generateStaticParams() {
  return LOCALES.flatMap((locale) => DISEGNI.filter((d) => perId(d.id)).map((d) => ({ locale, id: d.id })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/flange/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  const f = perId(decodeURIComponent(id));
  const base = await pageMetadata(locale, "flanges", "/flange");
  if (!f) return base;
  const t = await getTranslations({ locale, namespace: "schede" });
  const titolo = `${t("flangia", { sigla: disegnoDi(f.id)?.sigla ?? f.nome })} · ${f.perWR.join(", ")}`;
  return { ...base, title: titolo, openGraph: { ...base.openGraph, title: titolo } };
}

/**
 * Scheda di una flangia. Con 3D verificato (src/3d/verificati.ts): visore con le quote vere dei nostri
 * disegni, disegno e scheda PDF, «Richiedi preventivo». Senza: dati del catalogo e «Disegno disponibile
 * su richiesta» con lo stesso bottone.
 */
export default async function FlangiaPage({ params }: PageProps<"/[locale]/flange/[id]">) {
  const { locale, id: grezzo } = await params;
  setRequestLocale(locale);
  const id = decodeURIComponent(grezzo);
  const f = perId(id);
  if (!f) notFound();
  const t = await getTranslations("schede");
  const tf = await getTranslations("flangePage");
  const nf = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 });
  const mm = (v: number) => `${nf.format(v)} mm`;
  const d = disegnoDi(f.id);
  const verificata = flangiaVerificata(f.id);
  const sigla = d?.sigla ?? f.nome;
  const titolo = t("flangia", { sigla });
  const requestPath = await localizedHref("/shop/richiesta");

  // dati: dal disegno nostro se verificata, altrimenti dal catalogo
  const righe: [string, string][] = [
    [t("codice"), f.id],
    [t("norma"), f.standard],
    [t("perGuida"), f.perWR.join(", ")],
    [t("tipo"), t(f.stile === "piana" ? "tipoPiana" : f.stile === "gola" ? "tipoGola" : "tipoChoke")],
  ];
  if (verificata && d) {
    righe.push([t("ingombro"), d.forma === "tonda" ? `Ø ${mm(d.lungoA)}` : `${nf.format(d.lungoA)} × ${mm(d.lungoB)}${d.raggioAngoli ? ` · R ${nf.format(d.raggioAngoli)}` : ""}`]);
    righe.push([t("spessore"), mm(d.spessore)]);
    righe.push([t("fori"), d.fori.map((g) => `${g.n} × Ø ${nf.format(g.d)}${g.cerchio ? ` · Ø ${nf.format(g.cerchio)}` : g.ia ? ` · ${nf.format(g.ia)} × ${nf.format(g.ib ?? g.ia)}` : ""}`).join(" + ")]);
    if (d.gola) righe.push([t("gola"), d.gola.tipo === "anello" ? `Ø ${nf.format(d.gola.dInt)} / Ø ${nf.format(d.gola.dEst)} · ${mm(d.gola.prof)}` : `${nf.format(d.gola.intA)} × ${nf.format(d.gola.intB)} / ${nf.format(d.gola.estA)} × ${nf.format(d.gola.estB)} · ${mm(d.gola.prof)}`]);
    if (d.choke) righe.push([t("choke"), `Ø ${nf.format(d.choke.dInt)} / Ø ${nf.format(d.choke.dEst)}`]);
  } else {
    const est = f.diametroEsterno ? `Ø ${mm(f.diametroEsterno)}` : f.latoB && f.latoB !== f.lato ? `${nf.format(f.lato ?? 0)} × ${mm(f.latoB)}` : mm(f.lato ?? 0);
    righe.push([t("ingombro"), est]);
    righe.push([t("spessore"), mm(f.spessore)]);
  }
  const prodotti = PRODOTTI_ATTIVI.filter((p) => p.flangeCompatibili.includes(f.id));
  const tc = await getTranslations("cfg");
  const nomeProdotto = (pid: string, fb: string) => (tc.has(`prodotti.${pid}`) ? tc(`prodotti.${pid}`) : fb);
  const dettaglio = `${titolo} · ${f.perWR.join(", ")} · ${f.standard}`;

  return (
    <>
      <JsonLd data={await breadcrumbsFor(locale as Locale, [{ name: tf("title"), href: "/flange" }, { name: sigla, href: "/flange" }])} />
      <PageHeader
        crumbs={<Breadcrumbs items={[{ label: tf("title"), href: "/flange" }, { label: sigla }]} />}
        title={<h1 className="text-display-l font-extrabold uppercase wdth-wide">{titolo}</h1>}
        intro={<p>{f.perWR.join(", ")} · {f.standard}</p>}
      />
      <section className="container-site grid gap-10 pb-20 lg:grid-cols-12 lg:gap-8" data-scheda-flangia={f.id} data-verificata={verificata ? "1" : "0"}>
        <div className="grid content-start gap-6 lg:col-span-6">
          <dl className="grid gap-px overflow-hidden border border-line bg-line text-sm">
            {righe.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-3 bg-surface px-4 py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="tabular">{v}</dd>
              </div>
            ))}
          </dl>
          {prodotti.length ? (
            <div>
              <h2 className="annot mb-3 uppercase tracking-[0.14em] text-muted">{t("montataSu")}</h2>
              <ul className="flex flex-wrap gap-2">
                {prodotti.map((p) => (
                  <li key={p.id} className="rounded-full border border-line-strong px-3 py-1 text-sm">
                    {nomeProdotto(p.id, p.nome)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-sm text-muted">{verificata ? t("quoteNota") : tf("regola")}</p>
          <Link href="/flange" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline decoration-accent underline-offset-4">
            <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t("tutte")}
          </Link>
        </div>

        <aside className="grid content-start gap-4 lg:sticky lg:top-24 lg:col-span-6" aria-label={t("anteprima")}>
          {verificata ? (
            <>
              <Viewer3D config={configurazioneFlangia(CATALOGO, f)} quote vista="fronte" />
              <div className="flex flex-wrap gap-3">
                <a href={urlDisegno(f.id)} className="btn btn-ghost btn-sm" data-download="disegno" data-track="drawing_download" data-source={`flangia_${f.id}`}>
                  <FileDown aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  {t("scaricaDisegno")}
                </a>
                <a href={urlScheda(f.id)} className="btn btn-ghost btn-sm" data-download="scheda" data-track="datasheet_download" data-source={`flangia_${f.id}`}>
                  <FileDown aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  {t("scaricaScheda")}
                </a>
              </div>
              <RichiediPezzo code={f.id} detail={dettaglio} requestPath={requestPath} label={t("richiedi")} source="flangia" className="btn-lg self-start" />
            </>
          ) : (
            <DisegnoSuRichiesta titolo={t("suRichiestaTitolo")} testo={t("suRichiestaTesto")}>
              <RichiediPezzo code={f.id} detail={dettaglio} requestPath={requestPath} label={t("richiedi")} source="flangia" />
            </DisegnoSuRichiesta>
          )}
        </aside>
      </section>
    </>
  );
}
