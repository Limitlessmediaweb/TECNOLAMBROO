import type { ReactNode } from "react";
import Image, { getImageProps } from "next/image";
import { getTranslations } from "next-intl/server";
import { Camera, ChevronRight } from "lucide-react";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { ENV } from "@/data/site";
import { cn } from "@/lib/cn";
import "@/components/wow/wow.css";

/** Badge fisso "Versione demo" in alto a sinistra sotto l'header (non copre i pulsanti in basso), solo con NEXT_PUBLIC_DEMO=true. */
export async function DemoBadge() {
  if (!ENV.demo) return null;
  const t = await getTranslations("common");
  return (
    <p
      role="note"
      className="demo-badge annot pointer-events-none fixed left-4 top-[4.75rem] z-[60] lg:top-[5.25rem] rounded-sm bg-todo px-2.5 py-1 font-medium uppercase tracking-[0.12em] text-on-todo shadow-[0_6px_20px_var(--c-shadow)]"
    >
      {t("demoBadge")}
    </p>
  );
}

const TODO_RE = /(\[(?:DA COMPLETARE|DA CONFERMARE|TO BE COMPLETED)[^\]]*\])/g;

/** Toglie i segnaposto [DA COMPLETARE] da un testo (per la versione pubblica). */
export function stripPlaceholders(text: string): string {
  return text.replace(TODO_RE, "").replace(/\s{2,}/g, " ").trim();
}

/**
 * Segnaposto [DA COMPLETARE] / [TO BE COMPLETED] dentro un testo.
 * In anteprima (NEXT_PUBLIC_DEMO=true) restano evidenziati in giallo; nella versione pubblica
 * spariscono, e se il testo era solo un segnaposto non resta nulla.
 */
export function WithTodo({ text }: { text: string }) {
  if (!ENV.demo) return <>{stripPlaceholders(text)}</>;
  const parts = text.split(TODO_RE);
  return (
    <>
      {parts.map((part, i) =>
        /^\[(DA COMPLETARE|DA CONFERMARE|TO BE COMPLETED)/.test(part) ? (
          <span key={i} className="todo">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** true se il testo, tolti i segnaposto, è vuoto. */
export function isOnlyPlaceholder(text: string): boolean {
  return stripPlaceholders(text) === "";
}

/**
 * Voci di un elenco da mostrare: in anteprima tutte (i segnaposto restano evidenziati con WithTodo);
 * nella versione pubblica senza le voci che sono solo un segnaposto.
 */
export function visibleTexts(list: readonly string[]): string[] {
  return ENV.demo ? [...list] : list.filter((s) => !isOnlyPlaceholder(s));
}

/** Badge giallo "manca: …" visibile solo in anteprima (NEXT_PUBLIC_DEMO=true). */
export function MissingBadge({ label, className }: { label: string; className?: string }) {
  if (!ENV.demo) return null;
  return (
    <p role="note" className={cn("annot inline-flex w-max items-center gap-2 rounded-sm bg-todo px-2.5 py-1 text-on-todo", className)}>
      <span aria-hidden="true">●</span>
      {label}
    </p>
  );
}

/** Segnaposto foto: solo in anteprima. Nella versione pubblica il blocco non esiste. */
export async function PhotoPlaceholder({ ratio = "4/3", caption, className }: { ratio?: string; caption: string; className?: string }) {
  if (!ENV.demo) return null;
  const t = await getTranslations("common");
  return (
    <figure className={cn("relative grid place-items-center overflow-hidden border border-dashed border-line-strong bg-surface", className)} style={{ aspectRatio: ratio }}>
      <div className="grid justify-items-center gap-3 p-6 text-center">
        <Camera aria-hidden="true" className="size-7 text-muted" strokeWidth={1.5} />
        <p className="text-sm text-muted">{t("photoPlaceholder")}</p>
        <figcaption>
          <span className="todo">{caption}</span>
        </figcaption>
      </div>
    </figure>
  );
}

/** Contrassegno "Dati dimostrativi" sopra le tabelle con valori di esempio. */
export async function DemoDataTag() {
  if (!ENV.demo) return null;
  const t = await getTranslations("common");
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
      <span className="todo">{t("demoData")}</span>
      <span>{t("demoDataNote")}</span>
    </p>
  );
}

export type Crumb = { label: string; href?: Parameters<typeof Link>[0]["href"] };

export async function Breadcrumbs({ items }: { items: Crumb[] }) {
  const t = await getTranslations("common");
  return (
    <nav aria-label={t("breadcrumb")} className="annot text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link href="/" className="tap hover:text-fg">
            {t("home")}
          </Link>
        </li>
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <ChevronRight aria-hidden="true" className="size-3" strokeWidth={1.75} />
            {item.href && i < items.length - 1 ? (
              <Link href={item.href} className="tap hover:text-fg">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-fg">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Foto vera dell'intestazione: a lato dell'introduzione oppure dietro al testo (con il ritaglio verticale per il telefono). */
export type FotoTesta = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** didascalia sotto la foto (a lato) o credito sotto il testo (sfondo) */
  didascalia?: string;
  /** "sfondo": foto a tutta larghezza dietro al testo, intestazione scura in entrambi i temi */
  posto?: "lato" | "sfondo";
  /** ritaglio verticale 4:5 (1200×1500) per il telefono, solo per lo sfondo */
  srcMobile?: string;
};

/**
 * Intestazione delle pagine interne: breadcrumb, H1 unico, introduzione. Dal 22/12/2026 ha la luce rame della
 * home e, dove c'è, una foto vera (a lato o dietro). Il movimento è tutto in CSS (components/wow/wow.css).
 */
export function PageHeader({ crumbs, title, intro, children, occhiello, foto }: { crumbs: ReactNode; title: ReactNode; intro?: ReactNode; children?: ReactNode; occhiello?: ReactNode; foto?: FotoTesta }) {
  const sfondo = foto?.posto === "sfondo";
  const lato = foto && !sfondo;
  let dietro: ReactNode = null;
  if (foto && sfondo) {
    // un solo file scaricato: il ritaglio largo da tablet in su, quello verticale sul telefono
    const comune = { alt: foto.alt, sizes: "100vw" };
    const largo = getImageProps({ ...comune, src: foto.src, width: foto.width, height: foto.height }).props;
    const alto = foto.srcMobile ? getImageProps({ ...comune, src: foto.srcMobile, width: 1200, height: 1500 }).props : null;
    dietro = (
      <div className="ww-testa-sfondo">
        <picture>
          {alto ? <source media="(min-width: 48rem)" srcSet={largo.srcSet} sizes="100vw" /> : null}
          <img {...(alto ?? largo)} alt={foto.alt} loading="eager" fetchPriority="high" decoding="async" />
        </picture>
      </div>
    );
  }
  return (
    <header className={cn("ww-testa", sfondo && "ww-testa--sfondo")} data-tone={sfondo ? "dark" : undefined}>
      {dietro}
      <div className="ww-testa-luce" aria-hidden="true" />
      <div className="ww-testa-in container-site pb-14 pt-28 lg:pb-20 lg:pt-36">
        {crumbs}
        {/* titolo a tutta larghezza; sotto, introduzione a sinistra e (se c'è) foto a destra */}
        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:gap-x-10">
          <div className="ww-testa-testo lg:col-span-12">
            {occhiello ? <p className="ww-occhiello">{occhiello}</p> : null}
            {title}
          </div>
          <div className={cn("ww-testa-testo grid content-start gap-8", lato ? "lg:col-span-6" : "lg:col-span-7")}>
            {intro ? <div className="text-lead text-muted">{intro}</div> : null}
            {children ? <div>{children}</div> : null}
            {sfondo && foto.didascalia ? <p className="ww-credito !mt-0">{foto.didascalia}</p> : null}
          </div>
          {lato ? (
            <figure className="ww-testa-foto lg:col-span-6">
              {/* caricamento differito: su telefono la foto sta sotto il testo e non deve rallentare la prima schermata */}
              <div className="ww-testa-quadro" style={{ aspectRatio: `${foto.width} / ${foto.height}` }}>
                <Image src={foto.src} alt={foto.alt} width={foto.width} height={foto.height} sizes="(min-width: 64rem) 42rem, 92vw" loading="lazy" />
              </div>
              {foto.didascalia ? <figcaption>{foto.didascalia}</figcaption> : null}
            </figure>
          ) : null}
        </div>
      </div>
    </header>
  );
}
