# Fonti dei dati (documento interno, non pubblicato)

Da quale documento arriva ogni dato di `src/data`. Sono citati solo documenti di catalogo Tecnolambro
generici e documenti di norma. Aggiornato il 24/11/2026; regola della tabella ditta aggiunta il 20/12/2026.

## Regola: vince la tabella della ditta (decisa dal titolare, 20/12/2026)

Dove la tabella «Caratteristiche elettriche» appesa in ditta (guida flessibile SEAMLESS e TWISTABILE, foto
`00_MATERIALE/FOTO-NUOVE-18-12/_tabelle-NON-PUBBLICARE-solo-verifica.jpg`, da NON pubblicare) ha un valore, sul sito
vale quello. Datasheet di assiemi e dati Apex non vincono mai sulla tabella della ditta. Dove la tabella della
ditta non ha il valore, il dato resta com'è e va nell'elenco delle domande.

- Bande: `SIZES` in `waveguides.ts` (tutte e 14 le misure; WR-159 corretta a mano sulla tabella, da confermare).
  Chi legge `wr.ts` (file generato da Apex, non si modifica) per mostrare la banda passa da `bandaDitta()`.
- Seamless: `SEAMLESS_TABLE`, `DIM_TABLE` e la famiglia `seamless` di `prodotti.json` (WR-112/137/284: VSWR 1,07,
  0,25 · 0,20 · 0,15 dB/m).
- Twistabile: `TWIST_TABLE`, e la perdita di `TFTG` (`catalogo-ditta.ts`) e della famiglia `twistable` di
  `prodotti.json` per R320, R140, R120, R100.
- I PDF dei datasheet originali in `public/schede/*` non si modificano: sono documenti di assiemi specifici.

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
- 20/12/2026 (sera), tabella della ditta applicata ovunque (REPORT-DATI-20-12.md): bande delle altre righe TLFX
  (TLFX-40, -120, -140, -180, -220, -320, -400); bande mostrate da scheda prodotto, configuratore semplice e PDF
  flange (prima Apex, ora `bandaDitta()`); seamless WR-112/137 VSWR 1,08 → 1,07, WR-284 0,05 → 0,15 dB/m e VSWR
  1,05 → 1,07 (`prodotti.json`); twistabile perdita TFTG-320 2 → 2,10, TFTG-140 0,8 → 0,90, TFTG-120 0,5 → 0,55,
  TFTG-100 0,4 → 0,42 (`catalogo-ditta.ts` e `prodotti.json`). Non cambiati: TFTG-260 e TFTG-180.

## Dati che mancano (sul sito: «su richiesta»)

- Dati elettrici della twistabile per WR-22, WR-159, WR-229, WR-284.
- Dati elettrici della seamless montata (tutte le misure tranne WR-90 nuda).
- Twist rigidi e disassati: nessun datasheet leggibile.
- Cast bend: nessuna quota pubblicabile.
- Guarnizioni e coperture: solo i codici elencati sopra.
