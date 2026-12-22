import { getTranslations } from "next-intl/server";
import { Factory, FlaskConical, Radar, RadioTower } from "lucide-react";
import "./wow.css";

const ICONE = [Radar, RadioTower, FlaskConical, Factory];

/**
 * Settori di impiego nelle pagine interne (22/12/2026 sera): gli stessi quattro della home, con gli stessi testi
 * (homeV5.sectors), così le pagine dicono la stessa cosa. Card con il riflesso rame, entrata in CSS (wow.css).
 */
export async function Settori() {
  const t = await getTranslations("homeV5.sectors");
  const voci = t.raw("items") as { title: string; text: string }[];
  return (
    <section className="ww-riga section-y" aria-labelledby="ww-settori">
      <div className="container-site">
        <p className="ww-occhiello">{t("eyebrow")}</p>
        <h2 id="ww-settori" className="ww-rv max-w-[18ch] text-display-l font-bold [text-wrap:balance]">
          {t("title")}
        </h2>
        <ul className="ww-settori mt-10">
          {voci.map((s, i) => {
            const Icona = ICONE[i % ICONE.length];
            return (
              <li key={s.title} className="ww-rf ww-rv">
                <Icona aria-hidden="true" className="size-7 text-accent" strokeWidth={1.5} />
                <h3 className="text-display-s font-bold">{s.title}</h3>
                <p className="text-muted">{s.text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
