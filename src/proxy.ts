import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

/** Lingue e indirizzi tradotti (next-intl). La vecchia home «hero B» (/?hero=b) è stata tolta il 05/12/2026. */
export default createMiddleware(routing);

export const config = {
  // Tutto tranne API, file interni di Next, file con estensione (robots.txt, sitemap.xml, immagini).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
