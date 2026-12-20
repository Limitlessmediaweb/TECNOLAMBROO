import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import type { Prodotto } from "@/data/types";
import { REGOLE_PARAMETRI, UNITA_PARAMETRI } from "@/data/prodotti";
import { RichiediPezzo } from "@/components/schede/RichiediPezzo";
import { Viewer3D } from "@/3d/Viewer3D";
import { CATALOGO, configurazioneBase, prodottoDi } from "@/3d/dati";
import { localizedHref } from "@/components/ui/TrackedLink";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { finiturePer, flangePer, misurePer, unaSolaFlangia } from "@/lib/configurazione";
import { intlLocale } from "@/i18n/locales";
import { materialiPerFamiglia } from "@/data/materiali";
import { bandaDitta } from "@/data/waveguides";

const GRUPPI = [
  ["interno", "trattamento", "interno"],
  ["esterno", "trattamento", "esterno"],
  ["esterno", "verniciatura", "verniciatura"],
  ["esterno", "rivestimento", "rivestimento"],
] as const;

/**
 * Scheda di un prodotto (pagine famiglia): dati, misure WR, flange compatibili, finiture, 3D generico,
 * «Richiedi preventivo» e «Configura». Decisione del titolare (05/12/2026): NESSUNA quota in mm
 * (né sezione della guida né intervalli): le misure le indica il cliente o le dà l'ufficio nel preventivo.
 */
/** Parametri del configuratore (?tipo=…) per aprirlo già sul prodotto della scheda. */
function linkConfiguratore(id: string): string {
  const tr = /^transizione-(\d+)-(\d+)$/.exec(id);
  if (tr) return `tipo=transizione&wr=${tr[1]}&wr2=${tr[2]}`;
  const TIPO: Record<string, string> = { dritto: "tipo=tratto", "curva-e": "tipo=curva&piano=E", "curva-h": "tipo=curva&piano=H", twist: "tipo=twist", disassato: "tipo=disassato", twistabile: "tipo=twistabile", seamless: "tipo=seamless", terminazione: "tipo=terminazione", pressurizzatore: "tipo=pressurizzatore", spessore: "tipo=spessore" };
  return TIPO[id] ?? "";
}

export async function SchedaProdotto({ prodotto: p, configurePath, headingLevel = 2 }: { prodotto: Prodotto; configurePath: string; headingLevel?: 2 | 3 }) {
  const t = await getTranslations("schede");
  const c = await getTranslations("cfg");
  const tcom = await getTranslations("common");
  const locale = await getLocale();
  const nf = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 3 });
  const H = `h${headingLevel}` as "h2" | "h3";
  const tOr = (key: string, fallback: string) => (c.has(key) ? c(key) : fallback);
  const nome = tOr(`prodotti.${p.id}`, p.nome);
  const misure = misurePer(p);
  const requestPath = await localizedHref("/shop/richiesta");
  // flange compatibili per gruppo di norma, con le misure in cui ci sono
  const flangeGruppi = new Map<string, Set<string>>();
  // prima flangia di ogni gruppo (misura più comune del prodotto): link alla sua scheda
  const primaDelGruppo = new Map<string, { id: string; wr: string }>();
  for (const w of misure)
    for (const f of flangePer(p, w.id)) {
      flangeGruppi.set(f.famigliaNorma, (flangeGruppi.get(f.famigliaNorma) ?? new Set()).add(f.standard));
      if (!primaDelGruppo.has(f.famigliaNorma)) primaDelGruppo.set(f.famigliaNorma, { id: f.id, wr: w.id });
    }
  const parametri = Object.entries(p.parametri).filter(([k]) => k !== "bocche");
  const p3d = prodottoDi(CATALOGO, p.id);
  const materiali = materialiPerFamiglia(p.famiglia);

  return (
    <article className="grid gap-10 border-t border-line py-14 lg:grid-cols-12 lg:gap-8 lg:py-20" aria-labelledby={`p-${p.id}`} data-scheda={p.id}>
      <div className="grid content-start gap-8 lg:col-span-7">
        <header className="grid gap-3">
          <H id={`p-${p.id}`} className="text-display-m font-bold">
            {nome}
          </H>
          <p className="annot text-muted">{t("codiceBase", { id: p.id })}</p>
        </header>

        {/* dati */}
        <section aria-label={t("dati")}>
          <h3 className="annot mb-3 uppercase tracking-[0.14em] text-muted">{t("dati")}</h3>
          <dl className="grid gap-px overflow-hidden border border-line bg-line text-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-3 bg-surface px-4 py-3">
              <dt className="text-muted">{t("bocche")}</dt>
              <dd>{unaSolaFlangia(p) ? t("unaFlangia") : t("dueFlange")}</dd>
            </div>
            {/* materiale del corpo (07/12/2026): si sceglie prima dei trattamenti */}
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-3 bg-surface px-4 py-3" data-materiale>
              <dt className="text-muted">{c("materiali.titolo")}</dt>
              <dd>{materiali.map((m) => c(`materiali.${m}`)).join(" · ")}</dd>
            </div>
            {parametri.map(([k, v]) => {
              const r = REGOLE_PARAMETRI[p.id]?.[k];
              const unita = r?.unita ?? UNITA_PARAMETRI[k] ?? "";
              // misure in mm: mai un numero. Le sceglie il cliente (configurabili) o sono lo standard nostro.
              const valore =
                k === "verso"
                  ? `${c("verso.destrorso")} / ${c("verso.sinistrorso")}`
                  : unita === "mm"
                    ? t(r ? "aScelta" : "standard")
                    : r?.tipo === "scelta"
                      ? `${r.valori.map((x) => (typeof x === "number" ? nf.format(x) : x)).join(" · ")} ${unita}`
                      : `${typeof v === "number" ? nf.format(v) : v} ${unita}`;
              return (
                <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-3 bg-surface px-4 py-3">
                  <dt className="text-muted">{k === "verso" ? c("verso.titolo") : tOr(`param.${k}`, k)}</dt>
                  <dd className="tabular">{valore.trim()}</dd>
                </div>
              );
            })}
          </dl>
        </section>

        {/* misure */}
        <section aria-label={t("misure")}>
          <h3 className="annot mb-3 uppercase tracking-[0.14em] text-muted">{t("misure")}</h3>
          <div className="overflow-x-auto border border-line">
            <table className="w-full min-w-[22rem] text-left text-sm tabular">
              <thead className="bg-surface-2 text-xs uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2">WR</th>
                  <th scope="col" className="px-3 py-2">IEC</th>
                  <th scope="col" className="px-3 py-2">{t("banda")}</th>
                </tr>
              </thead>
              <tbody>
                {misure.map((w) => (
                  <tr key={w.id} className="border-t border-line">
                    <th scope="row" className="px-3 py-2 font-semibold">
                      {w.id}
                    </th>
                    <td className="px-3 py-2">{w.iec}</td>
                    <td className="px-3 py-2">
                      {nf.format(bandaDitta(w.id, w).min)}–{nf.format(bandaDitta(w.id, w).max)} GHz
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {typeof p.parametri.wr2 === "string" ? <p className="mt-2 text-sm text-muted">{t("latoB", { wr: p.parametri.wr2 })}</p> : null}
        </section>

        {/* flange compatibili */}
        <section aria-label={t("flange")}>
          <h3 className="annot mb-3 uppercase tracking-[0.14em] text-muted">{t("flange")}</h3>
          <ul className="flex flex-wrap gap-2">
            {[...flangeGruppi].map(([g, std]) => {
              const prima = primaDelGruppo.get(g);
              const testo = (
                <>
                  <span className="font-mono font-semibold">{g}</span> <span className="text-xs text-muted">{[...std].join(", ")}</span>
                </>
              );
              return (
                <li key={g} className="rounded-full border border-line-strong text-sm transition-colors hover:border-accent">
                  {/* link alla scheda della flangia (prima misura del prodotto in cui c'è): collegamento interno scheda → flange */}
                  {prima ? (
                    <Link href={{ pathname: "/flange/[id]", params: { id: prima.id } }} className="inline-flex min-h-8 items-center gap-1 px-3 py-1" title={`${prima.id} · ${prima.wr}`}>
                      {testo}
                    </Link>
                  ) : (
                    <span className="inline-flex px-3 py-1">{testo}</span>
                  )}
                </li>
              );
            })}
          </ul>
          <Link href="/flange" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline decoration-accent underline-offset-4">
            {t("tutte")}
            <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </Link>
        </section>

        {/* finiture */}
        <section aria-label={t("finiture")}>
          <h3 className="annot mb-3 uppercase tracking-[0.14em] text-muted">{t("finiture")}</h3>
          <dl className="grid gap-px overflow-hidden border border-line bg-line text-sm">
            {GRUPPI.map(([zona, tipo, chiave]) => {
              const opts = finiturePer(zona, tipo, p).filter((o) => !/nessun/.test(o.id) && (!o.materiali || o.materiali.some((m) => materiali.includes(m))));
              if (!opts.length) return null;
              // con due materiali: i trattamenti che valgono per uno solo lo dicono («solo Alluminio»)
              const nome = (o: (typeof opts)[number]) => {
                const base = tOr(`finiture.${o.id}`, o.nome);
                const solo = o.materiali && materiali.length > 1 && o.materiali.length === 1 ? ` (${c("materiali.solo", { m: c(`materiali.${o.materiali[0]}`) })})` : "";
                if (o.tipo === "verniciatura") return `${base}, ${c("finiture.coloreRichiesta")}`;
                // guaina della twistabile: sempre montata (src/data/materiali.ts → guainaFissa)
                if (o.tipo === "rivestimento" && p.famiglia === "twistable") return `${base}, ${c("finiture.inclusa")}`;
                return `${base}${solo}`;
              };
              return (
                <div key={chiave} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-3 bg-surface px-4 py-3">
                  <dt className="text-muted">{c(`finiture.titolo.${chiave}`)}</dt>
                  <dd>{opts.map(nome).join(" · ")}</dd>
                </div>
              );
            })}
          </dl>
          {finiturePer("esterno", "verniciatura", p).some((o) => o.id === "verniciatura") ? <p className="mt-2 text-sm text-muted">{c("finiture.regolaFlange")}</p> : null}
          {p.id === "curva-h" || p.id === "disassato" ? <p className="mt-2 text-sm text-primary-ink" data-nota-piano-h>{c("notaDisassatoH")}</p> : null}
        </section>
      </div>

      <aside className="grid content-start gap-4 lg:sticky lg:top-24 lg:col-span-5" aria-label={t("anteprima")}>
        {p3d ? <Viewer3D config={configurazioneBase(CATALOGO, p3d)} nome={nome} /> : null}
        <p className="text-sm text-muted">
          {t("modelloNota")} {tcom("quoteNota")}
        </p>
        <div className="flex flex-wrap gap-3">
          <RichiediPezzo code={p.id} detail={`${nome} · ${misure.map((w) => w.id).join(", ")}`} requestPath={requestPath} label={t("richiedi")} source={`scheda_${p.id}`} />
          <a href={`${configurePath}?${linkConfiguratore(p.id)}`} className="btn btn-ghost">
            {t("configura")}
            <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </a>
        </div>
      </aside>
    </article>
  );
}
