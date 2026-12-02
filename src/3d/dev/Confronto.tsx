"use client";

import { useMemo, useState } from "react";
import { CATALOGO, configurazioneFlangia, flangiaDi } from "../dati";
import { DISEGNI } from "../disegni-interni";
import { idFile } from "../dati";
import { urlDisegno, urlMiniatura, urlScheda } from "../percorsi";
import { DUBBI_APERTI, flangiaVerificata } from "../verificati";
import { Viewer3D } from "../Viewer3D";

/**
 * Pagina /dev/confronto (solo anteprima). Una scheda per flangia: disegno originale (dai nostri file),
 * miniatura del modello e, a richiesta, il modello 3D in vista frontale; tabella delle quote con la fonte.
 */
export function Confronto() {
  const voci = useMemo(() => DISEGNI.map((d) => ({ d, fl: flangiaDi(CATALOGO, d.id) })), []);
  const [aperto, setAperto] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("");
  const mostrate = voci.filter(({ d }) => !filtro || `${d.id} ${d.sigla}`.toLowerCase().includes(filtro.toLowerCase()));
  const conGola = voci.filter(({ d }) => d.gola).length;
  const conChoke = voci.filter(({ d }) => d.choke).length;

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 text-[#16202c]">
      <h1 className="text-2xl font-bold">Confronto disegni originali / modello 3D</h1>
      <p className="mt-2 max-w-3xl text-sm text-[#5a6878]">
        {voci.length} flange rifatte dalle quote dei nostri disegni ({conGola} con gola per guarnizione, {conChoke} con cava choke). Ogni riga della tabella: quota stampata sul
        disegno, quota usata dal modello, file di origine. In rosso i dubbi (vedi DUBBI-3D.md). Pagina interna: non esiste in produzione.
      </p>
      <input className="mt-4 min-h-10 w-72 rounded border border-[#c3ccd6] px-2 text-sm" placeholder="Filtra (es. PDR, 100, UG)" value={filtro} onChange={(e) => setFiltro(e.target.value)} />

      <div className="mt-8 space-y-12">
        {mostrate.map(({ d, fl }) => (
          <section key={d.id} id={d.id} className="border-t border-[#c3ccd6] pt-6">
            <h2 className="text-xl font-semibold">
              {d.sigla} <span className="text-sm font-normal text-[#5a6878]">· id {d.id} · {fl?.perWR.join(", ") ?? "non nel catalogo"}</span>
            </h2>
            {!fl && <p className="text-sm text-red-700">Questa flangia non è nel catalogo della parte A: modello non disponibile.</p>}
            <p className={`mt-2 inline-block rounded px-2 py-1 text-xs font-semibold ${flangiaVerificata(d.id) ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}`}>
              {flangiaVerificata(d.id) ? "Pubblicata sul sito: 3D, disegno e scheda" : `Non pubblicata (disegno su richiesta): ${DUBBI_APERTI[d.id] ?? "dubbio aperto"}`}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {(["disegno", "scheda"] as const).map((tipo) => (
                <a key={tipo} href={tipo === "disegno" ? urlDisegno(d.id) : urlScheda(d.id)} target="_blank" rel="noreferrer" className="block rounded border border-[#c3ccd6] bg-white p-2 hover:border-[#0066cc]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/dev/anteprime-pdf/${tipo}-${idFile(d.id)}.webp`} alt={`Prima pagina ${tipo} ${d.sigla}`} className={`mx-auto w-full ${tipo === "disegno" ? "aspect-[297/210]" : "aspect-[210/297] max-h-[420px] w-auto"}`} loading="lazy" />
                  <span className="mt-1 block text-xs text-[#5a6878]">{tipo === "disegno" ? "Disegno tecnico (PDF, A4 orizzontale)" : "Scheda tecnica (PDF, A4 verticale)"}</span>
                </a>
              ))}
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <figure className="rounded border border-[#c3ccd6] bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.fonte.anteprima} alt={`Disegno originale ${d.sigla}`} className="mx-auto max-h-[520px] w-auto" loading="lazy" />
                <figcaption className="mt-1 text-xs text-[#5a6878]">
                  Originale: {d.fonte.file} · pag. {d.fonte.pagina}
                  {d.fonte.codice ? ` · codice ${d.fonte.codice}` : ""}
                </figcaption>
              </figure>
              <figure className="rounded border border-[#c3ccd6] bg-[#f4f6f8] p-2">
                {aperto === d.id && fl ? (
                  <div className="h-[420px]">
                    <Viewer3D config={configurazioneFlangia(CATALOGO, fl)} quote vista="fronte" />
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urlMiniatura(d.id)} alt={`Modello 3D ${d.sigla}`} className="mx-auto max-h-[420px] w-auto" loading="lazy" />
                )}
                <figcaption className="mt-2 flex flex-wrap gap-3 text-xs">
                  {fl && (
                    <button type="button" className="rounded bg-[#0057b8] px-3 py-1.5 text-white" onClick={() => setAperto(aperto === d.id ? null : d.id)}>
                      {aperto === d.id ? "Chiudi 3D" : "Apri 3D (vista frontale con quote)"}
                    </button>
                  )}
                  <a className="underline" href={urlDisegno(d.id)} target="_blank" rel="noreferrer">PDF disegno con sezione</a>
                  <a className="underline" href={urlScheda(d.id)} target="_blank" rel="noreferrer">PDF scheda</a>
                </figcaption>
              </figure>
            </div>
            <table className="mt-4 w-full border-collapse text-sm">
              <thead>
                <tr className="bg-[#eef1f5] text-left">
                  <th className="p-2">Quota</th>
                  <th className="p-2">Sul disegno</th>
                  <th className="p-2">Nel modello</th>
                  <th className="p-2">Fonte</th>
                </tr>
              </thead>
              <tbody>
                {d.quote.map((q) => {
                  const diverso = String(q.modello).includes("NON") || (typeof q.modello === "number" && !q.disegno.replace(",", ".").includes(String(q.modello)));
                  return (
                    <tr key={q.nome} className={`border-b border-[#e3e7ec] ${diverso ? "bg-red-50" : ""}`}>
                      <td className="p-2">{q.nome}</td>
                      <td className="p-2">{q.disegno}</td>
                      <td className="p-2 font-medium">{String(q.modello).replace(".", ",")}</td>
                      <td className="p-2 text-xs text-[#5a6878]">{d.fonte.file.split("/").pop()} p. {d.fonte.pagina}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {d.confronto?.map((c) => (
              <p key={c.file} className="mt-2 text-xs text-[#5a6878]">
                Confronto con <b>{c.file}</b>: {c.esito}
              </p>
            ))}
            {d.dubbi.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-xs text-red-700">
                {d.dubbi.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
