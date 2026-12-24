import { DOMINI, type Sito } from "@/i18n/domini";

/** llms.txt di ogni dominio: italiano sul .it, inglese sul .com. */
export function llmsTxt(sito: Sito): string {
  const base = DOMINI[sito];
  return sito === "it" ? IT(base) : EN(base);
}

const IT = (base: string) => `# Tecnolambro – Microwave Components

> Tecnolambro progetta, costruisce e collauda guide d'onda e componenti a microonde dal 1987 a Miradolo Terme (PV), Italia. Nessun prezzo online: ogni ordine è una richiesta di preventivo, con risposta in 24/48 ore.

TECNOLAMBRO S.A.S. DI MARCO PASQUINI & C. · P.IVA e C.F. 08639310153 · REA MI-1239800
Stabilimento: Via degli Spinedi 20, 27010 Miradolo Terme (PV) · Sede legale: Via Privata delle Betulle 1, 20078 San Colombano al Lambro (MI)
Telefoni: +39 0382 75385 · +39 375 989 4224 · +39 375 577 1084 · Email: info@tecnolambro.it

## Pagine
- [Prodotti](${base}/prodotti): guide d'onda flessibili twistabili e seamless, curve piano E e H, twist, disassati, tratti rigidi, transizioni, terminazioni, pressurizzatori, spessori
- [Configuratore 3D](${base}/configuratore): scegli tipo, misura WR, flange 1 e 2, lunghezza e trattamenti interno/esterno, poi chiedi il preventivo
- [Flange](${base}/flange): flange IEC, EIA e MIL per misura WR
- [Su misura](${base}/su-misura): componenti su disegno del cliente
- [Azienda](${base}/azienda): storia, certificazioni ISO 9001 e ISO 14001, trattamenti
- [Contatti e preventivo](${base}/contatti)
- [English, español, 中文, Deutsch](${DOMINI.com})
`;

const EN = (base: string) => `# Tecnolambro – Microwave Components

> Tecnolambro has designed, built and tested waveguides and microwave components since 1987 in Miradolo Terme (PV), Italy. No online prices: every order is a quote request, answered within 24/48 hours.

TECNOLAMBRO S.A.S. DI MARCO PASQUINI & C. · VAT and tax code 08639310153 · REA MI-1239800
Factory: Via degli Spinedi 20, 27010 Miradolo Terme (PV), Italy · Registered office: Via Privata delle Betulle 1, 20078 San Colombano al Lambro (MI), Italy
Phone: +39 0382 75385 · +39 375 989 4224 · +39 375 577 1084 · Email: info@tecnolambro.it

## Pages
- [Products](${base}/products): twistable and seamless flexible waveguide, E and H plane bends, twists, offsets, rigid waveguide, transitions, terminations, pressurizers, spacers
- [3D configurator](${base}/configurator): choose type, WR size, flanges 1 and 2, length and internal/external finish, then request a quote
- [Flanges](${base}/flanges): IEC, EIA and MIL flanges by WR size
- [Custom parts](${base}/custom): components built to customer drawings
- [Company](${base}/company): history, ISO 9001 and ISO 14001 certifications, finishes
- [Contact and quotes](${base}/contact)
- Other languages: [Italiano](${DOMINI.it}) · [Español](${base}/es) · [中文](${base}/zh) · [Deutsch](${base}/de)
`;
