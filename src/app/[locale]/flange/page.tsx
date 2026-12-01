import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FileDown } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { intlLocale } from "@/i18n/locales";
import { pageMetadata, breadcrumbsFor } from "@/lib/page";
import { Breadcrumbs, PageHeader } from "@/components/ui/Bits";
import { JsonLd } from "@/components/ui/JsonLd";
import { Viewer3D } from "@/3d/Viewer3D";
import { FLANGE, flangiaUsabile } from "@/data/flange";
import { WR } from "@/data/wr";
import { configDefault, prodotto } from "@/lib/configurazione";

export async function generateMetadata({ params }: PageProps<"/[locale]/flange">): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "flanges", "/flange");
}

/**
 * Flange (02/12/2026): tutte le flange per misura WR con norma, stile, dimensioni, spessore e fori.
 * Dati da src/data/flange.ts (fonte apex-pes.com). Nessuna immagine: anteprima 3D con le quote e download.
 */
export default async function FlangePage({ params }: PageProps<"/[locale]/flange">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("flangePage");
  const nf = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 2 });
  const misure = WR.filter((w) => FLANGE.some((f) => flangiaUsabile(f) && f.perWR.includes(w.id)));
  const dritto = prodotto("dritto");
  const esempio = dritto ? { ...configDefault(dritto, "WR-90"), flangiaA: "UBR-100", flangiaB: "UBR-100" } : null;

  return (
    <>
      <JsonLd data={await breadcrumbsFor(locale as Locale, [{ name: t("title"), href: "/flange" }])} />
      <PageHeader
        crumbs={<Breadcrumbs items={[{ label: t("title") }]} />}
        title={<h1 className="text-display-l font-extrabold uppercase wdth-wide">{t("title")}</h1>}
        intro={<p>{t("intro")}</p>}
      />

      <section className="container-site grid gap-10 pb-12 lg:grid-cols-12 lg:gap-8">
        <div className="grid content-start gap-4 lg:col-span-7">
          <h2 className="text-display-s font-bold">{t("regolaTitolo")}</h2>
          <p className="text-muted">{t("regola")}</p>
          <ul className="grid gap-2 text-sm">
            <li>
              <strong>{t("stili.piana")}</strong> · {t("stiliDesc.piana")}
            </li>
            <li>
              <strong>{t("stili.gola")}</strong> · {t("stiliDesc.gola")}
            </li>
            <li>
              <strong>{t("stili.choke")}</strong> · {t("stiliDesc.choke")}
            </li>
          </ul>
        </div>
        <aside className="grid content-start gap-4 lg:col-span-5" aria-label={t("anteprima")}>
          {esempio ? <Viewer3D config={esempio} quote vista="fronte" /> : null}
          <div className="flex flex-wrap gap-3">
            <a href="/download/disegno/flange.pdf" className="btn btn-ghost btn-sm" data-download="disegno">
              <FileDown aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t("scaricaDisegno")}
            </a>
            <a href="/download/scheda/flange.pdf" className="btn btn-ghost btn-sm" data-download="scheda">
              <FileDown aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t("scaricaScheda")}
            </a>
          </div>
        </aside>
      </section>

      <section className="container-site grid gap-3 pb-20" aria-labelledby="flange-misure">
        <h2 id="flange-misure" className="mb-3 text-display-m font-bold">
          {t("perMisura")}
        </h2>
        {misure.map((w) => {
          const list = FLANGE.filter((f) => flangiaUsabile(f) && f.perWR.includes(w.id));
          return (
            <details key={w.id} className="group border border-line bg-surface" open={w.id === "WR-90"} data-flange-wr={w.id}>
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-4 py-3">
                <span className="font-semibold">
                  {w.id} <span className="text-sm font-normal text-muted">· {w.iec} · {w.wg}</span>
                </span>
                <span className="annot text-muted">{t("n", { n: list.length })}</span>
              </summary>
              <div className="overflow-x-auto border-t border-line">
                <table className="w-full min-w-[44rem] text-left text-sm tabular">
                  <thead className="bg-surface-2 text-xs uppercase tracking-[0.08em] text-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2">{t("col.sigla")}</th>
                      <th scope="col" className="px-3 py-2">{t("col.norma")}</th>
                      <th scope="col" className="px-3 py-2">{t("col.stile")}</th>
                      <th scope="col" className="px-3 py-2">{t("col.esterno")}</th>
                      <th scope="col" className="px-3 py-2">{t("col.spessore")}</th>
                      <th scope="col" className="px-3 py-2">{t("col.fori")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((f) => {
                      const est = f.diametroEsterno ? `Ø ${nf.format(f.diametroEsterno)}` : f.latoB && f.latoB !== f.lato ? `${nf.format(f.lato ?? 0)} × ${nf.format(f.latoB)}` : nf.format(f.lato ?? 0);
                      const fori = f.fori.map((x) => `${x.n} × Ø ${nf.format(x.diametro)}`).join(", ") || (f.filetto ?? "—");
                      return (
                        <tr key={f.id} className="border-t border-line" data-flangia={f.id}>
                          <th scope="row" className="px-3 py-2 font-mono font-semibold">
                            {f.nome}
                          </th>
                          <td className="px-3 py-2">{f.standard}</td>
                          <td className="px-3 py-2">{t(`stili.${f.stile}`)}</td>
                          <td className="px-3 py-2">{est} mm</td>
                          <td className="px-3 py-2">{nf.format(f.spessore)} mm</td>
                          <td className="px-3 py-2">{fori}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
        <p className="mt-4 text-sm text-muted">{t("nota")}</p>
      </section>
    </>
  );
}
