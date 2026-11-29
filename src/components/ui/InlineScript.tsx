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
 * Tema salvato + attivazione dell'intro sulla home (una volta per sessione) + scelta dei cookie già fatta:
 * data-consent-done nasconde il banner (scritto nell'HTML del server) prima del primo paint.
 * La validità replica readConsent() in lib/consent.ts (versione 1, circa 6 mesi).
 */
export const BOOT_SCRIPT = `(function(){var d=document.documentElement;d.dataset.js="1";try{if(matchMedia("(hover: none) and (pointer: coarse)").matches)d.dataset.touch="1"}catch(e){}try{var t=localStorage.getItem("tl-theme");if(t==="light"||t==="dark")d.dataset.theme=t}catch(e){}try{var c=JSON.parse(localStorage.getItem("tl-consent")||"null");if(c&&c.v===1&&typeof c.stats==="boolean"&&Date.now()-Date.parse(c.at)<=15724800000)d.dataset.consentDone="1"}catch(e){}var p=location.pathname.replace(/\\/$/,"");if(/^(\\/(en|es|de|zh))?$/.test(p)&&location.search.indexOf("nointro")<0&&!matchMedia("(prefers-reduced-motion: reduce)").matches){var s=null;try{s=localStorage.getItem("tl-intro-seen")}catch(e){}if(s!=="1")d.dataset.intro="play"}})();`;
