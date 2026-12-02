import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

/**
 * Hero della home (anteprima per papà, 03/12/2026): /?hero=a (default) o /?hero=b, in tutte le lingue
 * (/en?hero=b, /es?hero=b, ...). Con hero=b la home si riscrive sulla pagina /[locale]/hero-b,
 * così la home A resta una pagina statica e veloce. /it?hero=b passa prima dal redirect di next-intl
 * verso /?hero=b (l'italiano non ha prefisso) e poi torna qui.
 */
function heroB(req: NextRequest): NextResponse | null {
  if (req.nextUrl.searchParams.get("hero") !== "b") return null;
  const path = req.nextUrl.pathname.replace(/\/$/, "") || "/";
  const locale = path === "/" ? routing.defaultLocale : path.slice(1);
  if (path !== "/" && (locale === routing.defaultLocale || !(routing.locales as readonly string[]).includes(locale))) return null;
  const url = req.nextUrl.clone();
  url.pathname = `/${locale}/hero-b`;
  return NextResponse.rewrite(url);
}

export default function proxy(req: NextRequest) {
  return heroB(req) ?? intl(req);
}

export const config = {
  // Tutto tranne API, file interni di Next, file con estensione (robots.txt, sitemap.xml, immagini).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
