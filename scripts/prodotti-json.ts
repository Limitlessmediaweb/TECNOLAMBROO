/**
 * Genera UNA VOLTA src/data/prodotti.json dai dati di catalogo della ditta (src/data/catalogo-ditta.ts).
 * Dopo la prima generazione il file si aggiorna a mano (dati da DATI-DA-CHIEDERE.md): NON rilanciare
 * questo script, sovrascriverebbe i dati aggiunti. Uso: node scripts/prodotti-json.ts
 */
import { writeFileSync } from "node:fs";
import { BENDS, TFTG, TFTG_LENGTHS, TFTG_PRESSURE, TFTG_WEIGHT_G, TGP, TGR, TLFX_SHEET, TR, TSP, TTG } from "../src/data/catalogo-ditta.ts";

type Riga = { misura?: string; misura2?: string; piano?: string; lunghezza?: number; angolo?: number; codice?: string; fonte?: string; dati: Record<string, number | string> };
const il = (s?: string): Record<string, number> => {
  if (!s) return {};
  const n = Number(s.replace(/[^0-9.]/g, ""));
  return s.includes("/m") ? { il_m: n } : { il: n };
};
const rigid = (list: typeof TGR) =>
  list.map((r): Riga => ({ misura: r.wr, lunghezza: r.L, fonte: r.code, dati: { ...(r.vswr ? { vswr: r.vswr } : {}), ...il(r.il), ...(r.pMax ? { pMax: r.pMax } : {}) } })).filter((r) => Object.keys(r.dati).length);

const out = {
  leggimi: [
    "UNICO file dei dati tecnici del datasheet. Il codice non contiene valori: li legge solo da qui.",
    "Ogni famiglia ha 'generali' (valgono per tutte le misure) e 'righe' (valgono solo se la configurazione corrisponde a TUTTE le chiavi scritte: misura, misura2, piano, lunghezza, angolo, codice).",
    "Un dato che non c'è NON compare nel datasheet (la riga sparisce). Per aggiungerne uno basta scriverlo qui con la chiave di 'campi'.",
    "Numeri con il punto decimale (0.4); l'unità di misura è in 'campi'. 'fonte' è il datasheet della ditta da cui arriva il dato (solo per noi).",
  ],
  campi: {
    il_m: { it: "Perdita di inserzione", en: "Insertion loss", unita: "dB/m" },
    il: { it: "Perdita di inserzione max", en: "Insertion loss max", unita: "dB" },
    rl: { it: "Return loss", en: "Return loss", unita: "dB" },
    vswr: { it: "VSWR max", en: "VSWR max", unita: "" },
    cw: { it: "Potenza CW", en: "CW power", unita: "W" },
    picco: { it: "Potenza di picco", en: "Peak power", unita: "kW" },
    rE: { it: "Raggio min. curvatura piano E (statico)", en: "Min E-plane bend radius (static)", unita: "mm" },
    rH: { it: "Raggio min. curvatura piano H (statico)", en: "Min H-plane bend radius (static)", unita: "mm" },
    rEdin: { it: "Raggio min. curvatura piano E (dinamico)", en: "Min E-plane bend radius (dynamic)", unita: "mm" },
    rHdin: { it: "Raggio min. curvatura piano H (dinamico)", en: "Min H-plane bend radius (dynamic)", unita: "mm" },
    twist: { it: "Torsione max (statica)", en: "Maximum twist (static)", unita: "°/m" },
    pMax: { it: "Pressurizzazione max", en: "Max pressurization", unita: "psi" },
    pOp: { it: "Pressione di esercizio", en: "Operating pressure", unita: "psi" },
    peso: { it: "Peso", en: "Weight", unita: "g" },
    tolleranzaLunghezza: { it: "Tolleranza sulla lunghezza", en: "Length tolerance", unita: "" },
    temperatura: { it: "Temperatura di esercizio", en: "Operating temperature", unita: "°C" },
    rivestimento: { it: "Rivestimento", en: "Jacket", unita: "" },
    ingombroGuaina: { it: "Dimensioni del rivestimento", en: "Jacket dimensions", unita: "mm" },
    viteria: { it: "Viteria", en: "Screws", unita: "" },
    guarnizione: { it: "Guarnizione", en: "Gasket", unita: "" },
    tenuta: { it: "Grado di protezione", en: "Ingress protection", unita: "" },
  },
  famiglie: {
    twistable: {
      generali: {
        pMax: TFTG_PRESSURE.max,
        pOp: TFTG_PRESSURE.operating,
        tolleranzaLunghezza: "± 2 %",
        viteria: "Inox, adatta alla flangia / Stainless steel, to suit the flange",
        guarnizione: "Gomma siliconica / Silicone rubber / NBR",
        rivestimento: "Gomma siliconica MIL-S-23586 / Silicone rubber MIL-S-23586",
      },
      righe: [
        ...Object.entries(TFTG).map(([wr, r]): Riga => ({ misura: wr, fonte: r.code, dati: { il_m: r.il, cw: r.cw, rE: r.rE, rH: r.rH, twist: r.twist, ingombroGuaina: r.jacket.replace(/(\d)\.(\d)/g, "$1,$2") } })),
        ...Object.entries(TFTG).flatMap(([wr, r]) => TFTG_LENGTHS.map((L): Riga => ({ misura: wr, lunghezza: L, fonte: r.code, dati: { rl: r.rl[L] } }))),
        ...Object.entries(TFTG_WEIGHT_G).map(([code, g]): Riga => ({ codice: code, dati: { peso: g } })),
      ],
    },
    seamless: { generali: {}, righe: Object.entries(TLFX_SHEET).map(([wr, r]): Riga => ({ misura: wr, fonte: r.code, dati: { il_m: r.il, vswr: r.vswr, rE: r.rE, rH: r.rH } })) },
    bend: { generali: {}, righe: BENDS.map((b): Riga => ({ misura: b.wr, piano: b.plane, angolo: 90, fonte: `${b.plane === "H" ? "TCH" : "TCE"}-${b.wr.replace("WR-", "WR")}`, dati: { ...(b.il != null ? { il: b.il } : {}), vswr: b.vswr } })) },
    twist: { generali: {}, righe: [] },
    offset: { generali: {}, righe: [] },
    straight: { generali: {}, righe: rigid(TGR) },
    transition: { generali: {}, righe: TTG.filter((t) => t.vswr != null).map((t): Riga => ({ misura: t.wr, misura2: t.wr2, lunghezza: t.L, fonte: t.code, dati: { vswr: t.vswr! } })) },
    termination: { generali: {}, righe: rigid(TR) },
    pressure: { generali: {}, righe: rigid(TGP) },
    spacer: { generali: {}, righe: rigid(TSP) },
  },
};
writeFileSync(new URL("../src/data/prodotti.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log("scritto src/data/prodotti.json");
