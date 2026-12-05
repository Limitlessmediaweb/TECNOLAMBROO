"use client";

import { useEffect, useState } from "react";
import NextLink from "next/link";
import { X } from "lucide-react";
import { useT } from "@/lib/client-i18n";
import { CONSENT_OPEN_EVENT, openConsent, readConsent, saveConsent } from "@/lib/consent";

/**
 * Banner del consenso (provvedimento del Garante dell'8/10/2021): compare finché non c'è una scelta
 * valida; "Accetta" e "Rifiuta" hanno lo stesso peso, la X chiude senza accettare. Nulla di non tecnico
 * parte prima della scelta (ConsentedAnalytics). Si riapre da "Preferenze cookie" nel footer.
 */
export function CookieBanner({ policyHref }: { policyHref: string }) {
  const t = useT("consent");
  // aperto già nell'HTML del server: il testo del banner si dipinge subito (era l'LCP della home, in ritardo
  // fino all'idratazione). Chi ha già scelto non lo vede: BOOT_SCRIPT mette data-consent-done (globals.css).
  const [open, setOpen] = useState(true);

  useEffect(() => {
    // dopo l'idratazione: lo stato salvato esiste solo nel browser
    const id = window.requestAnimationFrame(() => setOpen(readConsent() === null));
    const reopen = () => {
      delete document.documentElement.dataset.consentDone;
      setOpen(true);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
    };
  }, []);

  // segnala il banner aperto: il pulsante WhatsApp si nasconde (globals.css)
  useEffect(() => {
    const el = document.documentElement;
    if (open) el.dataset.consentOpen = "true";
    else delete el.dataset.consentOpen;
    return () => {
      delete el.dataset.consentOpen;
    };
  }, [open]);

  if (!open) return null;
  const choose = (stats: boolean) => {
    saveConsent(stats);
    setOpen(false);
  };
  // Compatto: non copre titolo, testo e pulsanti dell'hero (scripts/banner-hero.mjs lo controlla a 360–1440 px).
  // Telefono e tablet: in basso, largo quanto serve. PC: scheda nell'angolo in basso a destra, sopra il pezzo e
  // non sopra il testo (posizioni e misure in globals.css, .consent-banner).
  // Riga 1: testo breve con la X nell'angolo (il testo le gira attorno); riga 2: «Dettagli» (apre il testo
  // completo, quello di sempre) e i due pulsanti, di pari peso.
  return (
    <section role="region" aria-labelledby="consent-title" className="consent-banner" data-consent-banner>
      <div className="consent-text">
        <button type="button" className="consent-close" aria-label={t("close")} onClick={() => choose(false)} data-consent-close>
          <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
        <p>
          <strong id="consent-title" className="font-bold text-fg">
            {t("title")}.
          </strong>{" "}
          {t("short")}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <details className="consent-details min-w-0 text-[0.8125rem] text-muted">
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-fg underline decoration-accent underline-offset-4">{t("details")}</summary>
          <p className="max-h-[32svh] overflow-y-auto pb-2 pr-1 leading-snug">
            {t("body")}{" "}
            <NextLink href={policyHref} className="font-medium text-fg underline decoration-accent underline-offset-4 hover:text-accent">
              {t("policy")}
            </NextLink>
          </p>
        </details>
        <div className="ml-auto grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-ghost consent-btn" onClick={() => choose(false)} data-consent-reject>
            {t("reject")}
          </button>
          <button type="button" className="btn btn-ghost consent-btn" onClick={() => choose(true)} data-consent-accept>
            {t("accept")}
          </button>
        </div>
      </div>
    </section>
  );
}

/** Link "Preferenze cookie" del footer: riapre il banner. */
export function ConsentPreferencesLink({ className }: { className?: string }) {
  const t = useT("consent");
  return (
    <button type="button" className={className} onClick={openConsent} data-consent-preferences>
      {t("preferences")}
    </button>
  );
}
