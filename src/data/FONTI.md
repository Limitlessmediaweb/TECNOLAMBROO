# Fonti dei dati (documento interno, non pubblicato)

Da quale documento arriva ogni dato di `src/data`. Sono citati solo documenti di catalogo Tecnolambro
generici e documenti di norma. Aggiornato il 24/11/2026.

## `catalogo-ditta.ts`

| Dato | Fonte |
|---|---|
| `TFTG` (perdita, return loss a 600/900/1200 mm, potenza, raggi minimi, torsione, guaina, flange a catalogo) | `DATASHEET FLEX TWIST/DATASHEET FLEXTWIST EXAMPLE/TFTG-R<n>-WR<n>-WG<n>.pdf`, 10 file, tutte le pagine |
| `TFTG_LENGTHS`, `TFTG_PRESSURE` | gli stessi 10 file |
| `FLANGE_LETTER` (D, E, F, G) | confronto tra codice e flange scritte negli stessi file. H e I non confermate |
| `TLFX_SHEET` WR-90 | `DATASHEET FLEX/R100 Flessibile/TLFX-100.pdf` |
| `BENDS` | `DATASHEET CURVE …/Curve PE PH/`: `esempi gomito r100 wr90.pdf`, `TCE-120-50-GG.pdf`, `TCH-220-50-FG.pdf`, `TCH-260-50-GG.pdf`, `TCE-320-60-GG.pdf`, `TCH-320-40-FG.pdf`, `TCE-70-50-DE.pdf` |
| `COVERS` | `DATASHEET COPERTURE/Copertura … TCF100.pdf`, `TCF140`, `TCF320`, `TCF48` |
| `GASKETS` | `DATASHEET Guarnizioni/PDR 100 guarnizione.pdf`, `cpr90gfull.pdf`, `CPR284 FULL HALF.pdf` |
| `CAST_BEND_SIZES` | nomi delle cartelle `Cast bend/cast bend wr284` e `cast bend R40` (nessuna quota pubblicata) |

## `flanges.ts`

| Dato | Fonte |
|---|---|
| Quote di tutte le flange (lato, interassi, diametro dei fori, spessore) | SPINNER TD-00077 Issue G, solo come verifica di misure standard IEC / MIL / EIA |
| Numero di fori delle tonde UAR/PAR/CAR (8 per R32 e R48, 6 per R58) | IEC 60154-2 ed. 3.0 |
| Flange «consigliate» per la twistabile | famiglie a catalogo in `TFTG` |

## Verifiche fatte

- Bande di frequenza dei datasheet TFTG uguali a quelle di `waveguides.ts` per tutte le 10 misure.
- 18/12/2026, tabella dimensioni seamless (`DIM_TABLE`) allineata ai disegni della ditta su richiesta del titolare:
  - TLFX-32 (WR-284, `WR284 R32 DIMENSIONI FLEX SEAMLESS.pdf`): B 39,2 → 39,4. A, C, D, P e tolleranza ±0,3 già uguali.
  - TLFX-48 (WR-187, `WR187 R48 DIMENSIONI FLEX SEAMLESS.pdf`): A 54,4 → 54,2 · B 26,7 → 26,3 · C 48 → 48,5 · D 20,4 → 20,7 · P 2,5 → 2,8. Tolleranza ±0,25 già uguale.
  - TLFX-100 (WR-90, `TLFX-100.pdf`): A 27,9 → 28 · B 13,8 → 13,6 · C 23,9 → 24 · D 9,4 → 9,6. r 3, R 5, perdita 0,30 dB/m, VSWR 1,07 e raggi minimi 20/38 mm già uguali.
  - Non cambiati: TLFX-100 il datasheet dà ±0,30 sulle quote esterne e ±0,20 su quelle interne (la tabella ha una sola colonna, resta ±0,2); banda 8,2–12,5 GHz sul datasheet contro 8,2–12,4 del sito (banda standard WR-90, usata in tutto il sito). Le altre righe non hanno un datasheet con cui confrontarle.

- 20/12/2026, bande di `DIM_TABLE` confrontate con i datasheet di `DATASHEET FLEX` e con la tabella «Caratteristiche elettriche»
  appesa in ditta (foto del 18/12): TLFX-70 5,8–8,5 → 5,38–8,18 (`TGRF-70-600-DF-DF.pdf`, `TGF-70-350-DF.EF.pdf`) ·
  TLFX-84 7,0–10 → 6,58–10,0 (`TGRF-84-*.pdf`, `TGFG-84-*.pdf`) · TLFX-100 8,2–12,4 → 8,2–12,5 (`TLFX-100.pdf`).
  Le altre righe TLFX non hanno un datasheet leggibile: restano come sono (differenze elencate in REPORT-20-12.md).
  `src/data/wr.ts` (bande Apex, file generato) NON toccato: decisione del titolare.

## Dati che mancano (sul sito: «su richiesta»)

- Dati elettrici della twistabile per WR-22, WR-159, WR-229, WR-284.
- Dati elettrici della seamless montata (tutte le misure tranne WR-90 nuda).
- Twist rigidi e disassati: nessun datasheet leggibile.
- Cast bend: nessuna quota pubblicabile.
- Guarnizioni e coperture: solo i codici elencati sopra.
