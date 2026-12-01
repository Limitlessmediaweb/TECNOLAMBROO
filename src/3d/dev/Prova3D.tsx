"use client";

import { useEffect, useMemo, useState } from "react";
import type { Configurazione } from "@/data/types";
import { CATALOGO, elenco, flangePer, flangiaDi, prodottoDi, type Voce } from "../dati";
import { urlDisegno, urlMiniatura, urlScheda } from "../percorsi";
import { PREFISSO_FLANGIA } from "../tipi";
import { Viewer3D } from "../Viewer3D";

/**
 * Pagina di prova /dev/3d: tutti i pezzi e tutte le flange in griglia (MINIATURE, mai 3D live),
 * un clic li apre nell'unico visore della pagina. Solo in anteprima.
 */
declare global {
  interface Window {
    /** per gli script (miniature, controlli): apre un pezzo, carica il motore */
    __tl3dProva?: { voci: Voce[]; catalogo: typeof CATALOGO; apri: (id: string) => void; imposta: (c: Configurazione) => void; motore: () => Promise<NonNullable<Window["__tl3d"]>> };
  }
}

const campo = "min-h-10 rounded border border-[#c3ccd6] bg-white px-2 text-sm text-[#16202c]";

export function Prova3D() {
  const voci = useMemo(() => elenco(), []);
  const [config, setConfig] = useState<Configurazione>(voci[0].config);
  const [quote, setQuote] = useState(true);
  const [vista, setVista] = useState<"iso" | "fronte" | "lato">("iso");
  const [aperti, setAperti] = useState(1);

  const apri = (v: Voce) => {
    setConfig(v.config);
    setVista("iso");
    setAperti((n) => n + 1);
  };

  useEffect(() => {
    window.__tl3dProva = {
      voci,
      catalogo: CATALOGO,
      imposta: (c) => setConfig(c),
      apri: (id) => {
        const v = voci.find((x) => x.id === id);
        if (v) {
          setConfig(v.config);
          setAperti((n) => n + 1);
        }
      },
      motore: async () => (await import("../motore")).prendiMotore(),
    };
    return () => {
      delete window.__tl3dProva;
    };
  }, [voci]);

  const eFlangia = config.prodottoId.startsWith(PREFISSO_FLANGIA);
  const prodotto = eFlangia ? undefined : prodottoDi(CATALOGO, config.prodottoId);
  const flangia = eFlangia ? flangiaDi(CATALOGO, config.prodottoId.slice(PREFISSO_FLANGIA.length)) : undefined;
  const flange = prodotto ? flangePer(CATALOGO, prodotto, config.wr) : [];
  const wr2 = typeof prodotto?.parametri.wr2 === "string" ? prodotto.parametri.wr2 : undefined;
  const flangeB = prodotto && wr2 ? flangePer(CATALOGO, prodotto, wr2) : flange;
  const idVoce = eFlangia ? config.prodottoId.slice(PREFISSO_FLANGIA.length) : config.prodottoId;
  const alterna = (lista: "finitureInterne" | "finitureEsterne", id: string) => setConfig((c) => ({ ...c, [lista]: c[lista].includes(id) ? c[lista].filter((x) => x !== id) : [...c[lista], id] }));
  const famiglia = prodotto?.famiglia ?? "";

  return (
    <div className="mx-auto grid max-w-[1400px] gap-6 px-4 pb-20 pt-28 text-[#16202c] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" data-prova3d data-aperti={aperti}>
      <section className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#5a6878]">Pagina di prova · solo anteprima · dati di prova</p>
        <h1 className="mb-3 text-2xl font-bold">
          {prodotto?.nome ?? flangia?.nome} <span className="font-normal text-[#5a6878]">· {config.wr}</span>
        </h1>
        <Viewer3D config={config} quote={quote} vista={vista} />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={quote} onChange={(e) => setQuote(e.target.checked)} data-prova-quote /> quote
          </label>
          {(["iso", "fronte", "lato"] as const).map((v) => (
            <button key={v} type="button" className={`${campo} ${vista === v ? "border-[#0057b8] font-semibold" : ""}`} onClick={() => setVista(v)} data-prova-vista={v}>
              vista={v}
            </button>
          ))}
          <a className="ml-auto underline" href={urlDisegno(idVoce)} target="_blank" rel="noreferrer" data-pdf="disegno">
            Disegno PDF
          </a>
          <a className="underline" href={urlScheda(idVoce)} target="_blank" rel="noreferrer" data-pdf="scheda">
            Scheda PDF
          </a>
        </div>
        {prodotto ? (
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <label className="grid gap-1">
              Misura
              <select
                className={campo}
                value={config.wr}
                onChange={(e) => {
                  const lista = flangePer(CATALOGO, prodotto, e.target.value);
                  setConfig((c) => ({ ...c, wr: e.target.value, flangiaA: lista[0]?.id, flangiaB: wr2 ? c.flangiaB : lista[0]?.id }));
                }}
                data-prova-wr
              >
                {prodotto.misureWR.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            {famiglia.includes("twist") && !famiglia.includes("twistab") ? (
              <label className="grid gap-1">
                Verso
                <select className={campo} value={config.verso ?? "destrorso"} onChange={(e) => setConfig((c) => ({ ...c, verso: e.target.value as Configurazione["verso"] }))} data-prova-verso>
                  <option>destrorso</option>
                  <option>sinistrorso</option>
                </select>
              </label>
            ) : (
              <span />
            )}
            <label className="grid gap-1">
              Flangia A
              <select className={campo} value={config.flangiaA ?? ""} onChange={(e) => setConfig((c) => ({ ...c, flangiaA: e.target.value || undefined }))} data-prova-fa>
                <option value="">nessuna</option>
                {flange.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              Flangia B
              <select className={campo} value={config.flangiaB ?? ""} onChange={(e) => setConfig((c) => ({ ...c, flangiaB: e.target.value || undefined }))} data-prova-fb>
                <option value="">nessuna</option>
                {flangeB.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </select>
            </label>
            {(["finitureInterne", "finitureEsterne"] as const).map((lista) => (
              <fieldset key={lista} className="grid content-start gap-1">
                <legend className="mb-1 font-semibold">{lista === "finitureInterne" ? "Finiture interne" : "Finiture esterne"}</legend>
                {CATALOGO.finiture.map((f) => (
                  <label key={f.id} className="flex items-center gap-1.5">
                    <input type="checkbox" checked={config[lista].includes(f.id)} onChange={() => alterna(lista, f.id)} data-finitura={`${lista}:${f.id}`} />
                    {f.colore ? <span aria-hidden="true" className="inline-block size-3 rounded-full border border-black/20" style={{ background: f.colore }} /> : null}
                    {f.nome} <span className="text-[#5a6878]">({f.zona})</span>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        ) : null}
      </section>

      <section>
        {(["prodotto", "flangia"] as const).map((tipo) => (
          <div key={tipo} className="mb-8">
            <h2 className="mb-3 text-lg font-bold">{tipo === "prodotto" ? "Pezzi" : "Flange"}</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {voci
                .filter((v) => v.tipo === tipo)
                .map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      onClick={() => apri(v)}
                      className={`block w-full border bg-white p-2 text-left transition-colors hover:border-[#0057b8] ${v.config.prodottoId === config.prodottoId ? "border-[#0057b8]" : "border-[#d5dce3]"}`}
                      data-voce={v.id}
                      data-tipo={v.tipo}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura WebP già pronta, dimensioni fisse */}
                      <img src={urlMiniatura(v.id)} alt="" width={480} height={360} loading="lazy" decoding="async" className="aspect-[4/3] w-full bg-[#f2f4f6] object-contain" />
                      <span className="mt-1.5 block text-sm font-semibold">{v.nome}</span>
                      <span className="block text-xs text-[#5a6878]">
                        {v.id} · {v.config.wr}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
