import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routingDi } from "./i18n/routing";
import { COOKIE_ANTEPRIMA, PARAMETRO_ANTEPRIMA, SITI, casaDi, destinazione, sitoDi, type Sito } from "./i18n/domini";
import { isLocale } from "./i18n/locales";
import { instrada } from "./i18n/instrada";

/**
 * Due domini, un sito: l'host decide la lingua (src/i18n/domini.ts).
 *  1. trova l'indirizzo definitivo della pagina (dominio + percorso) e, se è diverso da quello chiesto, risponde 301;
 *  2. altrimenti next-intl porta l'indirizzo tradotto alla pagina statica già pronta.
 * Sulle anteprime (*.vercel.app, localhost) il dominio si sceglie con ?dominio=it o ?dominio=com.
 */
const pagine = { it: createMiddleware(routingDi("it")), com: createMiddleware(routingDi("com")) };

/** File diversi per dominio, pre-generati in app/seo/[sito]/[file]. */
const FILE_PER_DOMINIO: Record<string, string> = { "/robots.txt": "robots", "/sitemap.xml": "sitemap", "/llms.txt": "llms" };

const eSito = (v: string | null | undefined): v is Sito => SITI.includes(v as Sito);

export default function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const { pathname, search, protocol, searchParams } = request.nextUrl;
  // l'indirizzo *.vercel.app della produzione non deve fare da doppione del sito vero
  const doppione = process.env.VERCEL_ENV === "production" && host === "tecnolambroooo.vercel.app";
  const casa = doppione ? ({ tipo: "vero", sito: "it", www: true } as const) : casaDi(host);

  if (casa.tipo === "anteprima") {
    const scelto = searchParams.get(PARAMETRO_ANTEPRIMA);
    if (eSito(scelto)) {
      const url = new URL(pathname + search, `${protocol}//${host}`);
      url.searchParams.delete(PARAMETRO_ANTEPRIMA);
      const risposta = NextResponse.redirect(url, 307);
      risposta.cookies.set(COOKIE_ANTEPRIMA, scelto, { path: "/", sameSite: "lax" });
      return risposta;
    }
  }
  const cookie = request.cookies.get(COOKIE_ANTEPRIMA)?.value;
  const sito: Sito = casa.tipo === "anteprima" ? (eSito(cookie) ? cookie : "it") : casa.sito;
  const altrove = (dove: Sito, percorso: string, hash = "") => {
    const url = destinazione(casa, { protocol, host }, dove, percorso, search);
    url.hash = hash;
    // sulle anteprime il redirect dipende dal cookie: temporaneo, così il browser non lo ricorda
    const risposta = NextResponse.redirect(url, casa.tipo === "anteprima" ? 307 : 301);
    // permanente per i motori, ma il browser ricontrolla ogni volta: se un giorno si torna indietro nessuno resta
    // bloccato su un vecchio redirect memorizzato (sono gli stessi valori che usa Vercel per i redirect dei domini)
    risposta.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    return risposta;
  };
  const finito = (risposta: NextResponse) => {
    if (casa.tipo === "anteprima") risposta.headers.set("X-Robots-Tag", "noindex");
    return risposta;
  };
  const www = casa.tipo === "vero" && casa.www;

  const file = FILE_PER_DOMINIO[pathname];
  if (file) return www ? altrove(sito, pathname) : finito(NextResponse.rewrite(new URL(`/seo/${sito}/${file}`, request.url)));

  // schede PDF: public/schede/<lingua>/…
  const scheda = pathname.match(/^\/schede\/([a-z]{2})\//)?.[1];
  if (scheda && isLocale(scheda)) return www || sitoDi(scheda) !== sito ? altrove(sitoDi(scheda), pathname) : finito(NextResponse.next());
  if (pathname.startsWith("/schede/")) return finito(NextResponse.next());

  const meta = instrada(sito, pathname);
  if (www || meta.sito !== sito || meta.percorso !== pathname) return altrove(meta.sito, meta.percorso, meta.hash);
  return finito(pagine[sito](request));
}

export const config = {
  // Tutto tranne API, file interni di Next e file con estensione; in più i file che cambiano con il dominio.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)", "/robots.txt", "/sitemap.xml", "/llms.txt", "/schede/:path*"],
};
