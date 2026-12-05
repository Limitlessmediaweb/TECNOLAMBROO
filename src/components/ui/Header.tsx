import NextLink from "next/link";
import { getTranslations } from "next-intl/server";
import type { StaticPathname } from "@/i18n/routing";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";
import { QuoteLink, localizedHref } from "./TrackedLink";
import { DarkHeaderSync, MobileMenu, NavList } from "./HeaderClient";
import { RequestButton, RequestMenuLink } from "@/components/request/RequestButton";
import { Phone } from "lucide-react";
import { COMPANY } from "@/data/site";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { cn } from "@/lib/cn";

/** Menu della versione finale: cinque voci + il bottone «Preventivo». */
const PRIMARY: { href: StaticPathname; key: string }[] = [
  { href: "/prodotti", key: "products" },
  { href: "/configuratore", key: "configurator" },
  { href: "/su-misura", key: "custom" },
  { href: "/azienda", key: "about" },
  { href: "/contatti", key: "contact" },
];

/** Larghezza a schermo del logo: header (telefono e PC) e, più grande, footer. Le stesse misure di globals.css (.logo-targa). */
const LOGO_SIZES = { header: "(min-width: 64rem) 10.25rem, 8.75rem", footer: "12.5rem" } as const;

/**
 * Logo aziendale vero (public/brand/logo.png, a colori) dentro una targhetta bianca piena: si legge
 * su qualsiasi fondo, scuro o chiaro. File ottimizzati a 160, 320 e 480 px di larghezza
 * (public/brand/logo-targa-*.avif|webp, rifatti da scripts/brand/logo-targa.mjs): il browser sceglie
 * quello giusto per lo schermo, così sui telefoni a 3× il logo è nitido.
 */
export function Wordmark({ className, where = "header" }: { className?: string; where?: keyof typeof LOGO_SIZES }) {
  const set = (ext: "avif" | "webp") => [160, 320, 480].map((w) => `/brand/logo-targa-${w}.${ext} ${w}w`).join(", ");
  return (
    <span className={cn("logo-targa", className)}>
      <picture>
        <source type="image/avif" srcSet={set("avif")} sizes={LOGO_SIZES[where]} />
        <img
          src="/brand/logo-targa-320.webp"
          srcSet={set("webp")}
          sizes={LOGO_SIZES[where]}
          alt="Tecnolambro Microwave Components"
          width={504}
          height={162}
          decoding="async"
          loading={where === "footer" ? "lazy" : undefined}
        />
      </picture>
    </span>
  );
}

/**
 * Header: componente server (percorsi localizzati ed etichette calcolati qui).
 * Isole client: voce di menu attiva (NavList), menu mobile (MobileMenu), lingua, tema, effetto magnetico.
 */
export async function Header() {
  const t = await getTranslations("nav");
  const toItems = async (list: typeof PRIMARY) =>
    Promise.all(list.map(async (item) => ({ href: await localizedHref(item.href), label: t(item.key) })));
  const primary = await toItems(PRIMARY);
  const home = await localizedHref("/");
  const requestPath = await localizedHref("/shop/richiesta");

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line/70 bg-scrim backdrop-blur-md transition-colors duration-300">
      <DarkHeaderSync />
      <div className="container-site flex h-16 items-center gap-2 sm:gap-4 lg:h-[4.5rem]">
        <NextLink href={home} className="mr-auto inline-flex min-h-11 min-w-0 items-center rounded-sm">
          <Wordmark />
          <span className="sr-only">, {t("homeShort")}</span>
        </NextLink>

        <nav aria-label={t("label")} className="hidden whitespace-nowrap min-[1100px]:block">
          <NavList items={primary} variant="desktop" />
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          <a href={COMPANY.phoneHref} aria-label={`${t("call")} ${COMPANY.phone}`} className="grid size-11 place-items-center rounded-full border border-line-strong transition-colors hover:border-accent sm:hidden" data-area="header" data-header-phone>
            <Phone aria-hidden="true" className="size-[1.125rem]" strokeWidth={1.75} />
          </a>
          <RequestButton href={requestPath} className="max-sm:hidden" />
          <MagneticButton>
            <QuoteLink source="header" className="btn btn-primary btn-sm max-sm:px-3 max-[420px]:px-2.5 max-[420px]:text-[0.8125rem] max-[390px]:px-2">
              <span className="sm:hidden">{t("quoteShort")}</span>
              <span className="hidden sm:inline">{t("quote")}</span>
            </QuoteLink>
          </MagneticButton>
          <MobileMenu openLabel={t("menu")} closeLabel={t("close")} label={t("menuLabel")} wordmark={<Wordmark />}>
            <nav aria-label={t("menuLabel")} className="container-site flex-1 overflow-y-auto py-6">
              <NavList items={primary} variant="mobile" />
              <div className="mt-8 grid gap-3">
                <QuoteLink source="mobile_menu" className="btn btn-primary w-full">
                  {t("quote")}
                </QuoteLink>
                <RequestMenuLink href={requestPath} />
                {COMPANY.phones.map((p) => (
                  <a key={p.number} href={p.href} className="btn btn-ghost w-full tabular" data-area="mobile_menu">
                    <Phone aria-hidden="true" className="size-4" strokeWidth={1.75} />
                    {p.number}
                  </a>
                ))}
              </div>
              <div className="mt-8 grid gap-4">
                <LanguageSwitcher inline />
                <ThemeToggle />
              </div>
            </nav>
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}
