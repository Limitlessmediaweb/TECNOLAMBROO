"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Link2, Minus, Plus } from "lucide-react";
import { useClientLocale, useT } from "@/lib/client-i18n";
import { cn } from "@/lib/cn";
import { addItem } from "@/lib/request";
import { track } from "@/lib/analytics";
import type { Configurazione, OpzioneFinitura, Prodotto } from "@/data/types";
import { REGOLE_PARAMETRI, UNITA_PARAMETRI, type RegolaParametro } from "@/data/prodotti";
import type { FlangiaDati } from "@/data/flange";
import { Viewer3D } from "@/3d/Viewer3D";
import { CATALOGO, configurazioneFlangia } from "@/3d/dati";
import { flangiaVerificata } from "@/3d/verificati";
import { DisegnoSuRichiesta } from "@/components/schede/RichiediPezzo";
import {
  FAMIGLIE_CON_PRODOTTI,
  PRODOTTI_ATTIVI,
  cambiaMisura,
  cfgDaParams,
  cfgInParams,
  codicePezzo,
  conFlange,
  configDefault,
  finitura,
  finiturePer,
  flangePer,
  flangia,
  haVerso,
  isMil,
  misurePer,
  parametroValido,
  passoValido,
  prodotto,
  regolePer,
  unaSolaFlangia,
  wrLatoB,
} from "@/lib/configurazione";

const PASSI = ["prodotto", "misura", "flange", "finiture", "riepilogo"] as const;
type Gruppo = { zona: OpzioneFinitura["zona"]; tipo: OpzioneFinitura["tipo"]; chiave: string };
/** Le quattro domande dello step Finiture, nell'ordine. */
const GRUPPI: readonly Gruppo[] = [
  { zona: "interno", tipo: "trattamento", chiave: "interno" },
  { zona: "esterno", tipo: "trattamento", chiave: "esterno" },
  { zona: "esterno", tipo: "verniciatura", chiave: "verniciatura" },
  { zona: "esterno", tipo: "rivestimento", chiave: "rivestimento" },
];

/** Prima configurazione: dal link (?p=…), dalla famiglia (?famiglia=…) o il primo prodotto. */
function iniziale(): { cfg: Configurazione; daLink: boolean } {
  const primo = PRODOTTI_ATTIVI[0];
  if (typeof window === "undefined") return { cfg: configDefault(primo), daLink: false };
  const q = new URLSearchParams(window.location.search);
  const daLink = cfgDaParams(q);
  if (daLink) return { cfg: daLink, daLink: true };
  const fam = q.get("famiglia");
  const p = fam ? PRODOTTI_ATTIVI.find((x) => x.famiglia === fam) : undefined;
  return { cfg: configDefault(p ?? primo), daLink: false };
}

export default function ConfiguratoreSemplice({ requestPath }: { requestPath: string }) {
  const t = useT("cfg");
  const locale = useClientLocale();
  const router = useRouter();
  const uid = useId();
  const top = useRef<HTMLDivElement>(null);
  const [cfg, setCfg] = useState<Configurazione>(() => configDefault(PRODOTTI_ATTIVI[0]));
  const [passo, setPasso] = useState(0);
  const [raggiunto, setRaggiunto] = useState(0);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [copiato, setCopiato] = useState(false);
  const [toccato, setToccato] = useState(false);
  const [conMil, setConMil] = useState(false);

  // dal link condiviso / dalla scheda prodotto (dopo il primo render: niente differenze server/client)
  useEffect(() => {
    const id = window.setTimeout(() => {
      const { cfg: c, daLink } = iniziale();
      setCfg(c);
      if (daLink) setRaggiunto(PASSI.length - 1);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  // la configurazione resta nell'indirizzo: si può copiare e mandare a un collega
  useEffect(() => {
    if (!toccato) return;
    const id = window.setTimeout(() => window.history.replaceState(window.history.state, "", `${window.location.pathname}?${cfgInParams(cfg)}`), 250);
    return () => window.clearTimeout(id);
  }, [cfg, toccato]);
  // barra fissa in basso: il pulsante WhatsApp si sposta (globals.css, html[data-fixed-bar])
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.fixedBar = "configurator";
    return () => {
      if (el.dataset.fixedBar === "configurator") delete el.dataset.fixedBar;
    };
  }, []);

  const p = prodotto(cfg.prodottoId) ?? PRODOTTI_ATTIVI[0];
  const set = (next: Configurazione) => {
    setCfg(next);
    setToccato(true);
  };
  const nomeProdotto = (x: Prodotto) => tOr(t, `prodotti.${x.id}`, x.nome);
  const nomeFamiglia = (id: string, fallback: string) => tOr(t, `famiglie.${id}`, fallback);
  const nomeFinitura = (f: OpzioneFinitura) => tOr(t, `finiture.${f.id}`, f.nome);
  const mm = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(v);
  const codice = useMemo(() => codicePezzo(cfg), [cfg]);
  const flangia3d = [cfg.flangiaA, cfg.flangiaB].filter(flangiaVerificata).map((id) => flangia(id)).find(Boolean);
  const valido = PASSI.map((_, i) => passoValido(p, cfg, i));

  const vai = (n: number) => {
    const next = Math.max(0, Math.min(PASSI.length - 1, n));
    setPasso(next);
    setRaggiunto((r) => Math.max(r, next));
    track("config_step", { step: PASSI[next] });
    top.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  const richiedi = () => {
    if (!valido[4]) return;
    const fa = flangia(cfg.flangiaA)?.nome;
    const fb = flangia(cfg.flangiaB)?.nome;
    const fin = [...cfg.finitureInterne, ...cfg.finitureEsterne].map((id) => finitura(id)).filter((f): f is OpzioneFinitura => Boolean(f)).map(nomeFinitura);
    const detail = [nomeProdotto(p), cfg.wr, ...righeParametri().map(([k, v]) => `${k} ${v}`), fa && `A: ${fa}`, fb && `B: ${fb}`, fin.join(", ")].filter(Boolean).join(" · ");
    addItem({ kind: "configured", code: codice, detail, qty, notes: note.trim() || undefined });
    track("request_add", { kind: "configured", type: p.famiglia, size: cfg.wr, source: "configuratore" });
    router.push(requestPath);
  };

  const copiaLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${cfgInParams(cfg)}`);
      setCopiato(true);
      window.setTimeout(() => setCopiato(false), 2500);
    } catch {
      // appunti non disponibili
    }
  };

  /* ------------------------------------------------------------- pezzi */
  const scheda = (on: boolean) =>
    cn(
      "relative flex min-h-16 w-full cursor-pointer items-center gap-4 rounded-md border p-4 text-left transition-[border-color,background-color,box-shadow] duration-200",
      on ? "border-accent bg-[color-mix(in_srgb,var(--c-accent)_8%,var(--c-surface))] shadow-[0_0_0_1px_var(--c-accent)]" : "border-line bg-surface hover:border-line-strong",
    );
  const pallino = (on: boolean) => (
    <span aria-hidden="true" className={cn("ml-auto grid size-6 shrink-0 place-items-center rounded-full border", on ? "border-accent bg-accent text-on-accent" : "border-line-strong")}>
      {on ? <Check className="size-3.5" strokeWidth={3} /> : null}
    </span>
  );

  function righeParametri(): [string, string][] {
    const out: [string, string][] = [];
    for (const [k, v] of Object.entries(cfg.parametri)) {
      const unita = REGOLE_PARAMETRI[p.id]?.[k]?.unita ?? UNITA_PARAMETRI[k];
      out.push([tOr(t, `param.${k}`, k), k === "wr2" ? String(v) : `${typeof v === "number" ? mm(v) : tOr(t, `valori.${v}`, String(v))}${unita ? ` ${unita}` : ""}`]);
    }
    if (cfg.verso) out.push([t("verso.titolo"), t(`verso.${cfg.verso}`)]);
    return out;
  }

  const campoParametro = (k: string, r: RegolaParametro) => {
    const v = cfg.parametri[k];
    const label = tOr(t, `param.${k}`, k);
    if (r.tipo === "scelta") {
      return (
        <Domanda key={k} titolo={label}>
          <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {r.valori.map((x) => {
              const on = String(v) === String(x);
              return (
                <button key={String(x)} type="button" role="radio" aria-checked={on} className={scheda(on)} onClick={() => set({ ...cfg, parametri: { ...cfg.parametri, [k]: x } })} data-param={k} data-valore={String(x)}>
                  <span className="font-semibold tabular">
                    {typeof x === "number" ? mm(x) : k === "wr2" ? x : tOr(t, `valori.${x}`, String(x))}
                    {r.unita ? ` ${r.unita}` : ""}
                  </span>
                  {pallino(on)}
                </button>
              );
            })}
          </div>
        </Domanda>
      );
    }
    const bad = !parametroValido(r, v);
    return (
      <div key={k} className="field">
        <label htmlFor={`${uid}-${k}`} className="field-label text-base font-semibold">
          {label}
        </label>
        <div className="relative max-w-xs">
          <input
            id={`${uid}-${k}`}
            type="number"
            inputMode="decimal"
            min={r.min}
            max={r.max}
            step={r.passo ?? "any"}
            className="input pr-12 text-lg tabular"
            value={typeof v === "number" ? v : ""}
            onChange={(e) => set({ ...cfg, parametri: { ...cfg.parametri, [k]: e.target.value === "" ? Number.NaN : Number(e.target.value) } })}
            aria-invalid={bad ? true : undefined}
            aria-describedby={`${uid}-${k}-h`}
            data-param={k}
          />
          <span aria-hidden="true" className="annot pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">
            {r.unita}
          </span>
        </div>
        <p id={`${uid}-${k}-h`} className={bad ? "field-error" : "field-hint"}>
          {t("range", { min: mm(r.min), max: mm(r.max), unita: r.unita ?? "" })}
        </p>
      </div>
    );
  };

  const descFlangia = (f: FlangiaDati) => {
    const fuori = f.diametroEsterno ? `Ø ${mm(f.diametroEsterno)} mm` : f.lato ? (f.latoB && f.latoB !== f.lato ? `${mm(f.lato)} × ${mm(f.latoB)} mm` : `${mm(f.lato)} mm`) : "";
    const fori = f.fori.reduce((s, x) => s + x.n, 0);
    return [f.standard, fuori, `${t("spessore")} ${mm(f.spessore)} mm`, fori ? t("fori", { n: fori }) : ""].filter(Boolean).join(" · ");
  };
  const listaFlange = (lato: "A" | "B") => {
    const wr = lato === "A" ? cfg.wr : wrLatoB(cfg);
    const value = lato === "A" ? cfg.flangiaA : cfg.flangiaB;
    const tutte = flangePer(p, wr);
    const mil = tutte.filter(isMil);
    const list = conMil || mil.some((f) => f.id === value) ? tutte : tutte.filter((f) => !isMil(f));
    return (
      <Domanda titolo={unaSolaFlangia(p) ? t("flange.unica") : t(`flange.lato${lato}`)} aiuto={t("flange.aiuto", { wr })}>
        <div role="radiogroup" aria-label={t(`flange.lato${lato}`)} className="grid gap-2.5 sm:grid-cols-2">
          {list.map((f) => {
            const on = value === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={on}
                className={scheda(on)}
                data-flangia={f.id}
                onClick={() => {
                  const sameBefore = cfg.flangiaA === cfg.flangiaB;
                  if (lato === "A") set(conFlange(p, { ...cfg, flangiaA: f.id, flangiaB: sameBefore && wrLatoB(cfg) === cfg.wr ? f.id : cfg.flangiaB }));
                  else set({ ...cfg, flangiaB: f.id });
                }}
              >
                <span className="grid min-w-0 gap-1">
                  <span className="font-mono text-base font-semibold">
                    {f.nome} <span className="font-sans text-xs font-normal text-muted">· {t(`stile.${f.stile}`)}</span>
                  </span>
                  <span className="text-xs text-muted">{descFlangia(f)}</span>
                </span>
                {pallino(on)}
              </button>
            );
          })}
        </div>
        {mil.length && list.length < tutte.length ? (
          <button type="button" className="justify-self-start text-sm underline decoration-accent underline-offset-4" onClick={() => setConMil(true)} data-mostra-mil>
            {t("flange.mostraMil", { n: mil.length })}
          </button>
        ) : null}
      </Domanda>
    );
  };

  const gruppoFiniture = (g: Gruppo) => {
    const opts = finiturePer(g.zona, g.tipo, p);
    // gruppo senza vere scelte (solo «nessuno»): non si chiede
    if (!opts.length || opts.every((o) => /nessun/.test(o.id))) return null;
    const lista = g.zona === "interno" ? cfg.finitureInterne : cfg.finitureEsterne;
    const current = opts.find((o) => lista.includes(o.id))?.id;
    const scegli = (id: string) => {
      const ids = new Set(opts.map((o) => o.id));
      const nuova = [...lista.filter((x) => !ids.has(x)), id];
      set(g.zona === "interno" ? { ...cfg, finitureInterne: nuova } : { ...cfg, finitureEsterne: nuova });
    };
    return (
      <Domanda key={g.chiave} titolo={t(`finiture.titolo.${g.chiave}`)} aiuto={t(`finiture.aiuto.${g.chiave}`)}>
        <div role="radiogroup" aria-label={t(`finiture.titolo.${g.chiave}`)} className="grid gap-2.5 sm:grid-cols-2">
          {opts.map((o) => {
            const on = current === o.id;
            return (
              <button key={o.id} type="button" role="radio" aria-checked={on} className={scheda(on)} onClick={() => scegli(o.id)} data-finitura={o.id}>
                {o.colore ? <span aria-hidden="true" className="size-8 shrink-0 rounded-full border border-line-strong" style={{ background: o.colore }} /> : null}
                <span className="font-semibold">{nomeFinitura(o)}</span>
                {pallino(on)}
              </button>
            );
          })}
        </div>
      </Domanda>
    );
  };

  /* ------------------------------------------------------------- passi */
  const contenuto: Record<(typeof PASSI)[number], ReactNode> = {
    prodotto: (
      <Domanda titolo={t("q.prodotto")}>
        <div className="grid gap-8">
          {FAMIGLIE_CON_PRODOTTI.map((fam) => (
            <div key={fam.id} className="grid gap-2.5" data-famiglia={fam.id}>
              <h3 className="annot uppercase tracking-[0.14em] text-muted">{nomeFamiglia(fam.id, fam.nome)}</h3>
              <div role="radiogroup" aria-label={nomeFamiglia(fam.id, fam.nome)} className="grid gap-2.5 sm:grid-cols-2">
                {PRODOTTI_ATTIVI.filter((x) => x.famiglia === fam.id).map((x) => {
                  const on = x.id === p.id;
                  return (
                    <button key={x.id} type="button" role="radio" aria-checked={on} className={scheda(on)} data-prodotto={x.id} onClick={() => set(configDefault(x, cfg.wr))}>
                      <span className="grid gap-1">
                        <span className="font-semibold leading-tight">{nomeProdotto(x)}</span>
                        <span className="text-xs text-muted">{t("misureN", { n: x.misureWR.length })}</span>
                      </span>
                      {pallino(on)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Domanda>
    ),
    misura: (
      <div className="grid gap-10">
        <Domanda titolo={t("q.misura")} aiuto={t("misuraAiuto")}>
          <div role="radiogroup" aria-label={t("q.misura")} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {misurePer(p).map((w) => {
              const on = w.id === cfg.wr;
              return (
                <button key={w.id} type="button" role="radio" aria-checked={on} className={scheda(on)} onClick={() => set(cambiaMisura(p, cfg, w.id))} data-wr={w.id}>
                  <span className="grid gap-0.5">
                    <span className="font-semibold">{w.id}</span>
                    <span className="text-xs text-muted tabular">{[w.iec, w.fMin && w.fMax ? `${mm(w.fMin)}–${mm(w.fMax)} GHz` : ""].filter(Boolean).join(" · ")}</span>
                  </span>
                  {pallino(on)}
                </button>
              );
            })}
          </div>
        </Domanda>
        {regolePer(p).map(([k, r]) => campoParametro(k, r))}
        {haVerso(p) ? (
          <Domanda titolo={t("verso.titolo")} aiuto={t("verso.aiuto")}>
            <div role="radiogroup" aria-label={t("verso.titolo")} className="grid grid-cols-2 gap-2.5">
              {(["destrorso", "sinistrorso"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={cfg.verso === v} className={scheda(cfg.verso === v)} onClick={() => set({ ...cfg, verso: v })} data-verso={v}>
                  <span className="font-semibold">{t(`verso.${v}`)}</span>
                  {pallino(cfg.verso === v)}
                </button>
              ))}
            </div>
          </Domanda>
        ) : null}
      </div>
    ),
    flange: (
      <div className="grid gap-10">
        {listaFlange("A")}
        {unaSolaFlangia(p) ? null : listaFlange("B")}
      </div>
    ),
    finiture: (
      <div className="grid gap-10">
        {GRUPPI.map(gruppoFiniture)}
        <p className="flex gap-2 rounded-md border border-line bg-surface-2 p-4 text-sm" data-regola-flange>
          <span aria-hidden="true">ⓘ</span>
          {t("finiture.regolaFlange")}
        </p>
      </div>
    ),
    riepilogo: (
      <div className="grid gap-8">
        <div className="grid gap-2">
          <h2 className="text-display-s font-bold">{t("q.riepilogo")}</h2>
          <p className="annot text-muted">{t("codice")}</p>
          <p className="break-all font-mono text-lg font-semibold text-primary-ink" data-codice>
            {codice}
          </p>
          <p className="text-xs text-muted">{t("codiceNota")}</p>
        </div>
        <dl className="grid gap-px overflow-hidden rounded-md border border-line bg-line text-sm">
          {[
            [t("passi.prodotto"), nomeProdotto(p), 0],
            [t("passi.misura"), cfg.wr, 1],
            ...righeParametri().map(([k, v]) => [k, v, 1] as const),
            [unaSolaFlangia(p) ? t("flange.unica") : t("flange.latoA"), flangia(cfg.flangiaA)?.nome ?? "", 2],
            ...(unaSolaFlangia(p) ? [] : [[t("flange.latoB"), flangia(cfg.flangiaB)?.nome ?? "", 2] as const]),
            ...GRUPPI.map((g) => {
              const lista = g.zona === "interno" ? cfg.finitureInterne : cfg.finitureEsterne;
              const f = finiturePer(g.zona, g.tipo, p).find((o) => lista.includes(o.id));
              return [t(`finiture.titolo.${g.chiave}`), f ? nomeFinitura(f) : "", 3] as const;
            }),
          ]
            .filter(([, v]) => v)
            .map(([k, v, i]) => (
              <div key={String(k)} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] items-center gap-3 bg-surface px-4 py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="min-w-0 break-words font-medium">{v}</dd>
                <button type="button" className="text-xs underline decoration-accent underline-offset-4" onClick={() => vai(Number(i))}>
                  {t("modifica")}
                </button>
              </div>
            ))}
        </dl>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold">{t("quantita")}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQty(Math.max(1, qty - 1))} aria-label={t("meno")} disabled={qty <= 1}>
            <Minus aria-hidden="true" className="size-4" />
          </button>
          <output className="min-w-10 text-center text-lg font-semibold tabular" aria-live="polite">
            {qty}
          </output>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQty(qty + 1)} aria-label={t("piu")}>
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="field">
          <label htmlFor={`${uid}-note`} className="field-label">
            {t("note")}
          </label>
          <textarea id={`${uid}-note`} rows={3} className="input resize-y" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} maxLength={3000} />
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-ghost btn-sm" onClick={copiaLink}>
            <Link2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {copiato ? t("linkCopiato") : t("copiaLink")}
          </button>
        </div>
        <button type="button" className="btn btn-primary btn-lg w-full sm:w-auto" onClick={richiedi} disabled={!valido[4]} data-richiedi>
          {t("richiedi")}
          <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
        <p className="text-sm text-muted">{t("nessunPrezzo")}</p>
      </div>
    ),
  };

  const id = PASSI[passo];
  const ultimo = passo === PASSI.length - 1;
  const okQui = valido[passo];

  return (
    <div ref={top} className="scroll-mt-20 pb-28" data-configuratore data-passo={id}>
      {/* step numerati */}
      <nav aria-label={t("passiLabel")} className="mb-6">
        <ol className="grid grid-cols-5 gap-1.5 sm:gap-3">
          {PASSI.map((s, i) => {
            const corrente = i === passo;
            const fatto = i < passo || (i <= raggiunto && i !== passo && valido[i]);
            const cliccabile = i <= raggiunto && !corrente;
            return (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => cliccabile && vai(i)}
                  disabled={!cliccabile && !corrente}
                  aria-current={corrente ? "step" : undefined}
                  className={cn(
                    "flex w-full flex-col items-center gap-1.5 rounded-md border px-1 py-2.5 text-center transition-colors sm:flex-row sm:gap-2.5 sm:px-3 sm:text-left",
                    corrente ? "border-accent bg-accent text-on-accent" : fatto ? "border-accent/60 bg-surface hover:border-accent" : "border-line bg-surface text-muted",
                    cliccabile && "cursor-pointer",
                  )}
                  data-step={s}
                >
                  <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-sm font-bold", corrente ? "border-on-accent" : fatto ? "border-accent bg-accent text-on-accent" : "border-line-strong")}>
                    {fatto && !corrente ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                  </span>
                  <span className="text-[0.6875rem] font-semibold leading-tight sm:text-sm">{t(`passi.${s}`)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
        {/* anteprima 3D: sopra su telefono, a lato su PC */}
        <aside className="grid gap-3 lg:sticky lg:top-24 lg:order-2" aria-label={t("anteprima")}>
          {/* 3D solo per le flange rifatte dai nostri disegni e senza dubbi (src/3d/verificati.ts):
              il pezzo intero non ha ancora quote verificate, quindi si vede la flangia scelta */}
          {flangia3d ? (
            <>
              <Viewer3D config={configurazioneFlangia(CATALOGO, flangia3d)} vista="iso" />
              <p className="text-xs text-muted">{t("flangia3d", { nome: flangia3d.nome })}</p>
            </>
          ) : (
            <DisegnoSuRichiesta titolo={t("suRichiestaTitolo")} testo={t("suRichiestaTesto")}>
              {null}
            </DisegnoSuRichiesta>
          )}
          <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold">{nomeProdotto(p)}</span>
            <span className="font-mono text-xs text-muted">{cfg.wr}</span>
          </p>
        </aside>
        <section className="min-w-0 lg:order-1" aria-labelledby={`${uid}-h`}>
          <h2 id={`${uid}-h`} className="sr-only">
            {t("passoDi", { n: passo + 1, tot: PASSI.length, nome: t(`passi.${id}`) })}
          </h2>
          {contenuto[id]}
        </section>
      </div>

      {/* INDIETRO / AVANTI sempre visibili, fissi in basso */}
      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-bg/95 backdrop-blur" data-barra-passi>
        <div className="container-site flex items-center justify-between gap-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" className="btn btn-ghost min-h-12" onClick={() => vai(passo - 1)} disabled={passo === 0} data-indietro>
            <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t("indietro")}
          </button>
          {ultimo ? (
            <button type="button" className="btn btn-primary min-h-12" onClick={richiedi} disabled={!valido[4]} data-avanti>
              {t("richiedi")}
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
          ) : (
            <button type="button" className="btn btn-primary min-h-12" onClick={() => vai(passo + 1)} disabled={!okQui} data-avanti>
              {t("avanti", { nome: t(`passi.${PASSI[passo + 1]}`) })}
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Domanda({ titolo, aiuto, children }: { titolo: string; aiuto?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-1 text-display-s font-bold leading-tight">{titolo}</legend>
      {aiuto ? <p className="-mt-2 text-muted">{aiuto}</p> : null}
      {children}
    </fieldset>
  );
}

/** Testo tradotto se c'è, altrimenti il valore dei dati. */
function tOr(t: (k: string) => string, key: string, fallback: string): string {
  const v = t(key);
  return v.endsWith(key) ? fallback : v;
}
