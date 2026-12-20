"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Box } from "lucide-react";
import type { Configurazione } from "@/data/types";
import type { FotoCard, InquadraturaFoto } from "@/lib/foto-prodotti";
import type { Motore, Titolare } from "./motore";
import { urlMiniatura } from "./percorsi";
import { NoFastWebGL, webglLento } from "@/lib/gpu";
import "./foto3d.css";

/**
 * Riquadro di una card: FOTOGRAFIA del pezzo (foto vera o render da catalogo, vedi src/lib/foto-prodotti.ts)
 * che diventa 3D al passaggio del mouse (computer) o al tocco (telefono).
 *
 *  - il 3D si carica SOLO quando serve: three.js arriva con import dinamico quando il riquadro si avvicina
 *    allo schermo e il motore si prepara nel tempo libero del browser; la scena si crea al primo passaggio;
 *  - passaggio senza salti: il 3D parte dalla stessa inquadratura della foto e compare in dissolvenza sopra
 *    di lei solo dopo il primo fotogramma già disegnato; poi il pezzo comincia a girare piano;
 *  - UN SOLO contesto WebGL per tutta la pagina (src/3d/motore.ts): quando un altro riquadro si attiva,
 *    questo torna alla foto passando dall'ultimo fotogramma del suo 3D;
 *  - il mouse che esce o il riquadro che lascia lo schermo riportano alla foto e liberano la scena.
 */
type Fase = "foto" | "carico" | "3d";

let caricamento: Promise<Motore> | null = null;
function carica(): Promise<Motore> {
  caricamento ??= (webglLento() ? Promise.reject(new NoFastWebGL()) : import("./motore")).then(({ prendiMotore }) => {
    const m = prendiMotore();
    m.prepara("vetrina");
    return m;
  });
  return caricamento;
}

const GESTI = ["pointermove", "pointerdown", "touchstart", "scroll", "keydown"] as const;
let gestoFatto = false;
let inAttesa: (() => void)[] | null = null;
function dopoPrimoGesto(fn: () => void) {
  if (gestoFatto) return fn();
  if (!inAttesa) {
    inAttesa = [];
    const via = () => {
      gestoFatto = true;
      for (const g of GESTI) window.removeEventListener(g, via, true);
      const lista = inAttesa ?? [];
      inAttesa = null;
      for (const f of lista) f();
    };
    for (const g of GESTI) window.addEventListener(g, via, { capture: true, passive: true });
  }
  inAttesa.push(fn);
}

export function Foto3D({
  config,
  foto,
  posa,
  alt = "",
  nome,
  hintMouse,
  hintTouch,
  sizes = "(min-width: 56rem) 33vw, (min-width: 36rem) 50vw, 100vw",
  className = "",
  onFase,
}: {
  config: Configurazione;
  /** foto vera o render; senza, resta la miniatura del 3D */
  foto?: FotoCard | null;
  /** inquadratura del render: il 3D parte da lì (solo se la foto è un render) */
  posa?: InquadraturaFoto | null;
  alt?: string;
  /** nome del pezzo, per chi usa la tastiera o un lettore di schermo */
  nome: string;
  hintMouse: string;
  hintTouch: string;
  sizes?: string;
  className?: string;
  onFase?: (fase: Fase) => void;
}) {
  const riquadro = useRef<HTMLDivElement>(null);
  const scena = useRef<HTMLDivElement>(null);
  const motore = useRef<Motore | null>(null);
  const titolare = useRef<Titolare | null>(null);
  const voluto = useRef(false);
  const uscita = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [fase, setFaseStato] = useState<Fase>("foto");
  const faseOra = useRef<Fase>("foto");
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [senza3d, setSenza3d] = useState(false);

  const setFase = useCallback(
    (f: Fase) => {
      faseOra.current = f;
      setFaseStato(f);
      onFase?.(f);
    },
    [onFase],
  );

  // il riquadro si avvicina allo schermo: si scarica three.js quando il browser è libero
  useEffect(() => {
    const el = riquadro.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (voci) => {
        const dentro = voci[voci.length - 1]?.isIntersecting;
        if (dentro) {
          const pronto = () => void carica().catch(() => setSenza3d(true));
          // solo dopo il primo gesto del visitatore (mouse, tocco, scorrimento, tasto): durante il caricamento
          // della pagina three.js non entra in gara con il primo disegno
          dopoPrimoGesto(() => {
            if ("requestIdleCallback" in window) window.requestIdleCallback(pronto, { timeout: 2500 });
            else setTimeout(pronto, 400);
          });
        } else if (faseOra.current !== "foto") {
          // fuori dallo schermo: si torna alla foto e si libera la scena
          voluto.current = false;
          if (titolare.current) motore.current?.congeda(titolare.current);
          if (faseOra.current === "carico") setFase("foto");
        }
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [setFase]);

  useEffect(
    () => () => {
      if (uscita.current) clearTimeout(uscita.current);
      if (titolare.current) motore.current?.rilascia(titolare.current);
    },
    [],
  );

  const apri = () => {
    if (uscita.current) clearTimeout(uscita.current);
    uscita.current = null;
    if (senza3d || voluto.current) return;
    voluto.current = true;
    if (faseOra.current === "foto") setFase("carico");
    carica()
      .then((m) => {
        const el = scena.current;
        if (!voluto.current || !el) return;
        motore.current = m;
        titolare.current ??= {
          el,
          onPronto: () => {
            if (voluto.current) setFase("3d");
          },
          onCeduto: (immagine) => {
            // il canvas è passato a un altro riquadro (o è stato congedato): si torna alla foto
            const era3d = faseOra.current === "3d";
            voluto.current = false;
            setUltimo(era3d ? immagine : null);
            setFase("foto");
          },
        };
        m.mostra(titolare.current, { config, quote: false, vista: "iso", stile: "vetrina", posa: foto && !foto.vera && posa ? { posizione: posa.posizione, bersaglio: posa.bersaglio } : null });
      })
      .catch(() => {
        voluto.current = false;
        setSenza3d(true);
        setFase("foto");
      });
  };

  const chiudi = () => {
    voluto.current = false;
    if (titolare.current && motore.current?.attivoPer(titolare.current)) motore.current.congeda(titolare.current);
    else if (faseOra.current !== "foto") setFase("foto");
  };

  const esci = () => {
    if (uscita.current) clearTimeout(uscita.current);
    // un attimo di tolleranza: il mouse che sfiora il bordo non fa andare e venire il 3D
    uscita.current = setTimeout(chiudi, 320);
  };

  const attiva = fase !== "foto";
  const immagine = "f3d-foto";

  return (
    <div
      ref={riquadro}
      className={`f3d ${className}`}
      data-foto3d
      data-fase={fase}
      data-foto={foto ? (foto.vera ? "vera" : "render") : "miniatura"}
      data-prodotto={config.prodottoId}
      onPointerEnter={(e) => e.pointerType === "mouse" && apri()}
      onPointerLeave={(e) => e.pointerType === "mouse" && esci()}
      onClick={() => !voluto.current && apri()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (voluto.current) chiudi();
          else apri();
        } else if (e.key === "Escape" && voluto.current) chiudi();
      }}
      role={senza3d ? undefined : "button"}
      tabIndex={senza3d ? undefined : 0}
      aria-label={senza3d ? undefined : `${nome}: ${hintTouch}`}
      aria-pressed={senza3d ? undefined : attiva}
    >
      {foto?.srcset ? (
        <picture>
          <source type="image/avif" srcSet={foto.srcset.avif} sizes={sizes} />
          <source type="image/webp" srcSet={foto.srcset.webp} sizes={sizes} />
          {/* render già ottimizzato in AVIF e WebP a due taglie (scripts/foto-prodotti): niente next/image */}
          <img src={foto.src} alt={alt} width={foto.w} height={foto.h} loading="lazy" decoding="async" className={immagine} />
        </picture>
      ) : foto ? (
        <Image src={foto.src} alt={alt} fill sizes={sizes} className={immagine} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura WebP statica già ottimizzata, riquadro a rapporto fisso
        <img src={urlMiniatura(config.prodottoId)} alt={alt} width={640} height={480} loading="lazy" decoding="async" className={`${immagine} f3d-mini`} />
      )}
      <div ref={scena} className="f3d-scena" />
      {ultimo ? (
        // eslint-disable-next-line @next/next/no-img-element -- ultimo fotogramma del 3D (data URL), solo per la dissolvenza di ritorno
        <img src={ultimo} alt="" className="f3d-ultimo" onAnimationEnd={() => setUltimo(null)} />
      ) : null}
      {!senza3d && fase !== "3d" ? (
        <span className="f3d-hint" data-carico={fase === "carico" ? "1" : undefined} aria-hidden="true">
          <Box strokeWidth={1.75} />
          {/* testo dal CSS (content: attr(data-testo)): non finisce nel testo della pagina indicizzato, ripetuto
              in ogni card. Per tastiera e lettori di schermo l'invito è già nell'aria-label del riquadro. */}
          <span className="f3d-hint-mouse" data-testo={hintMouse} />
          <span className="f3d-hint-touch" data-testo={hintTouch} />
        </span>
      ) : null}
    </div>
  );
}
