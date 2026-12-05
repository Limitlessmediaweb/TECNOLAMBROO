/**
 * Script inline eseguito durante il parsing dell'HTML, prima del primo paint
 * (pattern della guida Next.js "Preventing flash before hydration").
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Tema: scuro di base (data-theme="dark" nell'HTML del server), chiaro solo se scelto e salvato (tl-theme).
 * Tema salvato + scelta dei cookie già fatta (l'intro animata della home è stata tolta il 05/12/2026):
 * data-consent-done nasconde il banner (scritto nell'HTML del server) prima del primo paint.
 * La validità replica readConsent() in lib/consent.ts (versione 1, circa 6 mesi).
 */
export const BOOT_SCRIPT = `(function(){var d=document.documentElement;d.dataset.js="1";try{if(matchMedia("(hover: none) and (pointer: coarse)").matches)d.dataset.touch="1"}catch(e){}try{var t=localStorage.getItem("tl-theme");if(t==="light"){d.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.content="#f4f7f9"}}catch(e){}try{var c=JSON.parse(localStorage.getItem("tl-consent")||"null");if(c&&c.v===1&&typeof c.stats==="boolean"&&Date.now()-Date.parse(c.at)<=15724800000)d.dataset.consentDone="1"}catch(e){}})();`;
