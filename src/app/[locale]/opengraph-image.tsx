import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { THEME } from "@/data/brand";
import { CERTIFICATIONS } from "@/data/certifications";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Tecnolambro Microwave Components";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

const dati = async (file: string) => `data:image/png;base64,${(await readFile(join(process.cwd(), "src", "app", "og", file))).toString("base64")}`;

/**
 * Immagine Open Graph (versione premium, 05/12/2026): la stessa hero scura del sito. Logo vero su
 * targhetta bianca, titolo della home nella lingua della pagina, il pezzo in rame preso dal 3D
 * (src/app/og/hero-pezzo.png, dallo stesso scatto del poster) e le certificazioni. Colori da data/brand.
 */
export default async function OgImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "homeV5.hero" });
  const [pezzo, logo] = await Promise.all([dati("hero-pezzo.png"), dati("logo.png")]);
  const c = THEME.dark;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: c.bg,
          backgroundImage: `radial-gradient(circle at 80% 50%, rgba(217,131,74,0.32), rgba(6,11,17,0) 46%), radial-gradient(circle at 0% 0%, rgba(0,112,189,0.42), rgba(6,11,17,0) 50%)`,
          color: c.fg,
        }}
      >
        {/* anelli dietro il pezzo */}
        <div style={{ position: "absolute", right: 60, top: 35, width: 560, height: 560, borderRadius: 280, border: "1px solid rgba(240,163,104,0.35)", display: "flex" }} />
        <div style={{ position: "absolute", right: 140, top: 115, width: 400, height: 400, borderRadius: 200, border: "1px solid rgba(132,214,255,0.22)", display: "flex" }} />
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- immagine generata sul server (satori) */}
        <img alt="" src={pezzo} width={580} height={580} style={{ position: "absolute", right: 50, top: 25 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px", width: 760, height: "100%" }}>
          <div style={{ display: "flex", backgroundColor: "#ffffff", borderRadius: 10, padding: "10px 16px", alignSelf: "flex-start" }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- immagine generata sul server (satori) */}
            <img alt="" src={logo} height={72} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 68, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>
            <span>{t("title1")}</span>
            <span style={{ color: c.copper }}>{t("title2")}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", fontSize: 24, letterSpacing: 3, color: c.muted, textTransform: "uppercase" }}>
            <div style={{ width: 44, height: 2, backgroundColor: c.copper, marginRight: 18, display: "flex" }} />
            {CERTIFICATIONS.map((x) => x.standard).join("  ·  ")}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
