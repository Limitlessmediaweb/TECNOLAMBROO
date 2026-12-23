"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { Configurazione } from "@/data/types";
import type { Motore, Titolare } from "./motore";
import { urlMiniatura } from "./percorsi";
import { NoFastWebGL, webglLento } from "@/lib/gpu";

/**
 * Visore 3D del pezzo configurato (contratto comune): modello generato in codice, materiali a zone,
 * viste iso / fronte / lato, zoom e ritorno alla vista iniziale. Il 3D è generico: NESSUNA quota
 * (decisione del titolare, 05/12/2026: le misure le dà l'ufficio nel preventivo).
 *
 * Velocità: three.js e il motore arrivano con import dinamico solo quando il visore entra nello
 * schermo; fino ad allora si vede la miniatura. Tutti i visori della pagina condividono UN renderer
 * WebGL: quello attivo ha il canvas, gli altri mostrano la fotografia del loro ultimo fotogramma e
 * si riattivano con un clic. Nessun ciclo di rendering a scena ferma.
 */
type VistaVisore = "iso" | "fronte" | "lato";

const TESTI: Record<string, { iso: string; fronte: string; lato: string; reset: string; piu: string; meno: string; riattiva: string; errore: string; aria: string; strumenti: string }> = {
  it: { iso: "3D", fronte: "Fronte", lato: "Lato", reset: "Vista iniziale", piu: "Ingrandisci", meno: "Rimpicciolisci", riattiva: "Tocca per riattivare il 3D", errore: "Il 3D non è disponibile su questo dispositivo.", aria: "Modello 3D", strumenti: "Strumenti del visore" },
  en: { iso: "3D", fronte: "Front", lato: "Side", reset: "Reset view", piu: "Zoom in", meno: "Zoom out", riattiva: "Tap to resume 3D", errore: "3D is not available on this device.", aria: "3D model", strumenti: "Viewer tools" },
  de: { iso: "3D", fronte: "Vorne", lato: "Seite", reset: "Ausgangsansicht", piu: "Vergrößern", meno: "Verkleinern", riattiva: "Tippen, um 3D fortzusetzen", errore: "3D ist auf diesem Gerät nicht verfügbar.", aria: "3D-Modell", strumenti: "Werkzeuge" },
  es: { iso: "3D", fronte: "Frente", lato: "Lado", reset: "Vista inicial", piu: "Acercar", meno: "Alejar", riattiva: "Toca para reactivar el 3D", errore: "El 3D no está disponible en este dispositivo.", aria: "Modelo 3D", strumenti: "Herramientas" },
  zh: { iso: "3D", fronte: "正面", lato: "侧面", reset: "初始视图", piu: "放大", meno: "缩小", riattiva: "点击恢复 3D", errore: "此设备不支持 3D。", aria: "3D 模型", strumenti: "工具" },
};

const nessuno = () => () => {};
const linguaPagina = () => document.documentElement.lang.slice(0, 2).toLowerCase();

/** nome: nome leggibile del pezzo (es. «Transizione WR-112 → WR-90»), per l'immagine di attesa e chi usa un lettore di schermo */
export function Viewer3D({ config, vista = "iso", nome }: { config: Configurazione; vista?: "iso" | "fronte" | "lato"; nome?: string }) {
  const lingua = useSyncExternalStore(nessuno, linguaPagina, () => "it");
  const t = TESTI[lingua] ?? TESTI.it;
  const scena = useRef<HTMLDivElement>(null);
  const titolare = useRef<Titolare | null>(null);
  const motore = useRef<Motore | null>(null);

  // le props danno il valore di partenza e lo riallineano quando cambiano; i pulsanti lo cambiano sul posto
  const [dalleProps, setDalleProps] = useState({ vista });
  const [vistaOra, setVistaOra] = useState<VistaVisore>(vista);
  if (dalleProps.vista !== vista) {
    setDalleProps({ vista });
    setVistaOra(vista);
  }

  const [visibile, setVisibile] = useState(false);
  const [ceduto, setCeduto] = useState<string | null | false>(false);
  const [esito, setEsito] = useState<{ chiave: string; triangoli: number; avvisi: string[] } | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [senzaMiniatura, setSenzaMiniatura] = useState(false);

  const chiave = JSON.stringify(config);
  const configStabile = useMemo(() => JSON.parse(chiave) as Configurazione, [chiave]);

  // parte quando entra nello schermo (con un po' di anticipo)
  useEffect(() => {
    const el = scena.current;
    if (!el || visibile) return;
    const io = new IntersectionObserver((voci) => voci.some((v) => v.isIntersecting) && setVisibile(true), { rootMargin: "200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [visibile]);

  useEffect(() => {
    const el = scena.current;
    if (!visibile || ceduto !== false || !el) return;
    let annullato = false;
    (webglLento() ? Promise.reject(new NoFastWebGL()) : import("./motore"))
      .then(({ prendiMotore }) => {
        if (annullato) return;
        const m = prendiMotore();
        motore.current = m;
        if (!titolare.current) titolare.current = { el, onCeduto: (foto) => setCeduto(foto) };
        const r = m.mostra(titolare.current, { config: configStabile, quote: false, vista: vistaOra });
        setErrore(null);
        setEsito({ chiave, triangoli: r.triangoli, avvisi: r.avvisi });
      })
      .catch((e: unknown) => {
        if (!annullato) setErrore(e instanceof Error ? e.message : String(e));
      });
    return () => {
      annullato = true;
    };
  }, [visibile, ceduto, configStabile, chiave, vistaOra]);

  // smontaggio: il pezzo viene liberato, il renderer resta per il prossimo visore
  useEffect(
    () => () => {
      if (titolare.current) motore.current?.rilascia(titolare.current);
      titolare.current = null;
    },
    [],
  );

  const pronto = Boolean(esito) && !errore;
  const pillola = "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors";
  const stile = (attivo: boolean) => `${pillola} ${attivo ? "border-[#0057b8] bg-[#0057b8] text-white" : "border-[#c3ccd6] bg-white/90 text-[#16202c] hover:border-[#0057b8]"}`;
  const viste: VistaVisore[] = ["iso", "fronte", "lato"];

  return (
    <div
      className="relative aspect-[4/3] w-full overflow-hidden border border-[#d5dce3] bg-[#f2f4f6]"
      data-viewer3d
      data-stato={errore ? "errore" : pronto ? (ceduto !== false ? "ceduto" : "pronto") : visibile ? "carico" : "attesa"}
      data-prodotto={config.prodottoId}
      data-wr={config.wr}
      data-vista={vistaOra}
      data-triangoli={esito?.triangoli ?? 0}
      data-avvisi={esito?.avvisi.join(" | ") ?? ""}
    >
      {!pronto && !senzaMiniatura ? (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura statica già ottimizzata (WebP), niente layout shift: il riquadro ha rapporto fisso
        <img src={urlMiniatura(config.prodottoId)} alt={nome ? `${nome} · ${config.wr}` : ""} loading="lazy" decoding="async" className="absolute inset-0 size-full object-contain p-[8%]" onError={() => setSenzaMiniatura(true)} />
      ) : null}
      <div ref={scena} role="img" aria-label={`${t.aria}: ${nome ?? config.prodottoId} ${config.wr}`} className="absolute inset-0" />
      {ceduto !== false ? (
        <button type="button" className="absolute inset-0 block size-full cursor-pointer" onClick={() => setCeduto(false)} aria-label={t.riattiva} title={t.riattiva}>
          {ceduto ? (
            // eslint-disable-next-line @next/next/no-img-element -- fotografia dell'ultimo fotogramma (data URL)
            <img src={ceduto} alt="" className="size-full object-cover" />
          ) : null}
        </button>
      ) : null}
      {errore ? (
        // in basso, su una fascia chiara: al centro finiva sopra la miniatura del pezzo e non si leggeva
        <p className="absolute inset-x-0 bottom-0 bg-[#f2f4f6]/90 px-4 py-2.5 text-center text-sm text-[#44505e]" role="alert">
          {t.errore}
        </p>
      ) : null}
      {pronto && ceduto === false ? (
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-center gap-1.5" role="toolbar" aria-label={t.strumenti}>
          {viste.map((v) => (
            <button key={v} type="button" className={stile(vistaOra === v)} aria-pressed={vistaOra === v} onClick={() => setVistaOra(v)} data-vista-btn={v}>
              {t[v]}
            </button>
          ))}
          <span className="ml-auto flex gap-1.5">
            <button type="button" className={stile(false)} onClick={() => motore.current?.zoom(1.25)} aria-label={t.meno} title={t.meno}>
              <Minus aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
            <button type="button" className={stile(false)} onClick={() => motore.current?.zoom(0.8)} aria-label={t.piu} title={t.piu}>
              <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={stile(false)}
              onClick={() => {
                // torna alla vista iniziale (quella delle props) e allo zoom di partenza
                if (vistaOra !== vista) setVistaOra(vista);
                motore.current?.reset();
              }}
              aria-label={t.reset}
              title={t.reset}
              data-reset-btn
            >
              <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
          </span>
        </div>
      ) : null}
    </div>
  );
}
