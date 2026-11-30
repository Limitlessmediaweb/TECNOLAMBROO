# Consegna 30/11/2026 – versione per papà

**Anteprima (branch `base-immagini-29-11`, non produzione):**
https://tecnolambroooo-git-base-immagini-29-11-limitlessmediaweb.vercel.app
(deploy fisso di questa versione: https://tecnolambroooo-a2fd6aav5-limitlessmediaweb.vercel.app)

Commit: `5c0ca44`, `650d124`. `main` non toccato.

## Cosa ho TOLTO e perché

| Tolto | Perché |
|---|---|
| Foto generate `foto/officina-nuove/officina-1/2/3`, `chisiamo-esterno` | cambiavano la ditta: al loro posto le foto vere (`foto/officina/cnc`, `collaudo`, `montaggio-flange`, percorso con `journey/fresatura`, `collaudo`, `avvolgitrice`) |
| Sfondi `sfondi/wow-pressa`, `sfondi/bg-officina-notte` | immagini generate di un'officina che non è la nostra |
| Clip `video/officina-*` (chi siamo) e `video/hero-tunnel-*` (hero) | finte e pesanti (390 KB solo quella del telefono). In home ora **zero video** |
| Video in loop dell'hero su telefono | al telefono torna la foto delle flessibili, caricata con priorità alta |
| Riquadro «Video in arrivo» nel percorso | testo segnaposto: ora c'è la foto vera dell'avvolgitrice con la sua didascalia |
| Famiglie transizione, terminazione, pressurizzatore | richiesta: spente da `src/data/famiglie-attive.ts` (una riga per riaccenderle). Spariscono da home, /prodotti, configuratore (tipi, codici, datasheet, 3D) e sitemap; `/configuratore?tipo=transizione` ecc. e `/prodotti/terminazione` ecc. portano a /prodotti |
| Spessore dalle card della home | non ha un'immagine di studio: la serie di card resta uniforme. Resta in /prodotti e nel configuratore |
| Sezione «Settori» della home | ripetitiva, home più corta |
| I tre numeri (1987, 100%, 24/48 h) in «Chi siamo» | erano già identici nell'hero |
| Percorso desktop 880vh → 680vh | stessi capitoli e contenuti, meno rotellina |

File sorgente NON cancellati (restano in `public/`).

## Altre modifiche
- Hero e percorso «Segui il segnale» come in `bca9009`; il 3D dell'hero (solo computer) parte dopo il caricamento della pagina, a browser libero.
- Card prodotto: twistabile e twist con immagini di studio PROVVISORIE (vedi `PROVVISORIE.md`), griglia a 5 senza buchi (390, 768, 1024, 1440).
- /azienda: riquadro della sede orizzontale 16:9 con tutto l'edificio (PROVVISORIA).
- Header: hamburger sotto i 1100 px, logo sempre intero (prima «TECNOLAM»).
- Foto di oggi: cartella `00_MATERIALE/02_FOTO_OGGI_30-11/` (con `LEGGIMI.txt`) e `scripts/foto-vere.py` (solo luce e geometria, WebP desktop + telefono, foglio prima/dopo). Basta mettere `sede.jpg`, `prod-twistabile.jpg`, `prod-twist.jpg` e lanciare lo script.

## Controlli fatti sull'anteprima
- 11 pagine × 390 e 1440 px (+ home e prodotti a 768 e 1024): tutte 200, nessuno scroll orizzontale, logo intero.
- Nessun errore in console, nessun testo segnaposto, 240 link interni senza 404, traduzioni 5 lingue complete (`npm run i18n:check`: 0 errori).
- Test `scripts/sito-finale-e2e.mjs` (intro + «Salta», pagine, redirect, configuratore con disegno, preventivo con allegato fino alla conferma) a 390 e 1440: tutto ok; un controllo segnato ✗ è un falso allarme del test (prende il primo di due pulsanti «Rivedi intro»: lo screenshot mostra il pulsante visibile).
- Banner cookie presente e funzionante; footer con ragione sociale, P.IVA, privacy, cookie.

## Lighthouse telefono, prima/dopo (home)

| | Prima (f845676) | Dopo (650d124) |
|---|---|---|
| Peso al primo caricamento | 1.093 KiB | **510 KiB** (−53%) |
| Video scaricati | 1 (390 KB) | 0 |
| CLS | 0 | 0 |
| Accessibilità / Best practice | 100 / 96 | 100 / 96 |
| Performance, LCP, TBT | 90 · 3,4 s · 110 ms (11:37, PC scarico) | **non misurabile in modo affidabile oggi** |

Il PC oggi era molto carico (indice benchmark di Lighthouse ~900 invece di ~2000) e PageSpeed Insights ha la quota esaurita:
le esecuzioni ripetute sullo STESSO indirizzo davano punteggi da 50 a 94. Per questo non dichiaro raggiunti
gli obiettivi ≥95 / LCP < 2,5 s / TBT < 150 ms. SEO 69 in entrambe è normale: l'anteprima Vercel è `noindex`.
Report: `lighthouse/prima-30-11-telefono.report.*`, `lighthouse/dopo-30-11-telefono*.report.*`.

## Screenshot
`screenshots/consegna-30-11/` – 390 e 1440 px di home (hero, prodotti, chi siamo), /prodotti, /configuratore, /azienda (anche riquadro sede).
