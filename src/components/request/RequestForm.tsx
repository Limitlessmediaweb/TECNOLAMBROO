"use client";

import { useEffect, useId, useMemo, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, FileText, LoaderCircle, Minus, Paperclip, Pencil, Plus, Trash2, X } from "lucide-react";
import { splitTag, useClientLocale, useT } from "@/lib/client-i18n";
import { PASSO_DATI, clearDraft, clearRequest, loadDraft, removeItem, saveDraft, updateItem, useRequestItems, type CustomerDraft, type RequestItem } from "@/lib/request";
import { clearItemFiles, deleteItemFiles, loadItemFiles } from "@/lib/request-files";
import { ACCEPTED_EXTENSIONS, MAX_FILE_BYTES, formatBytes, isAcceptedFile, saveSent, submitQuote, type SubmitReason } from "@/lib/quote";
import { EMAIL_RE } from "@/lib/quote-schema";
import { fileSafe, specValid } from "@/lib/part";
import { drawingDate, drawingSvg } from "@/lib/drawing";
import { OTHER_FLANGE } from "@/data/flanges";
import { COMPANY } from "@/data/site";
import { EU, countries, countryCode } from "@/data/countries";
import { requestMeta, track } from "@/lib/analytics";
import { useDrawingLabels } from "@/components/configurator/Configurator";
import { CustomPartForm } from "./CustomPartForm";
import { cn } from "@/lib/cn";
import { intlLocale, isLocale } from "@/i18n/locales";

type Field = "company" | "name" | "email" | "country" | "privacy";
const EMPTY: CustomerDraft = { company: "", name: "", email: "", phone: "", country: "", vat: "" };

/** Tempo passato dall'apertura della pagina (controllo anti-spam del server). */
const millisDa = (inizio: number) => Date.now() - inizio;
const CAMPI: Field[] = ["company", "name", "email", "country", "privacy"];

/**
 * "La tua richiesta" in due passi (23/12/2026):
 *   1) pezzi (quantità, note), pezzi su disegno con i file, file generali;
 *   2) «I tuoi dati» (indirizzo …#dati): riepilogo dei pezzi con «Modifica», dati del cliente e invio.
 * Chi arriva dal configuratore o da una scheda con un pezzo già scelto atterra direttamente sul passo 2.
 * I due passi restano montati (cambia solo `hidden`): file e testi non si perdono passando dall'uno all'altro.
 * Riepilogo fisso a destra su desktop, pulsante fisso in basso su mobile. I dati restano nel browser finché
 * l'invio non riesce.
 */
export function RequestForm({ privacyHref, sentPath, shopPath, aside }: { privacyHref: string; sentPath: string; shopPath: string; aside?: ReactNode }) {
  const t = useT("request");
  const tc = useT("configurator");
  const locale = useClientLocale();
  const router = useRouter();
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const labels = useDrawingLabels();
  const items = useRequestItems();
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const openedAt = useRef(0);

  const [customer, setCustomer] = useState<CustomerDraft>(EMPTY);
  const [privacy, setPrivacy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [itemFiles, setItemFiles] = useState<Record<string, File[]>>({});
  const [submitted, setSubmitted] = useState(false);
  // passo scelto ("dati" = …#dati) e controllo dei pezzi già fatto (mostra gli errori del passo 1)
  const [wantData, setWantData] = useState(false);
  const [checkedItems, setCheckedItems] = useState(false);
  // dove portare lo sguardo dopo un cambio di passo: in cima al modulo, col fuoco sul primo campo da compilare
  const [arrival, setArrival] = useState<"items" | "data" | null>(null);
  const [status, setStatus] = useState<"idle" | "preparing" | "uploading" | "sending" | "error">("idle");
  const [reason, setReason] = useState<SubmitReason | null>(null);
  const [dragging, setDragging] = useState(false);

  // Bozza dei dati del cliente: non si perde se l'invio fallisce o la pagina si ricarica
  useEffect(() => {
    openedAt.current = Date.now();
    const timer = window.setTimeout(() => {
      const d = loadDraft();
      if (d) setCustomer({ ...EMPTY, ...d });
    }, 0);
    track("request_view", { items: items.length });
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // il passo segue l'indirizzo: …#dati apre «I tuoi dati», il tasto Indietro del browser torna ai pezzi
  useEffect(() => {
    const sync = () => setWantData(window.location.hash === PASSO_DATI);
    const timer = window.setTimeout(() => {
      sync();
      if (window.location.hash === PASSO_DATI) setArrival("data");
    }, 0);
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  // barra Invia fissa in basso (telefono): il pulsante WhatsApp si nasconde
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.fixedBar = "request";
    return () => {
      if (el.dataset.fixedBar === "request") delete el.dataset.fixedBar;
    };
  }, []);

  // file dei pezzi su disegno (salvati nel browser)
  const customIds = items.map((i) => i.id).join(",");
  useEffect(() => {
    let cancelled = false;
    Promise.all(customIds.split(",").filter(Boolean).map(async (itemId) => [itemId, await loadItemFiles(itemId)] as const)).then((pairs) => {
      if (!cancelled) setItemFiles(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [customIds]);

  const countryList = useMemo(() => countries(locale), [locale]);
  const code = countryCode(customer.country, locale);
  const euVat = code !== undefined && code !== "IT" && EU.has(code);

  const setC = (k: keyof CustomerDraft, v: string) => {
    const next = { ...customer, [k]: v };
    setCustomer(next);
    saveDraft(next);
  };

  /* ------------------------------------------------------------ validazione */
  const errors: Partial<Record<Field | "items", string>> = {};
  // si può inviare anche solo con dei file (diventano una richiesta su disegno)
  const canSend = items.length > 0 || files.length > 0;
  if (!canSend) errors.items = t("errors.itemsOrFiles");
  const itemErrors: Record<string, string> = {};
  for (const i of items) {
    if (!Number.isInteger(i.qty) || i.qty < 1) itemErrors[i.id] = t("errors.quantity", { code: i.code });
    else if (i.kind === "custom" && i.notes.trim().length < 5) itemErrors[i.id] = t("errors.customNotes");
  }
  if (customer.company.trim().length < 2) errors.company = t("errors.company");
  if (customer.name.trim().length < 2) errors.name = t("errors.name");
  if (!EMAIL_RE.test(customer.email.trim())) errors.email = t("errors.email");
  if (customer.country.trim().length < 2) errors.country = t("errors.country");
  if (!privacy) errors.privacy = t("errors.privacy");
  const errorCount = Object.keys(errors).length + Object.keys(itemErrors).length;
  const shown = (f: Field) => (submitted ? errors[f] : undefined);
  const pieces = items.reduce((s, i) => s + (i.qty > 0 ? i.qty : 0), 0);
  const itemsOk = canSend && Object.keys(itemErrors).length === 0;
  const showItemErrors = submitted || checkedItems;
  // al passo 2 si sta solo con dei pezzi (o dei file) in ordine: altrimenti si resta sui pezzi
  const step: "items" | "data" = wantData && itemsOk ? "data" : "items";
  const allFiles = files.length + items.reduce((n, i) => n + (itemFiles[i.id]?.length ?? 0), 0);

  // …#dati aperto senza pezzi in ordine: si torna davvero al passo 1 (indirizzo compreso). Senza questo il modulo
  // salterebbe da solo ai dati mentre si sta ancora completando la descrizione di un pezzo.
  useEffect(() => {
    if (!wantData || itemsOk) return;
    const timer = window.setTimeout(() => {
      if (window.location.hash === PASSO_DATI) window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setWantData(false);
      setArrival(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [wantData, itemsOk]);

  // dopo un cambio di passo: in cima al modulo e fuoco sul primo campo vuoto (preventScroll: niente salti)
  useEffect(() => {
    if (!arrival || arrival !== step) return;
    const form = formRef.current;
    if (!form) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    form.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    if (arrival === "data") {
      const first = CAMPI.slice(0, 4).find((f) => !customer[f as keyof CustomerDraft].trim()) ?? "company";
      form.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus({ preventScroll: true });
    } else {
      form.querySelector<HTMLElement>("[data-step-title=items]")?.focus({ preventScroll: true });
    }
    setArrival(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrival, step]);

  const goData = () => {
    setCheckedItems(true);
    if (!itemsOk) {
      summaryRef.current?.focus();
      return;
    }
    if (window.location.hash !== PASSO_DATI) window.history.pushState(null, "", PASSO_DATI);
    setWantData(true);
    setArrival("data");
    track("request_step", { step: "data", items: items.length });
  };
  const goItems = () => {
    if (window.location.hash === PASSO_DATI) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setWantData(false);
    setArrival("items");
  };

  /* ------------------------------------------------------------------ file */
  const addFiles = (list: FileList | File[]) => {
    const errs: string[] = [];
    const ok: File[] = [];
    for (const f of Array.from(list)) {
      if (!isAcceptedFile(f)) errs.push(t("fileType", { name: f.name }));
      else if (f.size > MAX_FILE_BYTES) errs.push(t("fileSize", { name: f.name }));
      else ok.push(f);
    }
    if (ok.length) track("quote_3d_upload", { source: "request", files: ok.length });
    setFiles((prev) => [...prev, ...ok.filter((f) => !prev.some((p) => p.name === f.name && p.size === f.size))].slice(0, 20));
    setFileErrors(errs);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  };
  const remove = (i: RequestItem) => {
    removeItem(i.id);
    void deleteItemFiles(i.id);
  };

  /* ------------------------------------------------------------------ invio */
  /** Disegno PDF e modello GLB di ogni pezzo con una geometria completa (non i pezzi su disegno). */
  const generated = async (): Promise<{ drawings: File[]; models: File[] }> => {
    const drawings: File[] = [];
    const models: File[] = [];
    const parts = items.filter((i) => i.spec && "type" in i.spec && i.spec.type !== "custom" && specValid(i.spec));
    if (!parts.length) return { drawings, models };
    const [{ drawingPdf }, { exportGlb }] = await Promise.all([import("@/lib/pdf"), import("@/lib/part3d")]);
    for (const i of parts) {
      const s = i.spec!;
      const name = fileSafe(i.code);
      const fl = (x?: string | null) => (x === OTHER_FLANGE ? tc("flangeOther") : (x ?? null));
      try {
        const svg = drawingSvg({ spec: s, flangeA: fl(s.f1), flangeB: fl(s.f2), code: i.code, locale, labels, palette: "print", date: drawingDate(locale) });
        const bytes = await drawingPdf(svg, { code: i.code, title: `${tc(`types.${s.type}.name`)} – ${i.code}` }, 2);
        drawings.push(new File([bytes as BlobPart], `${name}.pdf`, { type: "application/pdf" }));
      } catch {
        // Il disegno generato è un aiuto: se il browser non riesce a produrlo, la richiesta parte lo stesso.
      }
      try {
        models.push(new File([await exportGlb(s)], `${name}.glb`, { type: "model/gltf-binary" }));
      } catch {
        // idem per il modello 3D
      }
    }
    return { drawings, models };
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const honeypot = String(new FormData(e.currentTarget).get("website") ?? "");
    // Invio dalla tastiera mentre si è ancora sui pezzi: vale come «Continua»
    if (step === "items") {
      goData();
      return;
    }
    setSubmitted(true);
    if (errorCount) {
      // fuoco sul primo campo da correggere (il riepilogo degli errori viene letto perché è role="alert")
      const first = CAMPI.find((f) => errors[f]);
      const el = first ? formRef.current?.querySelector<HTMLInputElement>(first === "privacy" ? "[data-privacy]" : `[name="${first}"]`) : null;
      if (el) el.focus();
      else summaryRef.current?.focus();
      return;
    }
    setStatus("preparing");
    setReason(null);
    const { drawings, models } = await generated();
    const customFiles = items.flatMap((i) => itemFiles[i.id] ?? []);
    const country = code ? (countryList.find((c) => c.code === code)?.name ?? customer.country) : customer.country;
    const result = await submitQuote(
      {
        source: "request",
        locale: isLocale(locale) ? locale : "it",
        items: (items.length ? items : [{ id: "files", kind: "custom" as const, code: tc("customRef"), qty: 1, notes: "", detail: undefined, spec: undefined }]).map((i) => ({
          kind: i.kind,
          code: i.code,
          qty: i.qty,
          notes: i.notes,
          detail: i.detail,
          spec: i.spec ? { ...i.spec } : undefined,
          files: itemFiles[i.id]?.map((f) => f.name),
        })),
        customer: { ...customer, country, countryCode: code, phone: customer.phone || undefined, vat: customer.vat || undefined },
        privacy,
        meta: requestMeta(),
        elapsedMs: millisDa(openedAt.current),
        website: honeypot,
      },
      { files: [...files, ...customFiles], drawings, models },
      (s) => setStatus(s),
    );
    if (result.ok) {
      track("quote_submit_success", { source: "request", items: items.length, files: files.length + customFiles.length });
      saveSent({
        number: result.number,
        date: new Date().toLocaleDateString(intlLocale(locale)),
        locale: isLocale(locale) ? locale : "it",
        customer: { name: customer.name, company: customer.company, email: customer.email },
        items: items.map((i) => ({ code: i.code, qty: i.qty, detail: i.detail })),
      });
      // solo ora si svuota la richiesta
      clearRequest();
      clearDraft();
      await clearItemFiles();
      router.push(sentPath);
      return;
    }
    track("quote_submit_error", { source: "request", reason: result.reason });
    setReason(result.reason);
    setStatus("error");
  };

  const busy = status === "preparing" || status === "sending" || status === "uploading";
  const req = (
    <>
      <span aria-hidden="true" className="text-accent">
        {" "}
        *
      </span>
      <span className="sr-only"> ({t("required")})</span>
    </>
  );
  const opt = <span className="font-normal text-muted"> ({t("optional")})</span>;
  const err = (f: Field) =>
    shown(f) ? (
      <p id={id(`${f}-error`)} className="field-error">
        {shown(f)}
      </p>
    ) : null;
  const text = (f: "company" | "name" | "email", auto: string, type = "text") => (
    <div className="field">
      <label htmlFor={id(f)} className="field-label">
        {t(f)}
        {req}
      </label>
      <input
        id={id(f)}
        name={f}
        type={type}
        autoComplete={auto}
        className="input"
        value={customer[f]}
        onChange={(e) => setC(f, e.target.value)}
        aria-invalid={shown(f) ? true : undefined}
        aria-describedby={shown(f) ? id(`${f}-error`) : undefined}
        required
      />
      {err(f)}
    </div>
  );
  const submitLabel = busy ? (
    <>
      <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={1.75} />
      {status === "preparing" ? t("preparing") : status === "uploading" ? t("uploading") : t("sending")}
    </>
  ) : (
    <>
      {t("submit")}
      <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </>
  );
  const continueLabel = (
    <>
      {t("continue")}
      <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
    </>
  );
  const stepErrors = step === "items" ? (checkedItems || submitted ? Object.keys(itemErrors).length + (canSend ? 0 : 1) : 0) : submitted ? errorCount : 0;
  const sendError =
    status === "error" && reason
      ? (() => {
          const [before, mail, after] = splitTag(t("sendError", { reason: t(`reasons.${reason}`) }), "mail");
          return (
            <p role="alert" className="field-error text-base" data-send-error>
              {before}
              <a href={`mailto:${COMPANY.email}`} className="font-medium underline underline-offset-4">
                {mail || COMPANY.email}
              </a>
              {after}
            </p>
          );
        })()
      : null;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid scroll-mt-24 grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12" aria-label={t("title")} data-step={step}>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-10">
        {/* ----------------------------------------------------------- i due passi */}
        <ol className="grid grid-cols-2 gap-2 sm:gap-3" aria-label={t("stepsLabel")} data-steps>
          {(["items", "data"] as const).map((s, n) => {
            const current = step === s;
            const done = s === "items" && step === "data";
            const locked = s === "data" && !itemsOk;
            return (
              <li key={s}>
                <button
                  type="button"
                  onClick={s === "items" ? goItems : goData}
                  aria-current={current ? "step" : undefined}
                  aria-disabled={locked || undefined}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-2.5 border-t-2 px-1 pt-3 text-left text-sm font-semibold transition-colors sm:text-base",
                    current ? "border-accent text-fg" : done ? "border-ok text-fg hover:border-accent" : "border-line-strong text-muted hover:text-fg",
                  )}
                  data-step-tab={s}
                >
                  <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[0.8125rem] tabular", current ? "bg-accent text-on-accent" : done ? "bg-ok text-bg" : "border border-line-strong")}>
                    {done ? <Check className="size-4" strokeWidth={2.5} /> : n + 1}
                  </span>
                  <span className="min-w-0 leading-tight">{s === "items" ? t("stepItems") : t("customerTitle")}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <p ref={summaryRef} tabIndex={-1} role="alert" className={cn("field-error outline-none", !stepErrors && "sr-only")}>
          {stepErrors ? (stepErrors === 1 ? t("errorSummaryOne") : t("errorSummaryOther", { count: stepErrors })) : ""}
        </p>

        {/* =========================================================== PASSO 1: pezzi e file */}
        <div hidden={step !== "items"} className={step === "items" ? "grid grid-cols-[minmax(0,1fr)] content-start gap-14" : undefined} data-step-panel="items">
        {/* ----------------------------------------------------------- pezzi */}
        <section aria-labelledby={id("items")}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id={id("items")} tabIndex={-1} className="text-display-m font-bold outline-none" data-step-title="items">
              {t("itemsTitle")}
            </h2>
            <NextLink href={shopPath} className="btn btn-ghost btn-sm">
              <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t("addMore")}
            </NextLink>
          </div>

          {items.length === 0 ? (
            <div className="mt-6 grid justify-items-start gap-3 border border-dashed border-line-strong p-8">
              <p className="text-lead">{t("empty")}</p>
              <p className="text-muted">{t("emptyBody")}</p>
              <NextLink href={shopPath} className="btn btn-primary">
                {t("emptyCta")}
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </NextLink>
              {showItemErrors && errors.items ? <p className="field-error">{errors.items}</p> : null}
            </div>
          ) : (
            <ul className="mt-6 grid gap-4" data-request-items>
              {items.map((i) => (
                <li key={i.id} className={cn("grid gap-4 border bg-surface p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6", showItemErrors && itemErrors[i.id] ? "border-error" : "border-line")} data-request-item={i.kind}>
                  <div className="min-w-0">
                    <p className="break-words font-mono font-medium">{i.kind === "custom" ? t("customItem") : i.code}</p>
                    {i.detail ? <p className="mt-1 text-sm text-muted">{i.detail}</p> : null}
                    {itemFiles[i.id]?.length ? (
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <FileText aria-hidden="true" className="size-4 text-muted" strokeWidth={1.75} />
                        {itemFiles[i.id].map((f) => (
                          <span key={f.name} className="font-mono">
                            {f.name}
                          </span>
                        ))}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 sm:justify-end">
                    <button type="button" className="grid size-10 place-items-center rounded-full border border-line-strong hover:border-accent" aria-label={t("decrease", { code: i.code })} onClick={() => updateItem(i.id, { qty: Math.max(1, i.qty - 1) })}>
                      <Minus aria-hidden="true" className="size-4" strokeWidth={1.75} />
                    </button>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      className="input w-20 text-center tabular"
                      value={i.qty}
                      aria-label={t("quantityFor", { code: i.code })}
                      onChange={(e) => updateItem(i.id, { qty: Math.floor(Number(e.target.value)) || 0 })}
                      data-qty
                    />
                    <button type="button" className="grid size-10 place-items-center rounded-full border border-line-strong hover:border-accent" aria-label={t("increase", { code: i.code })} onClick={() => updateItem(i.id, { qty: i.qty + 1 })}>
                      <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
                    </button>
                    <button type="button" className="ml-2 grid size-10 place-items-center rounded-full text-muted hover:text-error" aria-label={t("remove", { code: i.code })} onClick={() => remove(i)}>
                      <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
                    </button>
                  </div>
                  <div className="field sm:col-span-2">
                    <label htmlFor={id(`notes-${i.id}`)} className="field-label">
                      {i.kind === "custom" ? t("customNotes") : t("notes")}
                      <span className="sr-only"> – {i.code}</span>
                    </label>
                    <textarea
                      id={id(`notes-${i.id}`)}
                      rows={2}
                      className="input resize-y"
                      placeholder={tc("notesPlaceholder")}
                      value={i.notes}
                      maxLength={3000}
                      onChange={(e) => updateItem(i.id, { notes: e.target.value })}
                      aria-invalid={showItemErrors && itemErrors[i.id] ? true : undefined}
                      data-notes
                    />
                    {showItemErrors && itemErrors[i.id] ? <p className="field-error">{itemErrors[i.id]}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-muted">{t("generatedNote")}</p>
        </section>

        {/* ----------------------------------------------------------- pezzo su disegno */}
        <section id="su-disegno" className="scroll-mt-28 border border-line bg-surface/60 p-5 sm:p-7" aria-labelledby={id("custom")}>
          <h2 id={id("custom")} className="text-display-s font-bold">
            {t("addCustom")}
          </h2>
          <p className="mb-5 mt-2 text-muted">{t("customBody")}</p>
          <CustomPartForm />
        </section>

        {/* ----------------------------------------------------------- file */}
        <section aria-labelledby={id("files")}>
          <h2 id={id("files")} className="text-display-m font-bold">
            {t("filesTitle")}
          </h2>
          <p id={id("files-hint")} className="mt-2 text-muted">
            {t("filesHint")}
          </p>
          <div
            onDragOver={(e) => (e.preventDefault(), setDragging(true))}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn("mt-5 grid justify-items-start gap-3 border border-dashed p-6 transition-colors", dragging ? "border-accent bg-[color-mix(in_srgb,var(--c-accent)_8%,transparent)]" : "border-line-strong")}
          >
            <input
              id={id("file-input")}
              type="file"
              multiple
              accept={ACCEPTED_EXTENSIONS.join(",")}
              className="peer sr-only"
              aria-describedby={id("files-hint")}
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
              data-file-input
            />
            <label htmlFor={id("file-input")} className="btn btn-ghost cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
              <Paperclip aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t("filesButton")}
            </label>
            <span className="text-sm text-muted">{t("filesDrop")}</span>
          </div>
          <div aria-live="polite">
            {fileErrors.map((m) => (
              <p key={m} className="field-error mt-2">
                {m}
              </p>
            ))}
          </div>
          {files.length ? (
            <ul className="mt-4 grid gap-2" data-file-list>
              {files.map((f) => (
                <li key={`${f.name}-${f.size}`} className="flex items-center justify-between gap-3 border border-line bg-surface px-4 py-2 text-sm">
                  <span className="min-w-0 truncate font-mono">{f.name}</span>
                  <span className="flex shrink-0 items-center gap-3 text-muted">
                    {formatBytes(f.size, locale)}
                    <button type="button" className="grid size-9 place-items-center rounded-full hover:text-error" aria-label={t("fileRemove", { name: f.name })} onClick={() => setFiles((prev) => prev.filter((x) => x !== f))}>
                      <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {/* su PC il pulsante è anche nel riepilogo a destra, su telefono nella barra in basso */}
        <div className="hidden justify-end lg:flex">
          <button type="button" className="btn btn-primary btn-lg" onClick={goData} aria-disabled={!canSend || undefined} data-continue-inline>
            {continueLabel}
          </button>
        </div>
        </div>

        {/* =========================================================== PASSO 2: i tuoi dati */}
        <div hidden={step !== "data"} className={step === "data" ? "grid grid-cols-[minmax(0,1fr)] content-start gap-10" : undefined} data-step-panel="data">
        {/* ----------------------------------------------------------- riepilogo dei pezzi, con «Modifica» */}
        <section aria-label={t("summaryTitle")} className="grid gap-3 border border-line bg-surface p-5 sm:p-6" data-step-summary>
          <div className="flex items-center justify-between gap-4">
            <h2 className="annot uppercase tracking-[0.14em] text-muted">
              {t("summaryTitle")} · {pieces === 1 ? t("summaryOne") : t("summaryCount", { count: pieces })}
            </h2>
            <button type="button" className="btn btn-ghost btn-sm shrink-0" onClick={goItems} data-edit-items>
              <Pencil aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {t("edit")}
            </button>
          </div>
          {items.length ? (
            <ul className="grid gap-2 text-sm">
              {items.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-3">
                  <span className="min-w-0 break-words font-mono">{i.kind === "custom" ? t("customItem") : i.code}</span>
                  <span className="shrink-0 tabular text-muted">× {i.qty}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {allFiles ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Paperclip aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {allFiles === 1 ? t("filesOne") : t("filesCount", { count: allFiles })}
            </p>
          ) : null}
        </section>

        {/* ----------------------------------------------------------- cliente */}
        <section aria-labelledby={id("customer")}>
          <h2 id={id("customer")} className="text-display-m font-bold">
            {t("customerTitle")}
          </h2>
          <p className="mt-2 text-muted">{t("dataIntro")}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {text("company", "organization")}
            {text("name", "name")}
            {text("email", "email", "email")}
            <div className="field">
              <label htmlFor={id("phone")} className="field-label">
                {t("phone")}
                {opt}
              </label>
              <input id={id("phone")} name="phone" type="tel" autoComplete="tel" className="input" value={customer.phone} onChange={(e) => setC("phone", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor={id("country")} className="field-label">
                {t("country")}
                {req}
              </label>
              <input
                id={id("country")}
                name="country"
                list={id("countries")}
                autoComplete="country-name"
                className="input"
                value={customer.country}
                onChange={(e) => setC("country", e.target.value)}
                placeholder={t("countryPlaceholder")}
                aria-invalid={shown("country") ? true : undefined}
                aria-describedby={[id("country-hint"), shown("country") ? id("country-error") : ""].filter(Boolean).join(" ")}
                required
                data-country
              />
              <datalist id={id("countries")}>
                {countryList.map((c) => (
                  <option key={c.code} value={c.name} />
                ))}
              </datalist>
              <p id={id("country-hint")} className="field-hint">
                {t("countryHint")}
              </p>
              {err("country")}
            </div>
            <div className="field">
              <label htmlFor={id("vat")} className="field-label">
                {euVat ? t("vatEu") : t("vat")}
                {opt}
              </label>
              <input id={id("vat")} name="vat" autoComplete="off" spellCheck={false} className="input" value={customer.vat} onChange={(e) => setC("vat", e.target.value)} data-vat />
            </div>
          </div>

          {/* trappola anti-spam */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor={id("website")}>Website</label>
            <input id={id("website")} name="website" tabIndex={-1} autoComplete="off" />
          </div>

          <div className="field mt-6">
            <div className="flex items-start gap-3">
              <input
                id={id("privacy")}
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-[var(--c-accent)]"
                checked={privacy}
                onChange={(e) => setPrivacy(e.target.checked)}
                aria-invalid={shown("privacy") ? true : undefined}
                aria-describedby={shown("privacy") ? id("privacy-error") : undefined}
                required
                data-privacy
              />
              <label htmlFor={id("privacy")} className="text-sm text-muted">
                {(() => {
                  const [before, link, after] = splitTag(t("privacy"), "link");
                  return (
                    <>
                      {before}
                      <NextLink href={privacyHref} className="text-fg underline hover:text-accent">
                        {link}
                      </NextLink>
                      {after}
                    </>
                  );
                })()}
                {req}
              </label>
            </div>
            {err("privacy")}
          </div>
          <div className="mt-6 lg:hidden">{sendError}</div>
        </section>
        </div>
      </div>

      {/* ----------------------------------------------------------- riepilogo (desktop) */}
      <aside aria-label={t("summaryTitle")} className="hidden content-start gap-6 lg:sticky lg:top-24 lg:grid lg:self-start">
        <div className="grid gap-4 border border-line bg-surface p-6">
          <h2 className="annot uppercase tracking-[0.14em] text-muted">{t("summaryTitle")}</h2>
          <p className="text-display-s font-bold tabular" data-summary-count>
            {pieces === 1 ? t("summaryOne") : t("summaryCount", { count: pieces })}
          </p>
          {items.length ? (
            <ul className="grid max-h-64 gap-1.5 overflow-auto text-sm" tabIndex={0} aria-label={t("itemsTitle")}>
              {items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate font-mono">{i.kind === "custom" ? t("customItem") : i.code}</span>
                  <span className="shrink-0 tabular text-muted">× {i.qty}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {step === "items" ? (
            <button key="continue" type="button" className="btn btn-primary w-full" onClick={goData} disabled={!canSend} aria-disabled={!canSend} aria-describedby={!canSend ? id("cant-send") : undefined} data-continue>
              {continueLabel}
            </button>
          ) : (
            <button key="submit" type="submit" className="btn btn-primary w-full" disabled={busy || !canSend} aria-disabled={busy || !canSend} data-submit>
              {submitLabel}
            </button>
          )}
          {!canSend ? (
            <p id={id("cant-send")} className="text-sm text-muted" data-cant-send>
              {t("errors.itemsOrFiles")}
            </p>
          ) : null}
          {sendError}
          <p className="text-sm text-muted">{t("priceNote")}</p>
          <p className="text-sm text-muted">{t("shipping")}</p>
        </div>
        {aside}
      </aside>

      {/* ----------------------------------------------------------- invio fisso (mobile) */}
      <div className="sticky bottom-0 z-30 -mx-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur lg:hidden" data-sticky-submit>
        {/* l'avviso «aggiungi almeno un pezzo» sta su una riga sua: accanto al pulsante si spezzava in quattro righe */}
        <span className={`min-w-0 text-sm tabular text-muted ${canSend ? "" : "basis-full"}`}>{!canSend ? t("errors.itemsOrFiles") : pieces === 1 ? t("summaryOne") : t("summaryCount", { count: pieces })}</span>
        {step === "items" ? (
          <button key="continue" type="button" className="btn btn-primary shrink-0" onClick={goData} disabled={!canSend} aria-disabled={!canSend} data-continue-mobile>
            {continueLabel}
          </button>
        ) : (
          <button key="submit" type="submit" className="btn btn-primary shrink-0" disabled={busy || !canSend} aria-disabled={busy || !canSend} data-submit-mobile>
            {submitLabel}
          </button>
        )}
      </div>
    </form>
  );
}
