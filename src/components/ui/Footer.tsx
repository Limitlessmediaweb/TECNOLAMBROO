import { getLocale, getTranslations } from "next-intl/server";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import type { StaticPathname } from "@/i18n/routing";
import { COMPANY, ENV, whatsappHref } from "@/data/site";
import { Wordmark } from "./Header";
import { localizedHref } from "./TrackedLink";
import { IsoBadges } from "@/components/sections/Certifications";
import { ConsentPreferencesLink } from "./CookieBanner";

const SITE: { href: StaticPathname; key: string }[] = [
  { href: "/prodotti", key: "products" },
  { href: "/configuratore", key: "configurator" },
  { href: "/su-misura", key: "custom" },
  { href: "/azienda", key: "about" },
  { href: "/contatti", key: "contact" },
];

export async function Footer() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  const common = await getTranslations("common");
  const locale = await getLocale();
  const op = COMPANY.operationalAddress;
  const lg = COMPANY.legalAddress;

  return (
    <footer data-area="footer" className="border-t border-line bg-surface pb-[max(5.5rem,env(safe-area-inset-bottom))] pt-14 lg:pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="container-site grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Wordmark where="footer" />
          <p className="mt-5 max-w-[34ch] text-sm text-muted">{t("tagline")}</p>
          <IsoBadges href={await localizedHref({ pathname: "/azienda", hash: "qualita" })} className="mt-4" />
        </div>

        <nav aria-label={t("navTitle")} className="lg:col-span-2">
          <h2 className="annot uppercase tracking-[0.14em] text-muted">{t("navTitle")}</h2>
          <ul className="mt-4 grid gap-0 text-sm lg:gap-2">
            {SITE.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="tap text-fg/90 hover:text-accent">
                  {nav(item.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="lg:col-span-3">
          <h2 className="annot uppercase tracking-[0.14em] text-muted">{t("contactTitle")}</h2>
          <address className="mt-4 grid gap-0 text-sm not-italic lg:gap-3">
            <a href={`mailto:${COMPANY.email}`} className="tap text-fg hover:text-accent">
              {COMPANY.email}
            </a>
            {COMPANY.phones.map((p) => (
              <a key={p.number} href={p.href} className="tap tabular text-fg hover:text-accent" data-track="contact_phone_click" data-source="footer">
                {p.number}
              </a>
            ))}
            <a href={whatsappHref(locale)} target="_blank" rel="noopener" className="tap text-fg hover:text-accent">
              WhatsApp
            </a>
            <a href={`mailto:${COMPANY.pec}`} className="tap text-fg hover:text-accent">
              <span className="mr-1.5 text-muted">{t("pec")}</span>{COMPANY.pec}
            </a>
            <span className="text-muted">
              <span className="text-fg/80">{t("plant")}</span>
              <br />
              {op.street}
              <br />
              {op.postalCode} {op.city} ({op.province})
            </span>
            <span className="text-muted">
              {common("hoursWeek")}
              <br />
              {common("hoursWeekend")}
            </span>
          </address>
        </div>

        <div className="lg:col-span-3">
          <h2 className="annot uppercase tracking-[0.14em] text-muted">{t("legalTitle")}</h2>
          <ul className="mt-4 grid gap-0 text-sm lg:gap-2">
            <li>
              <Link href="/privacy" className="tap text-fg/90 hover:text-accent">
                {t("privacy")}
              </Link>
            </li>
            <li>
              <Link href={{ pathname: "/privacy", hash: "sezione-2" }} className="tap text-fg/90 hover:text-accent">
                {t("informativa")}
              </Link>
            </li>
            <li>
              <Link href="/termini" className="tap text-fg/90 hover:text-accent">
                {t("terms")}
              </Link>
            </li>
            <li>
              <Link href="/cookie" className="tap text-fg/90 hover:text-accent">
                {t("cookie")}
              </Link>
            </li>
            <li>
              <ConsentPreferencesLink className="tap text-left text-fg/90 underline-offset-4 hover:text-accent hover:underline" />
            </li>
          </ul>
          <p className="mt-5 text-xs text-muted">
            <span className="font-semibold text-fg/80">{COMPANY.legalName}</span>
            <br />
            {t("legalSeat")}: {lg.street}, {lg.postalCode} {lg.city} ({lg.province})
            <br />
            {t("plant")}: {op.street}, {op.postalCode} {op.city} ({op.province})
            <br />
            {t("vat")} <span className="tabular">{COMPANY.vat}</span> · {t("rea")} <span className="tabular">{COMPANY.rea}</span> ({t("chamber")}) · {t("registry")}
          </p>
        </div>
      </div>

      <div className="container-site mt-12 flex flex-col gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>{t("rights", { year: new Date().getFullYear() })}</p>
        <p className="max-w-[60ch] sm:text-center">{t("distinct")}</p>
        <p>
          {t("credit")}{" "}
          <a href={ENV.limitlessUrl} target="_blank" rel="noopener" className="tap font-semibold text-fg hover:text-accent">
            LIMITLESS
            <span className="sr-only"> {common("opensNewTab")}</span>
          </a>
        </p>
      </div>
    </footer>
  );
}
