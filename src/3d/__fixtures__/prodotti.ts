/**
 * DATI DI PROVA (parte B). Un prodotto per famiglia (più qualche variante), con i parametri che i
 * generatori 3D leggono. I dati veri arrivano da src/data/prodotti.ts (parte A).
 *
 * NOMI DEI PARAMETRI letti dal 3D (elenco completo e sinonimi in src/3d/parametri.ts):
 *   materiale     "ottone" | "alluminio" | "rame"
 *   lunghezza     mm, da faccia a faccia delle flange
 *   angolo        gradi (curve)            raggio  mm, sull'asse della guida (curve)
 *   gambaA/gambaB mm, tratti diritti prima e dopo la curva
 *   rotazione     gradi (twist)            il verso viene da Configurazione.verso
 *   passo / altezzaOnda  mm (ondulazione delle flessibili)
 *   wr2           misura del lato B (transizione)
 *   disassamento  mm (disassato)           piano  "E" | "H" (curve e disassati)
 *   diametroAttacco / altezzaAttacco  mm (presa gas del pressurizzatore)
 *   spessore      mm (spessore/shim)
 */
import type { Prodotto } from "@/data/types";

const PROVA = "dato di prova (parte B)";
const RIGIDE = ["WR-62", "WR-75", "WR-90", "WR-112", "WR-137"];

export const PRODOTTI: Prodotto[] = [
  {
    id: "guida-diritta",
    famiglia: "guida-diritta",
    nome: "Guida diritta",
    misureWR: [...RIGIDE, "WR-229"],
    parametri: { materiale: "alluminio", lunghezza: 150 },
    flangeCompatibili: ["UG-39", "UBR100", "CPR90F", "PDR100", "UG-419", "UBR120", "UG-51", "CPR137G", "CPR229F"],
    fonte: PROVA,
  },
  {
    id: "curva-e",
    famiglia: "curva-e",
    nome: "Curva piano E",
    misureWR: RIGIDE,
    parametri: { materiale: "ottone", piano: "E", angolo: 90, raggio: 30, gambaA: 30, gambaB: 30 },
    flangeCompatibili: ["UG-39", "UBR100", "CPR90F", "UG-419", "UBR120", "UG-51", "CPR137G"],
    fonte: PROVA,
  },
  {
    id: "curva-h",
    famiglia: "curva-h",
    nome: "Curva piano H",
    misureWR: RIGIDE,
    parametri: { materiale: "ottone", piano: "H", angolo: 90, raggio: 45, gambaA: 30, gambaB: 30 },
    flangeCompatibili: ["UG-39", "UBR100", "CPR90F", "UG-419", "UBR120", "UG-51", "CPR137G"],
    fonte: PROVA,
  },
  {
    id: "curva-e-45",
    famiglia: "curva-e",
    nome: "Curva piano E 45°",
    misureWR: RIGIDE,
    parametri: { materiale: "ottone", piano: "E", angolo: 45, raggio: 40, gambaA: 25, gambaB: 25 },
    flangeCompatibili: ["UG-39", "UBR100", "UG-419", "UBR120", "UG-51"],
    fonte: PROVA,
  },
  {
    id: "twist",
    famiglia: "twist",
    nome: "Twist",
    misureWR: RIGIDE,
    parametri: { materiale: "ottone", rotazione: 90, lunghezza: 120 },
    flangeCompatibili: ["UG-39", "UBR100", "CPR90F", "UG-419", "UBR120", "UG-51", "CPR137G"],
    fonte: PROVA,
  },
  {
    id: "twist-45",
    famiglia: "twist",
    nome: "Twist 45°",
    misureWR: RIGIDE,
    parametri: { materiale: "ottone", rotazione: 45, lunghezza: 100 },
    flangeCompatibili: ["UG-39", "UBR100", "UG-419", "UBR120", "UG-51"],
    fonte: PROVA,
  },
  {
    id: "flessibile",
    famiglia: "flessibile",
    nome: "Guida flessibile",
    misureWR: ["WR-28", "WR-42", ...RIGIDE, "WR-187", "WR-229", "WR-284"],
    parametri: { materiale: "ottone", lunghezza: 300, passo: 3.2, altezzaOnda: 1.4 },
    flangeCompatibili: ["UG-599", "UG-595", "UG-39", "UBR100", "CPR90F", "UG-419", "UBR120", "UG-51", "CPR137G", "UAR48", "CPR229F", "UAR32"],
    fonte: PROVA,
  },
  {
    id: "twistabile",
    famiglia: "twistabile",
    nome: "Guida flessibile twistabile",
    misureWR: ["WR-28", "WR-42", ...RIGIDE, "WR-187"],
    parametri: { materiale: "ottone", lunghezza: 300, passo: 2.4, altezzaOnda: 1.1 },
    flangeCompatibili: ["UG-599", "UG-595", "UG-39", "UBR100", "CPR90F", "UG-419", "UBR120", "UG-51", "CPR137G", "UAR48"],
    fonte: PROVA,
  },
  {
    id: "transizione",
    famiglia: "transizione",
    nome: "Transizione",
    misureWR: ["WR-90", "WR-112"],
    parametri: { materiale: "alluminio", lunghezza: 100, wr2: "WR-75" },
    flangeCompatibili: ["UG-39", "UBR100", "UBR120", "UG-51", "UG-419"],
    fonte: PROVA,
  },
  {
    id: "terminazione",
    famiglia: "terminazione",
    nome: "Terminazione",
    misureWR: RIGIDE,
    parametri: { materiale: "alluminio", lunghezza: 80 },
    flangeCompatibili: ["UG-39", "UBR100", "CPR90F", "UG-419", "UBR120", "UG-51", "CPR137G"],
    fonte: PROVA,
  },
  {
    id: "pressurizzatore",
    famiglia: "pressurizzatore",
    nome: "Pressurizzatore",
    misureWR: RIGIDE,
    parametri: { materiale: "alluminio", lunghezza: 60, diametroAttacco: 8, altezzaAttacco: 14 },
    flangeCompatibili: ["UG-39", "UBR100", "CPR90F", "UG-419", "UBR120", "UG-51", "CPR137G"],
    fonte: PROVA,
  },
  {
    id: "disassato",
    famiglia: "disassato",
    nome: "Disassato",
    misureWR: RIGIDE,
    parametri: { materiale: "ottone", piano: "E", lunghezza: 150, disassamento: 20 },
    flangeCompatibili: ["UG-39", "UBR100", "UG-419", "UBR120", "UG-51"],
    fonte: PROVA,
  },
  {
    id: "spessore",
    famiglia: "spessore",
    nome: "Spessore",
    misureWR: RIGIDE,
    parametri: { materiale: "ottone", spessore: 10 },
    flangeCompatibili: ["UG-39", "UBR100", "CPR90F", "UG-419", "UBR120", "UG-51", "CPR137G"],
    fonte: PROVA,
  },
];
