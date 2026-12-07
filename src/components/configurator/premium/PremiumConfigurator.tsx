"use client";

import { useEffect, useId, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, FileDown, Link2, Minus, Plus, RotateCcw, Star, Upload, X } from "lucide-react";
import { useClientLocale, useT } from "@/lib/client-i18n";
import { BEND_ANGLES, TREATMENT_LIST, TWIST_ROTATIONS, TYPE_DEF, finishInOf, hasFlange2, isFlexible, type Finish, type PartSpec, type PartType, type Plane } from "@/data/configurator/types";
import { defaultSpec, specFromParams, specToParams } from "@/data/configurator/defaults";
import { SHOW_TBC, catalogFlanges, catalogProduct, catalogSizes, defaultFlanges, firstSize, flangeAllowed, transitionPartners, typeInCatalog } from "@/data/catalogo";
import { FREE_LENGTH, SIZES, SIZE_BY_WR, bestSizeFor, iecNumber, num, range, sizesFor, standardLengths } from "@/data/waveguides";
import { OTHER_FLANGE, flangeLabel } from "@/data/flanges";
import { specValid } from "@/lib/part";
import { addItem } from "@/lib/request";
import { saveItemFiles } from "@/lib/request-files";
import { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES, formatBytes, isAcceptedFile } from "@/lib/quote";
import { track } from "@/lib/analytics";
import { decimalSep } from "@/i18n/locales";
import { cn } from "@/lib/cn";
import type { Accessory, ViewFocus, ViewerLabels } from "@/lib/part3d";
import { configCode } from "@/lib/config-code";
import { drawingDate } from "@/lib/drawing";
import { COAX, COVERS, GASKETS, SHIMS, TGR_LENGTHS, rigidSheets } from "@/data/catalogo-ditta";
import { COMPANY, ENV } from "@/data/site";
import { MATERIALI, conTrattamenti, materialeDi, materialeFisso, trattamentiPer } from "@/data/materiali";

/** sito nel piè di pagina del datasheet, senza https:// */
const COMPANY_SITE = ENV.siteUrl.replace(/^https?:\/\//, "").replace(/^www\./, "");
import { usePartText } from "../Configurator";
import { FlangeIcon } from "./FlangeIcon";
import { Stage3D, type StageApi } from "./Stage3D";

/** Gli 8 passi, nell'ordine: il materiale prima dei trattamenti (07/12/2026); per le flessibili si salta. */
const STEPS = ["type", "size", "flange1", "flange2", "length", "material", "finish", "final"] as const;
/** Accessori e pezzi su richiesta: tipo, modello, quantità. */
const ACC_STEPS = ["type", "item", "final"] as const;
type StepId = (typeof STEPS)[number] | "item";
type AccKind = "cover" | "gasket" | "shim" | "coax" | "castbend";
/** cast bend tolto dal sito il 02/12/2026 (niente quote pubblicabili): il tipo resta solo per i link vecchi */
const CAST_BEND_SIZES: readonly { wr: string; planes: readonly Plane[] }[] = [{ wr: "WR-284", planes: ["E"] }];
const ACC_KINDS: readonly AccKind[] = ["cover", "gasket", "shim", "coax"];
/** Tipi in guida rigida aggiunti il 26/11 (datasheet TGR, TTG, TR, TGP, TSP). */
type RigidNew = "straight" | "transition" | "termination" | "pressure" | "spacer";
const isRigidNew = (t: PartType): t is RigidNew => t === "straight" || t === "transition" || t === "termination" || t === "pressure" || t === "spacer";
/** Lunghezze proposte e limiti per i tipi nuovi (mm). Le altre lunghezze restano libere entro i limiti. */
const RIGID_LENGTHS: Record<RigidNew, { std: readonly number[]; min: number; max: number }> = {
  straight: { std: TGR_LENGTHS, min: 20, max: 3000 },
  transition: { std: [50, 100, 150], min: 40, max: 500 },
  termination: { std: [60, 70, 74, 100], min: 30, max: 300 },
  pressure: { std: [100], min: 50, max: 500 },
  spacer: { std: [4, 6, 10, 12], min: 1, max: 50 },
};

/** Le scelte del passo 1: la curva è divisa in piano E e piano H. */
const TILES = [
  { key: "twistable", type: "twistable" },
  { key: "seamless", type: "seamless" },
  { key: "bendE", type: "bend", plane: "E" },
  { key: "bendH", type: "bend", plane: "H" },
  { key: "twist", type: "twist" },
  { key: "offset", type: "offset" },
  { key: "straight", type: "straight" },
  { key: "transition", type: "transition" },
  { key: "termination", type: "termination" },
  { key: "pressure", type: "pressure" },
  { key: "spacer", type: "spacer" },
] as const satisfies readonly { key: string; type: PartType; plane?: Plane }[];
type TileKey = (typeof TILES)[number]["key"];

/** Colore del campione di ogni finitura (lo stesso metallo del modello 3D). */
const SWATCH: Record<Finish, string> = {
  bright: "linear-gradient(135deg,#f3dc9a,#c9a24a 55%,#8f6f2a)",
  silver: "linear-gradient(135deg,#ffffff,#d9d9d5 55%,#9a9a96)",
  painted: "linear-gradient(135deg,#465264,#2b3442 60%,#1a202a)",
  surtec: "linear-gradient(135deg,#eef2f5,#c5ccd2 55%,#8e979f)",
  raw: "linear-gradient(135deg,#d2ad74,#b08a52 55%,#7a5c33)",
  tin: "linear-gradient(135deg,#f4f5f3,#d4d6d3 55%,#9fa29e)",
  other: "repeating-linear-gradient(135deg,#d9dde1 0 6px,#b9c0c6 6px 12px)",
};

/** Campione del materiale del corpo. */
const MATERIAL_SWATCH: Record<"cu" | "al", string> = {
  cu: "linear-gradient(135deg,#e7b98a,#c07b4f 55%,#7f4a2c)",
  al: "linear-gradient(135deg,#f1f3f5,#c3c9ce 55%,#8d959c)",
};

/** Limiti geometrici: sotto o sopra questi il pezzo non si può costruire così (si passa da "su disegno"). */
const LIMITS = { rigidLength: { min: 40, max: 2000 }, leg: { min: 20, max: 1500 }, offset: { min: 1, max: 300 } } as const;

/** La misura è a catalogo per il tipo (e il piano della curva)? Fonte: src/data/catalogo.ts. */
function sizeAllowed(type: PartType, wr: string, plane?: Plane): boolean {
  return Boolean(catalogProduct(type, wr, plane));
}

/** Spec con misura, lato 2 e flange presi dal catalogo; tiene le flange scelte se sono ancora a catalogo. */
function withCatalog(s: PartSpec, keep?: { f1?: string; f2?: string }): { spec: PartSpec; same: boolean } {
  const wr = sizeAllowed(s.type, s.wr, s.plane) ? s.wr : firstSize(s.type, s.plane, s.wr);
  let wr2: string | undefined;
  if (s.type === "transition") {
    const partners = transitionPartners(wr);
    wr2 = s.wr2 && partners.includes(s.wr2) ? s.wr2 : partners[0];
  }
  const next: PartSpec = { ...s, wr, wr2 };
  const [d1, d2] = defaultFlanges(next, OTHER_FLANGE);
  const f1 = keep?.f1 && flangeAllowed(next, 1, keep.f1, OTHER_FLANGE) ? keep.f1 : d1;
  const f2 = next.type === "termination" ? f1 : keep?.f2 && flangeAllowed(next, 2, keep.f2, OTHER_FLANGE) ? keep.f2 : d2;
  return { spec: { ...next, f1, f2 }, same: next.type !== "transition" && f1 === f2 };
}

function tileOf(spec: PartSpec): TileKey {
  if (spec.type === "bend") return spec.plane === "H" ? "bendH" : "bendE";
  return spec.type === "custom" ? "twistable" : spec.type;
}

/** Disegnino del tipo di pezzo per le scelte del passo 1. */
function TypeGlyph({ tile }: { tile: TileKey }) {
  const flange = (x: number, y: number, vertical = true) => (vertical ? <rect x={x - 1.5} y={y - 9} width="3" height="18" rx="0.8" fill="currentColor" /> : <rect x={x - 9} y={y - 1.5} width="18" height="3" rx="0.8" fill="currentColor" />);
  const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 64 40" className="h-10 w-16" aria-hidden="true" focusable="false">
      {tile === "twistable" || tile === "seamless" ? (
        <>
          {flange(6, 20)}
          {flange(58, 20)}
          <path {...stroke} d={tile === "twistable" ? "M8 14 C24 14 40 12 56 16 M8 26 C24 26 40 28 56 24" : "M8 14 H56 M8 26 H56"} />
          {Array.from({ length: 11 }, (_, i) => (
            <path key={i} {...stroke} strokeWidth={1} d={`M${12 + i * 4} ${tile === "twistable" ? 14.5 : 14} V${tile === "twistable" ? 25.5 : 26}`} />
          ))}
        </>
      ) : null}
      {tile === "bendE" ? (
        <>
          {flange(6, 30)}
          {flange(50, 5, false)}
          <path {...stroke} d="M8 25 H30 Q45 25 45 10 V7 M8 35 H34 Q55 35 55 14 V7" />
        </>
      ) : null}
      {tile === "bendH" ? (
        <>
          {/* curva a 90° sul lato largo (era disegnata a S, come un disassato): guida più larga della curva E */}
          {flange(6, 29)}
          {flange(47, 4, false)}
          <path {...stroke} d="M8 22 H24 Q38 22 38 8 V6 M8 36 H30 Q56 36 56 12 V6" />
          <path {...stroke} strokeWidth={0.9} strokeDasharray="2 2" d="M8 29 H27 Q47 29 47 9" />
        </>
      ) : null}
      {tile === "twist" ? (
        <>
          {flange(6, 20)}
          {flange(58, 20, false)}
          <path {...stroke} d="M8 12 C28 12 36 19 56 19 M8 28 C28 28 36 21 56 21 M8 20 H56" />
        </>
      ) : null}
      {tile === "straight" || tile === "pressure" ? (
        <>
          {flange(6, 20)}
          {flange(58, 20)}
          <path {...stroke} d="M8 14 H56 M8 26 H56" />
          {tile === "pressure" ? <path {...stroke} d="M29 14 V6 H35 V14" /> : null}
        </>
      ) : null}
      {tile === "transition" ? (
        <>
          {flange(6, 20)}
          <rect x="56.5" y="13" width="3" height="14" rx="0.8" fill="currentColor" />
          <path {...stroke} d="M8 12 H20 L44 16 H56 M8 28 H20 L44 24 H56" />
        </>
      ) : null}
      {tile === "termination" ? (
        <>
          {flange(6, 20)}
          <path {...stroke} d="M8 14 H54 V26 H8" />
          <path {...stroke} strokeWidth={1} d="M30 25 L52 15" />
        </>
      ) : null}
      {tile === "spacer" ? (
        <>
          {flange(26, 20)}
          {flange(38, 20)}
          <path {...stroke} d="M28 14 H36 M28 26 H36" />
        </>
      ) : null}
      {tile === "offset" ? (
        <>
          {flange(6, 28)}
          {flange(58, 12)}
          <path {...stroke} d="M8 23 C30 23 34 7 56 7 M8 33 C30 33 34 17 56 17" />
        </>
      ) : null}
    </svg>
  );
}

export function PremiumConfigurator({ requestPath }: { requestPath: string }) {
  const t = useT("premium");
  const tCommon = useT("common");
  /** «Quote e tolleranze vengono indicate nel preventivo»: sul sito non si mostra nessuna quota */
  const quoteNota = tCommon("quoteNota");
  const locale = useClientLocale();
  const uid = useId();
  const text = usePartText();
  const root = useRef<HTMLDivElement>(null);
  const stepChanged = useRef(false);
  const router = useRouter();

  const [spec, setSpecState] = useState<PartSpec>(() => conTrattamenti(withCatalog({ ...defaultSpec("twistable", firstSize("twistable")), length: 300 }).spec));
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [same, setSame] = useState(true);
  const [freq, setFreq] = useState("");
  const [freeLength, setFreeLength] = useState(false);
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [added, setAdded] = useState(false);
  const [copied, setCopied] = useState(false);
  /** accessorio (copertura, guarnizione) o pezzo su richiesta (cast bend) al posto del pezzo configurato */
  const [acc, setAcc] = useState<AccKind | null>(null);
  const [accCode, setAccCode] = useState("");
  const [cast, setCast] = useState<{ wr: string; plane: Plane }>({ wr: CAST_BEND_SIZES[0].wr, plane: CAST_BEND_SIZES[0].planes[0] });
  const [sheetState, setSheetState] = useState<"idle" | "busy" | "error">("idle");
  const stage = useRef<StageApi | null>(null);
  /** l'utente ha toccato qualcosa: da qui la configurazione va nell'indirizzo */
  const [dirty, setDirty] = useState(false);
  const loaded = useRef(false);

  const setSpec = (next: PartSpec | ((s: PartSpec) => PartSpec)) => {
    setSpecState(next);
    setAdded(false);
    setDirty(true);
  };
  useEffect(() => {
    if (dirty) track("config_start");
  }, [dirty]);
  const patch = (p: Partial<PartSpec>) => setSpec((s) => ({ ...s, ...p }));

  // configurazione dal link condiviso (?tipo=…&wr=…)
  useEffect(() => {
    const id = window.setTimeout(() => {
      loaded.current = true;
      const fromUrl = specFromParams(new URLSearchParams(window.location.search));
      if (!fromUrl || fromUrl.type === "custom") return;
      if (!typeInCatalog(fromUrl.type, fromUrl.plane)) return;
      const next = withCatalog(fromUrl, { f1: fromUrl.f1, f2: fromUrl.f2 });
      setSpecState(conTrattamenti(next.spec));
      setSame(next.same);
      setReached(STEPS.length - 1);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  // la configurazione resta nell'indirizzo: si può copiare e mandare a un collega
  useEffect(() => {
    if (!loaded.current || !dirty) return;
    const id = window.setTimeout(() => window.history.replaceState(window.history.state, "", `${window.location.pathname}?${specToParams(spec)}`), 250);
    return () => window.clearTimeout(id);
  }, [spec, dirty]);

  const size = SIZE_BY_WR.get(spec.wr) ?? SIZE_BY_WR.get("WR-90")!;
  const geo = TYPE_DEF[spec.type].geometry;
  const flex = isFlexible(spec.type);
  const tile = tileOf(spec);
  const steps: readonly StepId[] = acc ? ACC_STEPS : STEPS.filter((s) => (s !== "flange2" || hasFlange2(spec.type)) && (s !== "material" || !materialeFisso(spec.type)));
  const cover = acc === "cover" ? COVERS.find((c) => c.code === accCode) : undefined;
  const gasket = acc === "gasket" ? GASKETS.find((g) => g.code === accCode) : undefined;
  const shim = acc === "shim" ? SHIMS.find((g) => g.code === accCode) : undefined;
  const coax = acc === "coax" ? COAX.find((g) => g.code === accCode) : undefined;
  const code = acc === "castbend" ? `CAST BEND ${cast.wr.replace("-", "")} ${cast.plane}` : (cover?.code ?? gasket?.code ?? shim?.code ?? coax?.code ?? configCode(spec));
  /** transizione: misura del lato 2 */
  const size2 = spec.type === "transition" && spec.wr2 ? SIZE_BY_WR.get(spec.wr2) : undefined;
  const rigidNew = isRigidNew(spec.type) ? spec.type : null;
  const finIn = finishInOf(spec);
  /** materiale del corpo (scelto prima dei trattamenti) e trattamenti ammessi per quel materiale */
  const material = materialeDi(spec);
  const outList = trattamentiPer(spec.type, material, "out");
  const inList = trattamentiPer(spec.type, material, "in");
  /** sceglie il trattamento interno o esterno (solo tra quelli ammessi per pezzo e materiale) */
  const chooseFinish = (zone: "in" | "out", f: Finish) => {
    if (!(zone === "in" ? inList : outList).includes(f)) return;
    patch(zone === "in" ? { finishIn: f } : { finish: f, finishIn: finIn });
  };
  /** cambio materiale: i trattamenti non più ammessi passano al primo ammesso */
  const chooseMaterial = (m: (typeof MATERIALI)[number]) => setSpec((s) => conTrattamenti({ ...s, material: m === "al" ? "al" : undefined }));
  const id = steps[Math.min(step, steps.length - 1)];
  const mm = (v: number) => num(v, locale, 0, 2);
  const flangeName = (fid: string) => (fid === OTHER_FLANGE ? t("flange.other") : flangeLabel(fid));

  /* ------------------------------------------------------------- scelte */
  const chooseAcc = (k: AccKind) => {
    setAcc(k);
    setAccCode(k === "cover" ? COVERS[0].code : k === "gasket" ? GASKETS[0].code : k === "shim" ? SHIMS[0].code : k === "coax" ? COAX[0].code : "");
    setStep(0);
    setReached(0);
    setAdded(false);
    track("config_type", { type: k });
  };
  const chooseTile = (k: (typeof TILES)[number]) => {
    setAcc(null);
    const plane = "plane" in k ? k.plane : undefined;
    const wr = spec.wr !== "unknown" && sizeAllowed(k.type, spec.wr, plane) ? spec.wr : firstSize(k.type, plane);
    const cat = withCatalog({ ...defaultSpec(k.type, wr), plane: plane ?? defaultSpec(k.type, wr).plane });
    setSame(cat.same);
    setSpec((s) => {
      const next = { ...cat.spec };
      // materiale e trattamenti scelti restano passando da un tipo all'altro, se il nuovo pezzo li ammette
      next.finish = s.finish;
      next.finishIn = s.finishIn;
      next.material = s.material;
      if ("plane" in k) next.plane = k.plane;
      if (isFlexible(k.type) && s.jacket) next.jacket = 1;
      if (isFlexible(k.type) && isFlexible(s.type) && s.length) next.length = s.length;
      return conTrattamenti(next);
    });
    track("config_type", { type: k.key });
  };
  /** cambio misura: si ripartono le flange consigliate dal catalogo per la nuova misura */
  const chooseSize = (wr: string) => {
    if (!sizeAllowed(spec.type, wr, spec.plane)) return;
    const next = withCatalog({ ...spec, wr });
    setSame(next.same);
    setSpec(next.spec);
  };
  const chooseSize2 = (wr2: string) => {
    const next = withCatalog({ ...spec, wr2 });
    setSpec(next.spec);
  };
  const chooseFlange = (which: 1 | 2, fid: string) => {
    if (which === 1) patch(same || spec.type === "termination" ? { f1: fid, f2: fid } : { f1: fid });
    else patch({ f2: fid });
  };

  // frequenza → misura consigliata (in evidenza)
  const freqNum = Number(freq.replace(",", "."));
  const freqValid = freq.trim() !== "" && Number.isFinite(freqNum) && freqNum > 0;
  const suggested = freqValid ? bestSizeFor(freqNum) : undefined;
  const covering = freqValid ? new Set(sizesFor(freqNum).map((s) => s.wr)) : null;

  /* --------------------------------------------------------- validità */
  const inRange = (v: number | null | undefined, r: { min: number; max: number }) => typeof v === "number" && Number.isFinite(v) && v >= r.min && v <= r.max;
  const lengthRange = flex ? FREE_LENGTH : rigidNew ? RIGID_LENGTHS[rigidNew] : LIMITS.rigidLength;
  const lengthOk =
    geo === "length"
      ? inRange(spec.length, lengthRange)
      : geo === "bend"
        ? inRange(spec.angle, { min: 1, max: 180 }) && inRange(spec.leg1, LIMITS.leg) && inRange(spec.leg2, LIMITS.leg)
        : geo === "twist"
          ? inRange(spec.rotation, { min: 1, max: 360 }) && inRange(spec.length, lengthRange)
          : inRange(spec.offset, LIMITS.offset) && inRange(spec.length, lengthRange) && (spec.length ?? 0) >= (spec.offset ?? 0) * 1.5;
  const stepOk: Record<StepId, boolean> = {
    item: acc === "castbend" || Boolean(cover ?? gasket ?? shim ?? coax),
    type: true,
    size: sizeAllowed(spec.type, spec.wr, spec.plane) && (spec.type !== "transition" || Boolean(size2 && catalogProduct(spec.type, spec.wr, undefined, size2.wr))),
    flange1: flangeAllowed(spec, 1, spec.f1, OTHER_FLANGE),
    flange2: !hasFlange2(spec.type) || flangeAllowed(spec, 2, spec.f2, OTHER_FLANGE),
    length: lengthOk && specValid(spec),
    material: true,
    finish: outList.includes(spec.finish) && inList.includes(finIn),
    final: qty >= 1,
  };
  const allOk = steps.every((s) => stepOk[s]);

  const go = (n: number) => {
    const next = Math.max(0, Math.min(steps.length - 1, n));
    setStep(next);
    setReached((r) => Math.max(r, next));
    track("config_step", { step: steps[next] });
    if (next !== step) stepChanged.current = true;
  };
  // A ogni «Continua» / «Indietro» (e ai clic sui passi in alto) la pagina va all'inizio del nuovo passo.
  // Dopo il render (il nuovo passo ha già la sua altezza), tenendo conto della testata fissa e, su telefono,
  // del 3D che resta fisso sotto la testata: il titolo del passo è sempre subito visibile.
  useEffect(() => {
    if (!stepChanged.current) return;
    stepChanged.current = false;
    const el = root.current;
    const panel = el?.querySelector<HTMLElement>("[data-step-panel]");
    if (!el || !panel) return;
    // l'obiettivo si ricalcola a ogni fotogramma: se durante lo scorrimento la pagina cambia altezza
    // (il nuovo passo è più corto, il riepilogo si aggiorna) l'arrivo resta giusto
    const target = () => {
      const header = document.querySelector<HTMLElement>("header.fixed")?.getBoundingClientRect().height ?? 68;
      const phone = window.matchMedia("(max-width: 1023px)").matches;
      const stageBox = el.querySelector<HTMLElement>(".p3d-stage");
      const top = phone
        ? panel.getBoundingClientRect().top + window.scrollY - (header + 4 + (stageBox?.offsetHeight ?? 0)) - 12
        : el.getBoundingClientRect().top + window.scrollY - header - 16;
      return Math.max(0, Math.min(Math.round(top), document.documentElement.scrollHeight - window.innerHeight));
    };
    let frame = 0;
    let stopped = false;
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      for (const ev of ["wheel", "touchstart", "keydown"] as const) window.removeEventListener(ev, stop);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) window.scrollTo({ top: target(), behavior: "instant" });
    else {
      const from = window.scrollY;
      const t0 = performance.now();
      const duration = Math.min(650, 280 + Math.abs(target() - from) * 0.3);
      // chi tocca rotella, schermo o tastiera riprende subito il controllo
      for (const ev of ["wheel", "touchstart", "keydown"] as const) window.addEventListener(ev, stop, { passive: true, once: true });
      const tick = (now: number) => {
        if (stopped) return;
        const k = Math.min(1, (now - t0) / duration);
        window.scrollTo({ top: Math.round(from + (target() - from) * (1 - (1 - k) ** 3)), behavior: "instant" });
        if (k < 1) frame = requestAnimationFrame(tick);
        else stop();
      };
      frame = requestAnimationFrame(tick);
    }
    // il titolo del passo prende il fuoco (senza spostare la pagina): tastiera e lettori di schermo ripartono da lì
    panel.querySelector<HTMLElement>("[data-step-title]")?.focus({ preventScroll: true });
    return stop;
  }, [step]);

  /* ------------------------------------------------------------- 3D */
  const focus: ViewFocus = id === "flange1" ? "f1" : id === "flange2" ? "f2" : "all";
  const f1Name = flangeName(spec.f1);
  const f2Name = flangeName(spec.f2);
  const jacketLabel = flex ? (spec.jacket ? t("stage.jacket") : t("stage.jacketOpt")) : undefined;
  const bodyLabel = flex ? t("stage.bodyFlex") : t("stage.body");
  const f1Tag = t("stage.flange1");
  const f2Tag = t("stage.flange2");
  // accessorio: si vede montato sulla sua flangia
  const accFlange = cover ? `${cover.fits[0]}${iecNumber(SIZE_BY_WR.get(cover.wr)!)}` : (gasket?.flange ?? shim?.flange ?? coax?.flange);
  const accWr = cover?.wr ?? gasket?.wr ?? shim?.wr ?? coax?.wr;
  const coaxAl = coax?.material === "al";
  const stageSpec = useMemo<PartSpec>(() => {
    if (!accFlange || !accWr) return spec;
    // transizione guida-cavo: tronchetto chiuso con una flangia (il connettore lo aggiunge il motore 3D)
    if (acc === "coax") return { ...defaultSpec("termination", accWr), f1: accFlange, f2: accFlange, length: Math.round(Math.max(45, (SIZE_BY_WR.get(accWr)?.a ?? 23) * 2.2)), finish: coaxAl ? "raw" : "bright", material: coaxAl ? "al" : undefined };
    return { ...defaultSpec("twist", accWr), f1: accFlange, f2: accFlange, finish: "bright" };
  }, [acc, accFlange, accWr, coaxAl, spec]);
  /** accessorio nel 3D: le misure servono solo alle proporzioni del modello, non si mostrano mai */
  const accessory = useMemo<Accessory | null>(() => {
    const c = acc === "cover" ? COVERS.find((x) => x.code === accCode) : undefined;
    const g = acc === "gasket" ? GASKETS.find((x) => x.code === accCode) : undefined;
    if (c) return { kind: "cover", w: c.w, h: c.h, height: c.height, wall: c.wall, r: c.r };
    if (g) return { kind: "gasket", w: g.w, h: g.h, section: g.section };
    return acc === "shim" ? { kind: "shim" } : acc === "coax" ? { kind: "coax" } : null;
  }, [acc, accCode]);
  const accTag = acc && acc !== "castbend" ? t(`acc.${acc}.tag`) : undefined;
  const accFlangeName = accFlange ? flangeLabel(accFlange) : "";
  const flangeTag = t("stage.flange");
  const accLabelCode = cover?.code ?? gasket?.code ?? shim?.code ?? coax?.code ?? "";
  // legenda della vista esplosa: cosa c'è dentro la cavità e cosa fuori (testi già usati al passo Trattamenti)
  const insideTitle = t("finish.inside");
  const insideName = t(`finish.${finIn}.name`);
  const outsideTitle = t("finish.outside");
  const outsideName = t(`finish.${spec.finish}.name`);
  const labels: ViewerLabels = useMemo(
    () =>
      accTag
        ? { flange1: flangeTag, flange2: flangeTag, f1: accFlangeName, f2: accFlangeName, accessory: accTag, accessoryCode: accLabelCode }
        : { flange1: f1Tag, flange2: f2Tag, f1: f1Name, f2: f2Name, body: bodyLabel, jacket: jacketLabel, inside: { title: insideTitle, name: insideName }, outside: { title: outsideTitle, name: outsideName } },
    [accTag, flangeTag, accFlangeName, accLabelCode, f1Tag, f2Tag, f1Name, f2Name, bodyLabel, jacketLabel, insideTitle, insideName, outsideTitle, outsideName],
  );

  /* ------------------------------------------------------------- file */
  const addFiles = (list: FileList) => {
    const ok: File[] = [];
    const errs: string[] = [];
    for (const f of Array.from(list)) {
      if (!isAcceptedFile(f)) errs.push(t("final.fileType", { name: f.name }));
      else if (f.size > MAX_FILE_BYTES) errs.push(t("final.fileSize", { name: f.name }));
      else if (!files.some((p) => p.name === f.name && p.size === f.size)) ok.push(f);
    }
    setFiles([...files, ...ok].slice(0, 10));
    setFileErrors(errs);
    setAdded(false);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  };

  /* ----------------------------------------------------------- azioni */
  const add = async (): Promise<boolean> => {
    if (!allOk) return false;
    if (acc) {
      const size = acc === "castbend" ? cast.wr : (accWr ?? "");
      const detail = acc === "castbend" ? `${t("acc.castbend.name")} · ${size} · ${t(`length.plane${cast.plane}`)} · ${t("acc.onRequest")}` : `${t(`acc.${acc}.name`)} · ${size} · ${accFlangeName}`;
      addItem({ kind: acc === "castbend" ? "custom" : "ready", code, detail, qty, notes: notes.trim() || (acc === "castbend" ? detail : undefined) });
      setAdded(true);
      track("request_add", { kind: acc, source: "premium" });
      return true;
    }
    const detail = `${text.detail(spec)}${flex ? ` · ${spec.jacket ? t("finish.jacketOn") : t("finish.jacketOff")}` : ""}`;
    // con allegati o note la riga resta separata (i file sono di questo pezzo)
    const itemId: string = addItem({ kind: "configured", spec, code, detail, qty, notes: notes.trim() || (files.length ? t("final.attached", { n: files.length }) : undefined) });
    if (files.length) {
      await saveItemFiles(itemId, files);
      track("quote_3d_upload", { source: "premium_configurator", files: files.length });
    }
    setAdded(true);
    track("request_add", { kind: "configured", type: spec.type, size: spec.wr, source: "premium" });
    return true;
  };
  const again = () => {
    setAdded(false);
    setFiles([]);
    setNotes("");
    setQty(1);
    if (step !== 0) stepChanged.current = true;
    else root.current?.scrollIntoView({ block: "start" });
    setStep(0);
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${specToParams(spec)}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
      track("config_share", { channel: "link" });
    } catch {
      // appunti non disponibili
    }
  };

  /* ------------------------------------------------------------ pezzi UI */
  const card = (on: boolean, disabled = false) =>
    cn(
      "relative flex w-full cursor-pointer items-center gap-4 border p-4 text-left transition-[border-color,background-color,box-shadow] duration-200",
      on ? "border-accent bg-[color-mix(in_srgb,var(--c-accent)_8%,var(--c-surface))] shadow-[0_0_0_1px_var(--c-accent)]" : "border-line bg-surface hover:border-line-strong",
      disabled && "cursor-not-allowed opacity-45 hover:border-line",
    );
  const dot = (on: boolean) => (
    <span aria-hidden="true" className={cn("ml-auto grid size-5 shrink-0 place-items-center rounded-full border", on ? "border-accent bg-accent text-on-accent" : "border-line-strong")}>
      {on ? <Check className="size-3" strokeWidth={3} /> : null}
    </span>
  );
  const pill = (on: boolean) => cn("min-h-11 rounded-full border px-4 text-sm tabular transition-colors", on ? "border-accent bg-accent text-on-accent" : "border-line-strong bg-surface hover:border-accent");
  const badge = (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-on-accent">
      <Star aria-hidden="true" className="size-3" strokeWidth={2} fill="currentColor" />
      {t("flange.recommended")}
    </span>
  );
  const numberField = (key: "length" | "leg1" | "leg2" | "offset" | "angle" | "rotation", label: string, r: { min: number; max: number }, unit = "mm") => {
    const value = spec[key];
    const bad = !inRange(value, r);
    return (
      <div className="field">
        <label htmlFor={`${uid}-${key}`} className="field-label">
          {label}
        </label>
        <div className="relative">
          <input
            id={`${uid}-${key}`}
            type="number"
            inputMode="decimal"
            min={r.min}
            max={r.max}
            step="any"
            className="input pr-12 tabular"
            value={value ?? ""}
            onChange={(e) => patch({ [key]: e.target.value === "" ? undefined : Number(e.target.value) } as Partial<PartSpec>)}
            aria-invalid={bad ? true : undefined}
            aria-describedby={`${uid}-${key}-hint`}
            data-field={key}
          />
          <span aria-hidden="true" className="annot pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">
            {unit}
          </span>
        </div>
        <p id={`${uid}-${key}-hint`} className={bad ? "field-error" : "field-hint"}>
          {t("length.range", { min: mm(r.min), max: mm(r.max), unit })}
        </p>
      </div>
    );
  };

  /**
   * Decisione del titolare (04/12/2026): il 3D è acceso per TUTTE le flange e tutti i prodotti (modello
   * generico) e delle flange si scrivono solo nome, sigla e compatibilità: nessuna quota.
   */
  /** nessun badge «da confermare» sul sito (decisione 04/12/2026) */
  const tbcBadge = null;
  /** flange del catalogo per questo tipo, misura e lato: consigliate per prime, poi le altre; sotto quelle non previste */
  const flangeList = (which: 1 | 2) => {
    const value = which === 1 ? spec.f1 : spec.f2;
    const sz = which === 2 && size2 ? size2 : size;
    const shownFlanges = catalogFlanges(spec, which);
    return (
      <div role="radiogroup" aria-label={t(`steps.flange${which}`)} className="grid gap-2.5">
        {shownFlanges.map(({ def: f, rec }) => (
          <button key={f.id} type="button" role="radio" aria-checked={value === f.id} onClick={() => chooseFlange(which, f.id)} className={card(value === f.id)} data-flange={f.id}>
            <FlangeIcon flange={f} a={sz.a} b={sz.b} className="size-14 shrink-0" />
            <span className="grid min-w-0 gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-semibold leading-tight">
                  {t(`flange.styles.${f.style}`)} {t(`flange.shapes.${f.shape}`)}
                </span>
                {rec ? badge : null}
              </span>
              <span className="font-mono text-[0.8125rem] font-medium text-primary-ink">{f.label}</span>
              <span className="text-xs text-muted">{t("flange.compat", { size: sz.wr })}</span>
            </span>
            {dot(value === f.id)}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={value === OTHER_FLANGE} onClick={() => chooseFlange(which, OTHER_FLANGE)} className={card(value === OTHER_FLANGE)} data-flange={OTHER_FLANGE}>
          <span className="grid gap-1">
            <span className="font-semibold leading-tight">{t("flange.other")}</span>
            <span className="text-xs text-muted">{t("flange.otherHint")}</span>
          </span>
          {dot(value === OTHER_FLANGE)}
        </button>
        <p className="annot text-muted">{t("flange.source", { size: `${sz.wr} (${sz.iec})` })}</p>
        <p className="annot text-muted" data-quote-nota>{quoteNota}</p>
      </div>
    );
  };

  /* --------------------------------------------------------------- passi */
  const sheetLengths = rigidNew ? rigidSheets(rigidNew === "transition" ? "straight" : rigidNew, spec.wr).map((r) => r.L) : [];
  const lengths = rigidNew ? [...new Set([...(rigidNew === "transition" ? [] : sheetLengths), ...RIGID_LENGTHS[rigidNew].std])].sort((a, b) => a - b) : standardLengths(spec.wr);
  const isFree = freeLength || (geo === "length" && !lengths.includes(spec.length ?? 0));
  const body: Record<StepId, ReactNode> = {
    item:
      acc === "castbend" ? (
        <>
          <p className="text-sm text-muted">{t("acc.castBody")}</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("steps.size")}>
            {CAST_BEND_SIZES.map((c) => (
              <button key={c.wr} type="button" role="radio" aria-checked={cast.wr === c.wr} onClick={() => setCast({ wr: c.wr, plane: c.planes.includes(cast.plane) ? cast.plane : c.planes[0] })} className={pill(cast.wr === c.wr)} data-cast={c.wr}>
                {c.wr.replace("-", "")}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("length.plane")}>
            {(CAST_BEND_SIZES.find((c) => c.wr === cast.wr)?.planes ?? []).map((pl) => (
              <button key={pl} type="button" role="radio" aria-checked={cast.plane === pl} onClick={() => setCast({ ...cast, plane: pl })} className={pill(cast.plane === pl)}>
                {t(`length.plane${pl}`)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div role="radiogroup" aria-label={t("steps.item")} className="grid gap-2.5">
          {(acc === "cover"
            ? COVERS.map((r) => ({ code: r.code, wr: r.wr, fl: r.fits.map((f) => `${f} ${iecNumber(SIZE_BY_WR.get(r.wr)!)}`).join(" / "), desc: t("acc.coverDesc") }))
            : acc === "gasket"
              ? GASKETS.map((r) => ({ code: r.code, wr: r.wr, fl: flangeLabel(r.flange), desc: t("acc.gasketDesc") }))
              : acc === "shim"
                ? SHIMS.map((r) => ({ code: r.code, wr: r.wr, fl: flangeLabel(r.flange), desc: t("acc.shimDesc") }))
                : COAX.map((r) => ({ code: r.code, wr: r.wr, fl: flangeLabel(r.flange), desc: t("acc.coaxDesc", { mat: t(`finish.${r.material}`) }) }))
          ).map((r) => (
            <button key={r.code} type="button" role="radio" aria-checked={accCode === r.code} onClick={() => (setAccCode(r.code), setAdded(false))} className={card(accCode === r.code)} data-acc-code={r.code}>
              <span className="grid min-w-0 gap-1">
                <span className="font-mono text-[0.9375rem] font-semibold">{r.code}</span>
                <span className="text-sm">
                  {r.wr.replace("-", "")} · {r.fl}
                </span>
                <span className="text-xs text-muted">{r.desc}</span>
              </span>
              {dot(accCode === r.code)}
            </button>
          ))}
          <p className="annot text-muted">{t("acc.other")}</p>
          <p className="annot text-muted" data-quote-nota>{quoteNota}</p>
        </div>
      ),
    type: (
      <>
      <div role="radiogroup" aria-label={t("steps.type")} className="grid gap-2.5 sm:grid-cols-2">
        {TILES.filter((k) => typeInCatalog(k.type, "plane" in k ? k.plane : undefined)).map((k) => (
          <button key={k.key} type="button" role="radio" aria-checked={!acc && tile === k.key} onClick={() => chooseTile(k)} className={cn(card(!acc && tile === k.key), "text-primary-ink")} data-tile={k.key}>
            <TypeGlyph tile={k.key} />
            <span className="grid gap-0.5 text-fg">
              <span className="flex flex-wrap items-center gap-2 font-semibold leading-tight">
                {t(`types.${k.key}.name`)}
                {SHOW_TBC && !catalogSizes(k.type, "plane" in k ? k.plane : undefined).some((wr) => catalogProduct(k.type, wr, "plane" in k ? k.plane : undefined)?.status === "ok") ? tbcBadge : null}
              </span>
              <span className="text-xs text-muted">{t(`types.${k.key}.short`)}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="annot mt-1 uppercase tracking-[0.14em] text-muted">{t("acc.group")}</p>
      <div role="radiogroup" aria-label={t("acc.group")} className="grid gap-2.5 sm:grid-cols-3">
        {ACC_KINDS.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={acc === k} onClick={() => chooseAcc(k)} className={cn(card(acc === k), "flex-col items-start gap-1")} data-acc={k}>
            <span className="font-semibold leading-tight">{t(`acc.${k}.name`)}</span>
            <span className="text-xs text-muted">{t(`acc.${k}.short`)}</span>
          </button>
        ))}
      </div>
      </>
    ),
    size: (
      <>
        <div className="field max-w-xs">
          <label htmlFor={`${uid}-freq`} className="field-label">
            {t("size.freqLabel")}
          </label>
          <input id={`${uid}-freq`} inputMode="decimal" autoComplete="off" className="input tabular" value={freq} onChange={(e) => setFreq(e.target.value)} placeholder={t("size.freqPlaceholder", { value: `10${decimalSep(locale)}5` })} data-field="ghz" />
        </div>
        {freqValid ? (
          <p aria-live="polite" className="text-sm text-primary-ink">
            {suggested ? t("size.suggested", { freq: mm(freqNum), size: suggested.wr }) : t("size.none", { freq: mm(freqNum) })}
          </p>
        ) : null}
        <div role="radiogroup" aria-label={t("steps.size")} className="grid grid-cols-2 gap-2.5">
          {SIZES.map((s) => {
            const product = catalogProduct(spec.type, s.wr, spec.plane);
            const allowed = Boolean(product);
            const typical = allowed ? catalogFlanges({ ...spec, wr: s.wr, wr2: undefined }, 1).filter((f) => f.rec).map((f) => f.def.label).join(" · ") : "";
            const hot = suggested?.wr === s.wr;
            return (
              <button
                key={s.wr}
                type="button"
                role="radio"
                aria-checked={spec.wr === s.wr}
                aria-disabled={!allowed}
                disabled={!allowed}
                onClick={() => chooseSize(s.wr)}
                className={cn(card(spec.wr === s.wr, !allowed), "flex-col items-start gap-1", covering?.has(s.wr) && allowed && "ring-2 ring-accent/35")}
                data-size={s.wr}
              >
                <span className="flex w-full items-center gap-2">
                  <span className="font-display text-lg font-bold wdth-wide">{s.wr.replace("-", "")}</span>
                  {hot ? badge : null}
                  {product?.status === "tbc" ? tbcBadge : null}
                </span>
                <span className="annot tabular text-primary-ink">{range(s.min, s.max, locale)} GHz</span>
                <span className="annot text-muted">{allowed ? typical : t("catalog.sizeOff")}</span>
              </button>
            );
          })}
        </div>
        {spec.type === "transition" ? (
          <div className="grid gap-2">
            <p className="field-label">{t("size.second")}</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("size.second")}>
              {transitionPartners(spec.wr).map((w) => (
                <button key={w} type="button" role="radio" aria-checked={spec.wr2 === w} onClick={() => chooseSize2(w)} className={pill(spec.wr2 === w)} data-size2={w}>
                  {spec.wr.replace("-", "")} → {w.replace("-", "")}
                  {catalogProduct("transition", spec.wr, undefined, w)?.status === "tbc" ? <span className="ml-1.5 text-[0.6875rem] font-semibold uppercase" data-tbc>· {t("catalog.tbc")}</span> : null}
                </button>
              ))}
            </div>
            <p className="annot text-muted">{t("size.secondHint")}</p>
          </div>
        ) : null}
      </>
    ),
    flange1: flangeList(1),
    flange2: size2 ? (
      flangeList(2)
    ) : (
      <>
        <label className={cn(card(same), "cursor-pointer")}>
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-[var(--c-accent)]"
            checked={same}
            onChange={(e) => {
              setSame(e.target.checked);
              if (e.target.checked) patch({ f2: spec.f1 });
            }}
            data-same-flange
          />
          <span className="grid gap-0.5">
            <span className="font-semibold leading-tight">{t("flange.same")}</span>
            <span className="font-mono text-[0.8125rem] text-primary-ink">{f1Name}</span>
          </span>
        </label>
        {same ? null : flangeList(2)}
      </>
    ),
    length: (
      <>
        {geo === "length" ? (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("length.label")}>
              {lengths.map((p) => (
                <button key={p} type="button" aria-pressed={!isFree && spec.length === p} onClick={() => (setFreeLength(false), patch({ length: p }))} className={pill(!isFree && spec.length === p)} data-length={p}>
                  {p} mm
                </button>
              ))}
              <button type="button" aria-pressed={isFree} onClick={() => setFreeLength(true)} className={pill(isFree)} data-length="other">
                {t("length.other")}
              </button>
            </div>
            {flex ? <p className="annot text-muted" data-length-note>{t("length.stdNote")}</p> : null}
            {isFree ? (
              <>
                <input
                  type="range"
                  min={lengthRange.min}
                  max={lengthRange.max}
                  step={lengthRange.max > 600 ? 10 : 1}
                  value={spec.length ?? 600}
                  onChange={(e) => patch({ length: Number(e.target.value) })}
                  aria-label={t("length.label")}
                  className="w-full accent-[var(--c-accent)]"
                />
                <div className="max-w-xs">{numberField("length", t("length.label"), lengthRange)}</div>
                <p className="text-sm text-primary-ink">{t("length.outStd")}</p>
              </>
            ) : null}
          </>
        ) : null}
        {geo === "bend" ? (
          <>
            <div className="grid gap-2">
              <p className="field-label">{t("length.angle")}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t("length.angle")}>
                {BEND_ANGLES.map((a) => (
                  <button key={a} type="button" aria-pressed={spec.angle === a} onClick={() => patch({ angle: a })} className={pill(spec.angle === a)}>
                    {a}°
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {numberField("leg1", t("length.leg1"), LIMITS.leg)}
              {numberField("leg2", t("length.leg2"), LIMITS.leg)}
            </div>
            <p className="annot text-muted">{t("length.radiusNote")}</p>
            {spec.plane === "H" ? <p className="text-sm text-primary-ink" data-nota-piano-h>{t("length.offsetHNote")}</p> : null}
          </>
        ) : null}
        {geo === "twist" ? (
          <>
            <div className="grid gap-2">
              <p className="field-label">{t("length.rotation")}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label={t("length.rotation")}>
                {TWIST_ROTATIONS.map((a) => (
                  <button key={a} type="button" aria-pressed={spec.rotation === a} onClick={() => patch({ rotation: a })} className={pill(spec.rotation === a)}>
                    {a}°
                  </button>
                ))}
                {(["cw", "ccw"] as const).map((d) => (
                  <button key={d} type="button" aria-pressed={spec.direction === d} onClick={() => patch({ direction: d })} className={pill(spec.direction === d)}>
                    {t(`length.${d}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className="max-w-xs">{numberField("length", t("length.label"), LIMITS.rigidLength)}</div>
          </>
        ) : null}
        {geo === "offset" ? (
          <>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("length.plane")}>
              {(["E", "H"] as const).map((pl) => (
                <button key={pl} type="button" role="radio" aria-checked={spec.plane === pl} onClick={() => patch({ plane: pl })} className={pill(spec.plane === pl)}>
                  {t(`length.plane${pl}`)}
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {numberField("offset", t("length.offset"), LIMITS.offset)}
              {numberField("length", t("length.label"), LIMITS.rigidLength)}
            </div>
            {(spec.length ?? 0) < (spec.offset ?? 0) * 1.5 ? <p className="field-error">{t("length.offsetTooShort")}</p> : null}
            <p className="text-sm text-primary-ink" data-nota-piano-h>{t("length.offsetHNote")}</p>
          </>
        ) : null}
      </>
    ),
    material: (
      <div role="radiogroup" aria-label={t("steps.material")} className="grid gap-2.5 sm:grid-cols-2">
        {MATERIALI.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={material === m} onClick={() => chooseMaterial(m)} className={cn(card(material === m), "gap-3")} data-material={m}>
            <span aria-hidden="true" className="size-9 shrink-0 rounded-full border border-line-strong shadow-inner" style={{ background: MATERIAL_SWATCH[m] }} />
            <span className="grid min-w-0 gap-0.5">
              <span className="font-semibold leading-tight">{t(`material.${m}.name`)}</span>
              <span className="text-xs text-muted">{t(`material.${m}.note`)}</span>
            </span>
            {dot(material === m)}
          </button>
        ))}
      </div>
    ),
    finish: (
      <>
        {materialeFisso(spec.type) ? <p className="annot text-muted" data-material-fixed>{t("material.fixed")}</p> : null}
        {(["in", "out"] as const).map((zone) => {
          const value = zone === "in" ? finIn : spec.finish;
          // dentro: i trattamenti ammessi, più la verniciatura bloccata (per spiegare che dentro non si fa)
          const shown = TREATMENT_LIST.filter((f) => (zone === "in" ? inList.includes(f) || (f === "painted" && outList.includes("painted") && outList.length > 1) : outList.includes(f)));
          return (
            <fieldset key={zone} className="grid gap-2.5" data-finish-zone={zone}>
              <legend className="mb-1 grid gap-0.5">
                <span className="font-semibold">
                  <span className="mr-2 font-mono text-xs text-primary-ink">{zone === "in" ? "A" : "B"}</span>
                  {t(zone === "in" ? "finish.inside" : "finish.outside")}
                </span>
                <span className="text-xs text-muted">{t(zone === "in" ? "finish.insideHint" : "finish.outsideHint")}</span>
              </legend>
              <div role="radiogroup" aria-label={t(zone === "in" ? "finish.inside" : "finish.outside")} className="grid gap-2 sm:grid-cols-2">
                {shown.map((f) => {
                  const blocked = zone === "in" && f === "painted";
                  return (
                    <button
                      key={f}
                      type="button"
                      role="radio"
                      aria-checked={value === f}
                      aria-disabled={blocked || undefined}
                      disabled={blocked}
                      title={blocked ? t("finish.paintNo") : undefined}
                      onClick={() => chooseFinish(zone, f)}
                      className={cn(card(value === f, blocked), "gap-3 p-3")}
                      data-finish={f}
                    >
                      <span aria-hidden="true" className="size-8 shrink-0 rounded-full border border-line-strong shadow-inner" style={{ background: SWATCH[f] }} />
                      <span className="grid min-w-0 gap-0.5">
                        <span className="font-semibold leading-tight">{t(`finish.${f}.name`)}</span>
                        <span className="text-xs text-muted">{blocked ? t("finish.paintNo") : t(`finish.${f}.note`)}</span>
                      </span>
                      {dot(value === f)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
        {spec.finish === "painted" ? (
          <p className="border-l-2 border-accent bg-surface-2 px-3 py-2 text-sm" role="note" data-paint-rule>
            {t("finish.paintRule")}
          </p>
        ) : null}
        {spec.type === "twistable" ? <p className="annot text-muted" data-finish-only>{t("finish.onlySilver")}</p> : null}
        {spec.type === "straight" ? <p className="annot text-muted" data-finish-only>{t("finish.straightOut")}</p> : null}
        {material === "al" ? <p className="annot text-muted">{t("finish.alNote")}</p> : null}
        {spec.finish === "other" || finIn === "other" ? <p className="annot text-primary-ink">{t("finish.otherNote")}</p> : null}
        {flex ? (
          <div className="grid gap-2">
            <p className="field-label">{t("finish.jacket")}</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("finish.jacket")}>
              <button type="button" role="radio" aria-checked={!spec.jacket} onClick={() => patch({ jacket: 0 })} className={pill(!spec.jacket)} data-jacket="off">
                {t("finish.jacketOff")}
              </button>
              <button type="button" role="radio" aria-checked={Boolean(spec.jacket)} onClick={() => patch({ jacket: 1 })} className={pill(Boolean(spec.jacket))} data-jacket="on">
                {t("finish.jacketOn")}
              </button>
            </div>
          </div>
        ) : null}
      </>
    ),
    final: (
      <>
        <div className="field">
          <label htmlFor={`${uid}-qty`} className="field-label">
            {t("final.qty")}
          </label>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setQty(Math.max(1, qty - 1)), setAdded(false))} aria-label={t("final.less")} disabled={qty <= 1}>
              <Minus aria-hidden="true" className="size-4" strokeWidth={2} />
            </button>
            <input id={`${uid}-qty`} type="number" inputMode="numeric" min={1} max={100000} className="input w-28 text-center tabular" value={qty} onChange={(e) => (setQty(Math.max(1, Math.floor(Number(e.target.value)) || 1)), setAdded(false))} data-field="qty" />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setQty(qty + 1), setAdded(false))} aria-label={t("final.more")}>
              <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            </button>
            <span className="text-sm text-muted">{t("final.pieces")}</span>
          </div>
        </div>
        <div className="field">
          <p className="field-label" id={`${uid}-files`}>
            {t("final.files")}
          </p>
          <label
            onDragOver={(e) => (e.preventDefault(), setDragging(true))}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn("flex cursor-pointer flex-col items-center gap-2 border border-dashed p-5 text-center text-sm transition-colors", dragging ? "border-accent bg-[color-mix(in_srgb,var(--c-accent)_8%,var(--c-surface))]" : "border-line-strong bg-surface hover:border-accent")}
          >
            <Upload aria-hidden="true" className="size-5 text-accent" strokeWidth={1.75} />
            <span className="font-medium">{t("final.drop")}</span>
            <span className="text-xs text-muted">{t("final.filesHint", { size: formatBytes(MAX_FILE_BYTES, locale) })}</span>
            <input type="file" multiple accept={ACCEPTED_EXTENSIONS.join(",")} className="sr-only" aria-labelledby={`${uid}-files`} onChange={(e) => (e.target.files && addFiles(e.target.files), (e.target.value = ""))} data-field="files" />
          </label>
          {files.length ? (
            <ul className="grid gap-1.5">
              {files.map((f) => (
                <li key={`${f.name}-${f.size}`} className="flex items-center gap-2 border border-line bg-surface px-3 py-2 text-sm">
                  <Check aria-hidden="true" className="size-4 shrink-0 text-ok" strokeWidth={2} />
                  <span className="min-w-0 truncate">{f.name}</span>
                  <span className="ml-auto shrink-0 text-xs text-muted">{formatBytes(f.size, locale)}</span>
                  <button type="button" onClick={() => setFiles(files.filter((x) => x !== f))} aria-label={t("final.remove", { name: f.name })} className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-surface-2">
                    <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {fileErrors.map((e) => (
            <p key={e} role="alert" className="field-error">
              {e}
            </p>
          ))}
        </div>
        <div className="field">
          <label htmlFor={`${uid}-notes`} className="field-label">
            {t("final.notes")}
          </label>
          <textarea id={`${uid}-notes`} rows={3} className="input resize-y" value={notes} onChange={(e) => (setNotes(e.target.value), setAdded(false))} placeholder={t("final.notesPlaceholder")} maxLength={3000} />
        </div>
        {added ? (
          <div className="grid gap-3 border border-ok bg-[color-mix(in_srgb,var(--c-ok)_8%,var(--c-surface))] p-4" role="status" data-added>
            <p className="flex items-center gap-2 font-semibold">
              <Check aria-hidden="true" className="size-5 text-ok" strokeWidth={2} />
              {t("final.added")}
            </p>
            <div className="flex flex-wrap gap-2">
              <NextLink href={requestPath} className="btn btn-primary">
                {t("final.goRequest")}
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </NextLink>
              <button type="button" className="btn btn-ghost" onClick={again}>
                <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {t("final.another")}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-2">
            {/* azione principale del configuratore: grande, piena, sempre l'ultima cosa del percorso */}
            <button type="button" className="btn btn-primary min-h-14 w-full text-base shadow-[0_16px_36px_-18px_var(--c-accent)]" onClick={async () => { if (await add()) router.push(requestPath); }} disabled={!allOk} data-continue-request>
              {t("final.continue")}
              <ArrowRight aria-hidden="true" className="size-5" strokeWidth={2} />
            </button>
            <button type="button" className="btn btn-ghost w-full" onClick={add} disabled={!allOk} data-add-premium>
              <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t("final.add")}
            </button>
          </div>
        )}
        <p className="text-center text-sm text-muted">{t("final.noPrice")}</p>
      </>
    ),
  };

  /** riga del riepilogo per ogni passo (lunghezze e angoli sono i valori richiesti dal cliente) */
  const lengthText =
    geo === "length"
      ? `${mm(spec.length ?? 0)} mm`
      : geo === "bend"
        ? `${mm(spec.angle ?? 90)}° · L1 ${mm(spec.leg1 ?? 0)} · L2 ${mm(spec.leg2 ?? 0)} mm`
        : geo === "twist"
          ? `${mm(spec.rotation ?? 90)}° · ${mm(spec.length ?? 0)} mm`
          : `X ${mm(spec.offset ?? 0)} · ${mm(spec.length ?? 0)} mm`;
  const summary: Record<StepId, string> = {
    item: acc === "castbend" ? `${cast.wr.replace("-", "")} · ${t(`length.plane${cast.plane}`)} · ${t("acc.onRequest")}` : `${code} · ${(accWr ?? "").replace("-", "")} · ${accFlangeName}`,
    type: acc ? t(`acc.${acc}.name`) : t(`types.${tile}.name`),
    size: size2 ? `${size.wr.replace("-", "")} → ${size2.wr.replace("-", "")}` : `${size.wr.replace("-", "")} · ${size.iec} · ${range(size.min, size.max, locale)} GHz`,
    flange1: f1Name,
    flange2: f2Name,
    length: lengthText,
    material: t(`material.${material}.name`),
    finish: `${t("finish.inside")}: ${t(`finish.${finIn}.name`)} · ${t("finish.outside")}: ${t(`finish.${spec.finish}.name`)}${flex && spec.jacket ? ` · ${t("finish.jacketOn")}` : ""}`,
    final: `${qty} ${t("final.pieces")}${files.length ? ` · ${t("final.attached", { n: files.length })}` : ""}`,
  };
  const question = id === "item" ? t(`q.item_${acc ?? "cover"}`) : id === "length" && geo !== "length" ? t(`q.length_${geo}`) : t(`q.${id}`);

  /* ---------------------------------------------------------- datasheet */
  const downloadSheet = async () => {
    setSheetState("busy");
    try {
      const [{ datasheetPdf }, { sheetData, sheetNumber }, { renderSheetView }, { downloadBytes }] = await Promise.all([import("@/lib/datasheet"), import("@/lib/datasheet-fields"), import("@/lib/part3d"), import("@/lib/pdf")]);
      const op = COMPANY.operationalAddress;
      const two = hasFlange2(spec.type);
      // flange con la sigla ufficiale, sempre separate (anche se uguali)
      const data = sheetData({ spec, code, f1: f1Name, f2: two ? f2Name : null, qty });
      let view = null;
      try {
        // la vista 3D occupa lo spazio lasciato libero dalle tabelle (A4: 527 pt di larghezza utile)
        const rows = Math.max(data.config.length, data.tech.length + data.tech.filter((r) => r.value.length > 30).length * 0.5);
        const viewPt = Math.max(240, Math.min(380, 600 - 40 - rows * 20));
        view = await renderSheetView(spec, 2400, Math.round((2400 * viewPt) / 527));
      } catch {
        // senza WebGL il datasheet esce lo stesso, senza la vista 3D
      }
      const now = new Date();
      const bytes = await datasheetPdf({
        code,
        data,
        number: sheetNumber(now),
        date: drawingDate("it", now),
        flangeLabels: [`FLANGIA 1 / FLANGE 1 · ${f1Name}`, two ? `FLANGIA 2 / FLANGE 2 · ${f2Name}` : null],
        view,
        quoteNote: quoteNota,
        company: {
          legalName: COMPANY.legalName,
          site: COMPANY_SITE,
          vat: COMPANY.vatFull,
          address: `Sede operativa: ${op.street} · ${op.postalCode} ${op.city} (${op.province}) · Italia`,
          contact: `${COMPANY.email} · ${COMPANY.phones.map((p) => p.number).join(" · ")}`,
        },
      });
      downloadBytes(bytes, `${code.replace(/[^A-Za-z0-9._-]+/g, "_")}.pdf`, "application/pdf");
      setSheetState("idle");
      track("config_download", { format: "datasheet", type: spec.type });
    } catch {
      setSheetState("error");
    }
  };

  return (
    <div ref={root} className="scroll-mt-24" data-premium-configurator data-step={id} data-type={spec.type}>
      {/* ------------------------------------------------------------ 7 passi */}
      <ol className="relative flex gap-px overflow-x-auto rounded-t-[4px] border border-line bg-line [scrollbar-width:none]" aria-label={t("stepsLabel")}>
        {steps.map((s, i) => {
          const done = i < step && stepOk[s];
          const open = i <= reached;
          return (
            <li key={s} className="min-w-fit flex-1">
              <button
                type="button"
                onClick={() => open && go(i)}
                disabled={!open}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex h-full w-full items-center gap-2.5 px-3 py-3 text-left text-sm transition-colors lg:px-4",
                  i === step ? "bg-[color-mix(in_srgb,var(--c-accent)_10%,var(--c-surface))] font-semibold" : "bg-surface",
                  open ? "hover:bg-surface-2" : "cursor-not-allowed text-muted",
                )}
                data-step-tab={s}
              >
                <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full border font-mono text-xs", done ? "border-accent bg-accent text-on-accent" : i === step ? "border-accent text-accent" : "border-line-strong text-muted")}>
                  {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className="whitespace-nowrap max-lg:sr-only">{t(`steps.${s}`)}</span>
                {i === step ? <span aria-hidden="true" className="whitespace-nowrap lg:hidden">{t(`steps.${s}`)}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
      {/* avanzamento: una riga che si allunga a ogni passo (solo transform) */}
      <div className="mb-6 h-[3px] overflow-hidden rounded-b-[4px] bg-line" aria-hidden="true">
        <div className="h-full origin-left bg-gradient-to-r from-copper to-accent transition-transform duration-500 ease-[var(--ease-out-quart)]" style={{ transform: `scaleX(${(step + 1) / steps.length})` }} data-step-progress />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
        {/* ------------------------------------------------- 3D e riepilogo */}
        {/* su telefono il 3D resta fisso sotto la testata mentre si scelgono le opzioni; il riepilogo va in fondo */}
        <div className="grid min-w-0 gap-4 max-lg:contents lg:sticky lg:top-24">
          {/* 3D sempre acceso: modello generico, senza quote, per ogni prodotto e ogni flangia */}
          <Stage3D spec={stageSpec} labels={labels} focus={acc ? "all" : focus} code={code} accessory={accessory} api={stage} className="w-full max-lg:sticky max-lg:top-[4.25rem] max-lg:z-20 max-lg:h-[40svh] max-lg:min-h-56 max-lg:shadow-[0_10px_24px_var(--c-shadow)] lg:h-[min(62vh,40rem)]" />
          <section aria-label={t("summary.title")} className={cn("relative rounded-[4px] border bg-surface p-4 max-lg:order-last sm:p-5", allOk && step === steps.length - 1 ? "border-accent/60" : "border-line")} data-summary-box>
            <span aria-hidden="true" className="absolute -top-px left-0 h-0.5 w-14 bg-copper" />
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="annot uppercase tracking-[0.14em] text-muted">{t("summary.title")}</h2>
                <p className="mt-1 break-words font-mono text-sm font-medium leading-snug sm:text-base" data-part-code>
                  {code}
                </p>
              </div>
              {acc ? null : (
                <button type="button" className="btn btn-primary btn-sm" onClick={downloadSheet} disabled={!allOk || sheetState === "busy"} aria-busy={sheetState === "busy"} data-datasheet>
                  <FileDown aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  {sheetState === "busy" ? t("sheet.preparing") : t("sheet.button")}
                </button>
              )}
              <button type="button" className={cn("btn btn-ghost btn-sm", acc && "hidden")} onClick={copyLink} data-copy-link>
                {copied ? <Check aria-hidden="true" className="size-4" strokeWidth={2} /> : <Link2 aria-hidden="true" className="size-4" strokeWidth={1.75} />}
                {copied ? t("summary.copied") : t("summary.copyLink")}
              </button>
            </div>
            {sheetState === "error" ? (
              <p role="alert" className="field-error mt-2">
                {t("sheet.error")}
              </p>
            ) : null}
            {acc === "castbend" ? <p className="mt-3 text-sm text-primary-ink">{t("acc.castNo3d")}</p> : null}
            <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {steps.map((s, i) => (
                <div key={s} className="flex min-w-0 gap-3">
                  <dt className="w-24 shrink-0 text-muted">{t(`steps.${s}`)}</dt>
                  {/* data-summary="length": l'unica riga con misure, e sono quelle richieste dal cliente */}
                  <dd data-summary={s} className={cn("min-w-0 break-words", (s === "flange1" || s === "flange2") && "font-mono text-[0.8125rem]", i > reached && "text-muted")}>{i > reached ? "—" : summary[s]}</dd>
                </div>
              ))}
            </dl>
            <p className="annot mt-4 border-t border-line pt-3 text-muted" data-quote-nota>
              {quoteNota}
            </p>
          </section>
        </div>

        {/* ------------------------------------------------- passo corrente */}
        <div className="grid min-w-0 scroll-mt-24 content-start gap-5 rounded-[4px] border border-line bg-surface p-5 sm:p-6" data-step-panel={id}>
          <header className="grid gap-2">
            <p className="annot flex items-center gap-2 uppercase tracking-[0.16em] text-copper-ink">
              <span aria-hidden="true" className="h-px w-6 bg-current" />
              {t("stepOf", { n: step + 1, total: steps.length })}
            </p>
            <h2 className="text-display-s font-bold outline-none" tabIndex={-1} data-step-title>
              {question}
            </h2>
            <p className="text-sm text-muted">{t(`hint.${id}`)}</p>
          </header>
          <div className="grid min-w-0 gap-4">{body[id]}</div>
          <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex items-center justify-between gap-3 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur-sm sm:-mx-6 sm:-mb-6 sm:px-6" data-step-nav>
            <button type="button" className="btn btn-ghost" onClick={() => go(step - 1)} disabled={step === 0} data-prev>
              <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t("back")}
            </button>
            {step < steps.length - 1 ? (
              <button type="button" className="btn btn-primary" onClick={() => go(step + 1)} disabled={!stepOk[id]} data-next>
                {t("next")}
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
