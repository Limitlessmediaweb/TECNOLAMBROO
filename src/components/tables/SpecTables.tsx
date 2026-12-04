"use client";

import { ENV } from "@/data/site";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import NextLink from "next/link";
import { FileDown, Search, SlidersHorizontal } from "lucide-react";
import { useClientLocale, useT } from "@/lib/client-i18n";
import { SEAMLESS_TABLE, SIZE_BY_WR, TWIST_TABLE, isOnRequest, num, range, type Size } from "@/data/waveguides";
import { cn } from "@/lib/cn";

export type TableTab = "twist" | "seamless";
const TABS: TableTab[] = ["twist", "seamless"];

/** Colonna fissa: WR in evidenza, sotto IEC R e WG. */
function SizeHead({ size }: { size: Size }) {
  return (
    <span className="grid">
      <span className="font-display text-base font-bold wdth-wide">{size.wr}</span>
      <span className="annot text-muted">
        {size.iec} · {size.wg}
      </span>
    </span>
  );
}

/**
 * Tabelle tecniche ufficiali (twistabile e seamless) in tab accessibili: solo banda e dati elettrici.
 * Nessuna quota in mm (decisione del titolare): quote e tolleranze le dà l'ufficio nel preventivo.
 * Return loss e VSWR: un solo valore prudente per misura, valido per le lunghezze standard.
 * Su telefono la tabella scorre di lato dentro il suo contenitore, con la misura fissa a sinistra.
 */
export function SpecTables({
  defaultTab = "twist",
  only,
  configurePath,
  familyNames,
  headingLevel = 2,
}: {
  defaultTab?: TableTab;
  /** una sola tabella, senza le schede (pagina Prodotti: tabella dentro la famiglia) */
  only?: TableTab;
  configurePath: string;
  familyNames: Record<string, string>;
  headingLevel?: 2 | 3;
}) {
  const t = useT("tables");
  const common = useT("common");
  const locale = useClientLocale();
  const uid = useId();
  const [tab, setTab] = useState<TableTab>(only ?? defaultTab);
  const [ghz, setGhz] = useState("");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const H = `h${headingLevel}` as "h2" | "h3";

  const freq = Number(ghz.replace(",", "."));
  const filtering = ghz.trim() !== "" && Number.isFinite(freq) && freq > 0;
  const covers = (min: number, max: number) => filtering && freq >= min && freq <= max;
  const matchCount = filtering
    ? TWIST_TABLE.filter((r) => {
        const s = SIZE_BY_WR.get(r.wr)!;
        return covers(s.min, s.max);
      }).length
    : 0;
  const freqText = filtering ? num(freq, locale, 0, 2) : "";

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = e.key === "ArrowRight" ? (i + 1) % TABS.length : e.key === "ArrowLeft" ? (i - 1 + TABS.length) % TABS.length : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next]);
    tabRefs.current[next]?.focus();
  };

  const configureHref = (wr: string, family?: string) =>
    `${configurePath}?${new URLSearchParams({ tipo: family === "seamless" ? "seamless" : "twistabile", wr: wr.replace("WR-", "") })}#configura`;

  // schede tecniche PDF pregenerate in tutte le lingue (npm run datasheets -> public/schede/<lingua>/)
  const sheetHref = `/schede/${locale}/${tab === "seamless" ? "seamless" : "twistable"}.pdf`;
  const caption = tab === "twist" ? t("captionTwist") : t("captionSeamless");

  const configureCell = (wr: string, family?: string) => (
    <td className="text-right">
      <NextLink href={configureHref(wr, family)} className="btn btn-ghost btn-sm whitespace-nowrap" aria-label={t("configureLabel", { type: family ? familyNames[family] : "", size: wr })}>
        {t("configure")}
      </NextLink>
    </td>
  );
  const rowClass = (match: boolean) => cn(match && "is-match");
  const matchMark = (match: boolean) => (match ? <span className="sr-only"> ({t("covers")})</span> : null);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        {only ? <span /> : (
        <div role="tablist" aria-label={t("tabsLabel")} className="inline-flex flex-wrap rounded-full border border-line-strong p-1">
          {TABS.map((k, i) => (
            <button
              key={k}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={`${uid}-tab-${k}`}
              type="button"
              role="tab"
              aria-selected={tab === k}
              aria-controls={`${uid}-panel-${k}`}
              tabIndex={tab === k ? 0 : -1}
              onClick={() => setTab(k)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn("min-h-10 rounded-full px-4 text-sm font-medium transition-colors", tab === k ? "bg-accent text-on-accent" : "text-muted hover:text-fg")}
            >
              {k === "twist" ? t("tabTwist") : t("tabSeamless")}
            </button>
          ))}
        </div>
        )}
        <div className="field w-full max-w-[18rem]">
          <label htmlFor={`${uid}-ghz`} className="field-label flex items-center gap-2">
            <SlidersHorizontal aria-hidden="true" className="size-4 text-muted" strokeWidth={1.75} />
            {t("filterLabel")}
          </label>
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
            <input id={`${uid}-ghz`} inputMode="decimal" autoComplete="off" className="input pl-9 tabular" placeholder={t("filterPlaceholder")} value={ghz} onChange={(e) => setGhz(e.target.value)} aria-describedby={`${uid}-ghz-status`} />
          </div>
          <p id={`${uid}-ghz-status`} className="annot min-h-5 text-primary-ink" aria-live="polite">
            {filtering ? (matchCount === 0 ? t("filterNone", { freq: freqText }) : matchCount === 1 ? t("filterOne", { freq: freqText }) : t("filterMany", { count: matchCount, freq: freqText })) : ""}
          </p>
        </div>
      </div>

      <div id={`${uid}-panel-${tab}`} role={only ? undefined : "tabpanel"} aria-labelledby={only ? undefined : `${uid}-tab-${tab}`} tabIndex={only ? undefined : 0} className="grid gap-5 outline-none">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <H className="text-display-s font-bold">{caption}</H>
          <a href={sheetHref} download className="btn btn-ghost btn-sm" data-track="datasheet_download" data-source={`tables_${tab}`}>
            <FileDown aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t("download")}
          </a>
        </div>

        <div className="data-table-wrap" role="region" aria-label={`${caption} – ${t("scrollHint")}`} tabIndex={0} data-lenis-prevent>
          {tab === "twist" ? (
            <table className="data-table min-w-[44rem]">
              <caption className="sr-only">{t("captionTwist")}</caption>
              <thead>
                <tr>
                  <th rowSpan={2} scope="col" className="sticky-col">
                    {t("size")}
                  </th>
                  <th rowSpan={2} scope="col" className="num">
                    {t("freq")}
                  </th>
                  <th rowSpan={2} scope="col" className="num">
                    {t("rlMin")}
                  </th>
                  <th rowSpan={2} scope="col" className="num">
                    {t("att")}
                  </th>
                  <th colSpan={2} scope="colgroup" className="group-head">
                    {t("power")}
                  </th>
                  <th rowSpan={2} scope="col">
                    <span className="sr-only">{t("configure")}</span>
                  </th>
                </tr>
                <tr>
                  <th scope="col" className="num">{t("cw")}</th>
                  <th scope="col" className="num">{t("peak")}</th>
                </tr>
              </thead>
              <tbody>
                {TWIST_TABLE.map((r) => {
                  const s = SIZE_BY_WR.get(r.wr)!;
                  const m = covers(s.min, s.max);
                  return (
                    <tr key={r.wr} className={rowClass(m)} data-wr={r.wr}>
                      <th scope="row" className="sticky-col">
                        <SizeHead size={s} />
                        {matchMark(m)}
                      </th>
                      <td className="num">{range(s.min, s.max, locale)}</td>
                      {/* un solo valore prudente: il minimo tra le lunghezze standard misurate */}
                      <td className="num">{num(Math.min(r.rl300, r.rl600, r.rl1000), locale, 1, 1)}</td>
                      <td className="num">{num(r.att, locale, 2, 2)}</td>
                      <td className="num">{r.cw == null ? "—" : num(r.cw, locale)}</td>
                      <td className="num">{r.peak == null ? "—" : num(r.peak, locale)}</td>
                      {configureCell(r.wr, "twistable")}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : null}

          {tab === "seamless" ? (
            <table className="data-table min-w-[46rem]">
              <caption className="sr-only">{t("captionSeamless")}</caption>
              <thead>
                <tr>
                  <th rowSpan={2} scope="col" className="sticky-col">
                    {t("size")}
                  </th>
                  <th rowSpan={2} scope="col" className="num">
                    {t("freq")}
                  </th>
                  <th rowSpan={2} scope="col" className="num">
                    {t("vswrMax")}
                  </th>
                  <th rowSpan={2} scope="col" className="num">
                    {t("att")}
                  </th>
                  <th colSpan={2} scope="colgroup" className="group-head">
                    {t("power")}
                  </th>
                  <th rowSpan={2} scope="col">
                    <span className="sr-only">{t("configure")}</span>
                  </th>
                </tr>
                <tr>
                  <th scope="col" className="num">{t("cw")}</th>
                  <th scope="col" className="num">{t("peak")}</th>
                </tr>
              </thead>
              <tbody>
                {SEAMLESS_TABLE.map((r) => {
                  const s = SIZE_BY_WR.get(r.wr)!;
                  const m = covers(s.min, s.max);
                  return (
                    <tr key={r.wr} className={rowClass(m)} data-wr={r.wr}>
                      <th scope="row" className="sticky-col">
                        <SizeHead size={s} />
                        {matchMark(m)}
                      </th>
                      <td className="num">{range(s.min, s.max, locale)}</td>
                      {isOnRequest(r) ? (
                        <td colSpan={4} className="text-muted">
                          {t("onRequest")}
                        </td>
                      ) : (
                        <>
                          <td className="num">{num(r.vswr600!, locale, 2, 2)}</td>
                          <td className="num">{num(r.att!, locale, 2, 2)}</td>
                          <td className="num">{num(r.cw!, locale)}</td>
                          <td className="num">{num(r.peak!, locale)}</td>
                        </>
                      )}
                      {configureCell(r.wr, "seamless")}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : null}
        </div>

        <div className="grid gap-1 text-sm text-muted">
          <p>{t("stdNote")}</p>
          <p>{common("quoteNota")}</p>
          {/* nota interna, solo in anteprima */}
          {ENV.demo ? (
            <p>
              <span className="todo">{t("verify")}</span>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
