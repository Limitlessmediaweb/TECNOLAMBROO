# Allineamento dei dati alla tabella della ditta (20/12/2026, sera)

Regola del titolare: **dove la tabella appesa in ditta ha un valore, vale quello**. Ramo `migliorie-19-12`, partito
da `git pull` (già aggiornato, `REPORT-SEO-20-12.md` presente, nessun merge).

Ogni numero è stato controllato sulla foto `00_MATERIALE/FOTO-NUOVE-18-12/_tabelle-NON-PUBBLICARE-solo-verifica.jpg`
prima di scriverlo: le bande, la seamless (VSWR e attenuazione di WR-112/137/284) e la twistabile (R320 … R32)
coincidono con i valori del prompt.

## Com'era prima

- `SIZES`, `TWIST_TABLE` e `SEAMLESS_TABLE` (`src/data/waveguides.ts`) avevano **già** i valori della ditta: non toccati.
- Le pagine famiglia (twistabile, seamless e le altre), il configuratore semplice e il PDF flange mostravano invece le
  **bande Apex** di `src/data/wr.ts` (es. WR-137 5,85–8,2 invece di 5,38–8,18).
- `DIM_TABLE` aveva ancora 7 bande diverse dalla ditta.
- Perdita della twistabile e dati della seamless nella scheda prodotto/datasheet (`prodotti.json`, che è il file che
  il sito legge davvero, e `catalogo-ditta.ts`, che è la sua fonte) diversi dalla ditta in 7 punti.

## Righe cambiate

### Bande

`src/data/wr.ts` (file generato da Apex) **non** è stato modificato. Nuova funzione `bandaDitta()` in `waveguides.ts`:
per le 13 misure della tabella della ditta restituisce la banda di `SIZES`; per le altre (WR-159 e da WR-340 in su)
quella di `wr.ts` come prima.

| File | Prima | Dopo |
|---|---|---|
| `src/components/schede/SchedaProdotto.tsx:124` (tabella «Misure» delle pagine famiglia) | `w.fMin`–`w.fMax` (Apex) | `bandaDitta(w.id, w)` |
| `src/components/configuratore/ConfiguratoreSemplice.tsx:335` (scelta della misura) | `w.fMin`–`w.fMax` (Apex) | `bandaDitta(w.id, w)` |
| `src/3d/disegno/flangia-pdf.ts:242` (PDF flange, strumento interno) | `w.fMin`–`w.fMax` (Apex) | `bandaDitta(wr, w)` |

Effetto sulle pagine (testi letti dalle schermate prima/dopo):

| Misura | Prima (Apex) | Dopo (ditta) |
|---|---|---|
| WR-22 | 33–50 | 33–50,1 |
| WR-28 | 26,5–40 | 26,4–40,1 |
| WR-34 | 22–33 | 21,7–33 |
| WR-42 | 18–26,5 | 17,6–26,7 |
| WR-51 | 15–22 | 14,5–22 |
| WR-62 | 12,4–18 | 11,9–18 |
| WR-75 | 10–15 | 9,84–15 |
| WR-90 | 8,2–12,4 | 8,2–12,5 |
| WR-112 | 7,05–10 | 6,58–10 |
| WR-137 | 5,85–8,2 | 5,38–8,18 |
| WR-187 | 3,95–5,85 | 3,94–5,99 |
| WR-229 | 3,3–4,9 | 3,22–4,9 |
| WR-284 | 2,6–3,95 | 2,6–3,95 (uguale) |

`src/data/waveguides.ts`, `DIM_TABLE`:

| Riga | Prima | Dopo |
|---|---|---|
| TLFX-40 (WR-229) | 3,2–4,9 | 3,22–4,9 |
| TLFX-120 (WR-75) | 10,0–15,0 | 9,84–15,0 |
| TLFX-140 (WR-62) | 12,4–18,0 | 11,9–18,0 |
| TLFX-180 (WR-51) | 15,0–22,0 | 14,5–22,0 |
| TLFX-220 (WR-42) | 18,0–26,5 | 17,6–26,7 |
| TLFX-320 (WR-28) | 26,5–40,0 | 26,4–40,1 |
| TLFX-400 (WR-22) | 33,0–50,0 | 33,0–50,1 |

Già allineati e quindi non toccati: configuratore 3D (`PremiumConfigurator`, legge `SIZES`), ricerca per banda
(`BandFinder`/`sizesFor`, legge `SIZES`), schede `/prodotti/guida-flessibile/wr-*` e il loro JSON-LD
(`minValue`/`maxValue` da `SIZES`, controllato sulla build: WR-137 5.38/8.18), FAQ, sitemap, datasheet del configuratore
(`datasheet-fields.ts`, legge `SIZE_BY_WR`).

### Seamless (`src/data/prodotti.json`, famiglia `seamless`, dati della scheda/datasheet)

| Misura | Prima | Dopo |
|---|---|---|
| WR-112 | VSWR 1,08 · 0,25 dB/m | VSWR **1,07** · 0,25 dB/m |
| WR-137 | VSWR 1,08 · 0,20 dB/m | VSWR **1,07** · 0,20 dB/m |
| WR-284 | VSWR 1,05 · 0,05 dB/m | VSWR **1,07** · **0,15** dB/m |

Nel campo interno `fonte` c'è scritto che il valore arriva dalla tabella della ditta, con i vecchi valori dei
datasheet. `SEAMLESS_TABLE` e `DIM_TABLE` avevano già 1,07 / 0,25 · 0,20 · 0,15. I PDF di `public/schede/*` non sono
stati toccati.

### Twistabile (perdita dB/m)

| Codice | `catalogo-ditta.ts` (`TFTG.il`) | `prodotti.json` (`il_m`) |
|---|---|---|
| TFTG-320 (R320, WR-28) | 2 → **2,1** | 2 → **2,1** |
| TFTG-140 (R140, WR-62) | 0,8 → **0,9** | 0,8 → **0,9** |
| TFTG-120 (R120, WR-75) | 0,5 → **0,55** | 0,5 → **0,55** |
| TFTG-100 (R100, WR-90) | 0,4 → **0,42** | 0,4 → **0,42** |

Già uguali alla ditta: TFTG-48 0,17 · TFTG-70 0,30 · TFTG-84 0,36 · TFTG-220 1,20. `TWIST_TABLE` era già allineata.

### Testi e documentazione

- Nessun testo del sito (5 lingue) dice che i valori sono «di datasheet»: nessuna nota da cambiare.
- `src/data/FONTI.md`: nuova sezione «Regola: vince la tabella della ditta (20/12/2026)» e la voce delle modifiche di oggi.
- Commenti aggiornati in `waveguides.ts` (DIM_TABLE) e `catalogo-ditta.ts` (TFTG).
- Nuovo `scripts/screenshots-dati-20-12.mjs` (schermate prima/dopo).

## NON cambiato (la ditta non ha il valore o non era nel prompt)

- **TFTG-260 (R260, WR-34) e TFTG-180 (R180, WR-51)**: lasciati come sono (1,5 e 1 dB/m), come chiesto.
  Nota: sulla foto la tabella twistabile ha anche queste righe, **R260 1,50** e **R180 1,10**, però senza
  l'evidenziatore giallo che hanno le altre. R260 coincide già, R180 sul sito resta 1 (ditta 1,10?).
- **R400 (WR-22)**: sulla foto 2,30 dB/m, uguale a `TWIST_TABLE`. La twistabile WR-22 non ha dati in `prodotti.json`: niente da cambiare.
- **WR-159**: la banda sulla tabella è corretta a mano (sembra 4,64–7,05, sulla seamless è scritto «6.64» corretto
  a penna). `SIZES` ha 4,64–7,05 (configuratore, schede), mentre la pagina famiglia twistabile mostra ancora la banda
  Apex 4,9–7,05: oggi il sito dà **due bande diverse per WR-159**. Non l'ho toccata perché nel prompt manca.
- **Seamless delle altre misure** (WR-22, 28, 42, 51, 62, 75, 90, 187, 229): `SEAMLESS_TABLE` ha già i valori della
  ditta. In `prodotti.json` la seamless ha dati solo per WR-90 (TLFX-100: 1,07 e 0,30, uguali alla ditta) e per le tre misure sopra.
- **Righe TLFX senza tabella ditta**: quote meccaniche (A, B, C, D, P, r, R, tolleranze) e TLFX-180 senza quote; nessun cambio.
- **WR-34 e WR-159 seamless**: anche la tabella della ditta è vuota. Sulla pagina seamless resta visibile il
  segnaposto «[DA COMPLETARE – foto/scheda: VSWR, attenuazione e potenze di WR-34 e WR-159]» (c'era già prima).
- `src/data/wr.ts` (Apex, generato) e i PDF `public/schede/*`: non modificati, come da regole.
- Modulo preventivo: non toccato.

## Domande aperte per il papà

1. **R180 (WR-51) twistabile**: la tabella dice 1,10 dB/m, il datasheet TFTG-180 dice 1,0. Va bene 1,10?
2. **R260 (WR-34) twistabile**: 1,50 sulla tabella e sul sito, confermi? (la riga non è evidenziata)
3. **WR-159**: la banda giusta è 4,64–7,05 GHz? (sulla tabella è corretta a penna). Se sì, la metto anche nelle pagine famiglia.
4. **Seamless WR-112, WR-137, WR-284**: i datasheet degli assiemi (TGRF-84, TGRF-70, TGFG-32) dicono VSWR 1,08 /
   1,08 / 1,05 e 0,05 dB/m per WR-284. Ora il sito mostra 1,07 e 0,15 della tabella. Confermi che il valore
   «di famiglia» è quello della tabella?
5. **Seamless WR-34 e WR-159**: esistono VSWR, attenuazione e potenze? Oggi «su richiesta».
6. **Twistabile R400 (WR-22)**: 2,30 dB/m, confermi? E i dati della twistabile per WR-22, 159, 229, 284 nella scheda (oggi «su richiesta»)?

## Controlli

| Controllo | Esito |
|---|---|
| `npx tsc --noEmit` | ok |
| `npx eslint src` | ok (0 errori; 2 avvisi già presenti in `opengraph-image.tsx`) |
| `npm run i18n:check` | ok, 0 errori, 0 avvisi |
| `npm run build` | ok |
| `npm run check:links` (su `next start`) | ok, 2009 pagine, nessun link rotto |
| `npm run catalogo:check` | ok, 0 errori (14 avvisi sulle foto delle finiture, già presenti) |

Nota tecnica: `next dev` non partiva per un problema di permessi sulla cache SWC (`C:\Users\ricca\AppData\Local\swc`).
Risolto solo per la sessione con `SWC_NATIVE_BINDING_CACHE=C:\Users\ricca\.swcc`. Nessun file del progetto cambiato per questo.

## Schermate (`screenshots/20-12-dati/`, desktop 1440, fuori da git)

- `scheda-wr137-prima.png` / `-dopo.png`: uguali (la scheda leggeva già `SIZES`: 5,38–8,18, 0,30 e 0,20 dB/m).
- `configuratore-prima.png` / `-dopo.png`, `configuratore-banda-dopo.png`, `configuratore-riepilogo-dopo.png`: il
  configuratore leggeva già `SIZES`, quindi prima e dopo sono uguali (il passo banda è stato fotografato solo dopo).
- `seamless-prima.png` / `-dopo.png`: tabella «Misure» con le bande Apex → bande della ditta.
- `twistabile-prima.png` / `-dopo.png`: idem, 14 misure.
- `testi-prima.json` / `testi-dopo.json`: tutti i testi «GHz / dB/m» letti dalle pagine.
