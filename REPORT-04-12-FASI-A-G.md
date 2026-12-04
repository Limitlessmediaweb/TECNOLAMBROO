# Report 04/12/2026 – Fasi A-G (nuova home, niente quote, 3D generico)

Anteprima: https://tecnolambroooo-git-tecno-sessione-04-12-limitlessmediaweb.vercel.app
Branch `tecno-sessione-04-12`, commit `fd18bcd`. Il sito di produzione e il dominio non sono stati toccati.

## Cosa è cambiato

**Fase A – Home nuova.** Hero leggera con il pezzo 3D, due bottoni («Configura il tuo pezzo» / «Richiedi un preventivo in 24/48 ore»), blu del logo + rame, numeri grandi, sezioni chiare e scure alternate, animazioni leggere. Senza scheda video si vede un'immagine statica del pezzo. Tolte la vecchia hero «Segui il segnale» e l'intro pesante (file, video e immagini compresi).

**Fase B – Nessuna quota, 3D generico.**
- Tolte tutte le misure in mm/pollici da: 3D (righello e pulsante «Quote»), schede flangia, schede prodotto, tabelle tecniche, pagine WR, configuratore, datasheet del configuratore, disegno allegato alla richiesta, i 95 PDF scaricabili (rigenerati). I vecchi PDF «disegno» e «scheda» delle flange non sono più pubblicati.
- Dove serve compare la frase «Quote e tolleranze vengono indicate nel preventivo.» (5 lingue).
- 3D riacceso per tutte le 269 flange (prima 232 erano spente) e per tutti i prodotti; flange senza spessore (CPR-650/510/430/340) e «Altra flangia» hanno un 3D generico.
- Dove c'è un disegno Tecnolambro (37 flange) il 3D parte da quello; per il resto la base è il catalogo.
- Restano: WR/IEC/WG, GHz, dB, W/kW, VSWR, materiali, trattamenti, norme, gradi. Trattamenti e regole di verniciatura invariati.
- Nessun cliente, partner o logo di terzi nei testi e nei PDF.

**Fase C.** Privacy senza la nota «bozza» e allineata ai dati del modulo (messaggio libero, file allegati, fornitori: Vercel e Aruba). Cancellazione automatica dei file dopo 24 mesi già attiva nel codice (serve `CRON_SECRET` su Vercel). Footer con «Registro Imprese di Milano n. 08639310153». PEC invariata.

**Fase D.** Twist, flessibile twistabile e sede restano con immagini provvisorie (vedi `PROVVISORIE.md`). Cartella per le foto vere pronta: `00_MATERIALE\FOTO-NUOVE` (con `LEGGIMI.txt` e i nomi da usare).

**Fase E.** `REVISIONE-PRODOTTI.pdf` nella cartella del progetto: 13 prodotti e 269 flange per famiglia, con sigla, flange compatibili, trattamenti, casella «OK / da correggere» e spazio note.

**Fase F.** `ISTRUZIONI-SMTP-VERCEL.md`: passi per inserire a mano la password SMTP su Vercel (smtps.aruba.it, porta 465). Dominio e Aruba non toccati; la password non è mai stata vista.

## Lighthouse (build di produzione in locale)

| Pagina | Telefono | PC |
|---|---|---|
| Home | 91 | 99 |
| Prodotti | 91 | 100 |
| Famiglia twistabile | 91 | 100 |
| Curve | 90 | 99 |
| Configuratore | 91 | 98 |
| Flange | 91 | 100 |
| Flangia UBR-100 | 91 | 100 |
| Azienda | 92 | 100 |
| Contatti | 91 | 100 |
| Richiesta | 90 | 100 |

- Accessibilità 100 e Best practice 100 ovunque.
- Configuratore da telefono: su telefono e tablet il 3D ora parte al primo tocco (prima si vede un'immagine ferma con «Tocca per il 3D»). Nel giro standard è passato da 88 a 91; con la scheda video vera e CPU rallentata 4× da 61 a 88. Su PC il 3D parte da solo come prima.
- I punteggi da telefono oscillano di ±3 tra un giro e l'altro (home fra 89 e 91). Il limite che resta è il tempo di comparsa del contenuto principale (circa 3,3-3,7 s con rete lenta simulata), uguale su tutte le pagine.
- SEO 66-69 in locale solo perché la build è in modalità «non indicizzare» fino al lancio.

## Test

- `tsc` ed `eslint`: puliti. Traduzioni: 5 lingue complete.
- Playwright a 375, 768 e 1440 px (`scripts/fase6-e2e.mjs`): 26 pagine, 529 link interni, menu da telefono, 3 numeri di telefono, 404, configuratore fino all'invio del preventivo con allegato in modalità prova (a 375 e 1440), antispam. Tutto pulito, nessun errore in console.
- Controllo quote (`scripts/controllo-quote.mjs`): 0 quote e 0 nomi di terzi in tutte le pagine (5 lingue, tutte le schede flangia) e in 97 PDF di `public/`.
- Nel configuratore gli unici «mm» rimasti sono i valori che sceglie il cliente (lunghezza, gambe, spostamento, spessore) e il codice pezzo che li contiene: 29 segnalazioni, tutte di questo tipo.

## Screenshot

`test-output/fase-g-shots/`: `home-1440.png`, `home-375.png`, `home-alto-375.png`, `cfg-1440.png`, `cfg-375.png`, `flangia-1440.png`, `tw-1440.png`.

## Scelte da confermare

1. **Misure inserite dal cliente.** Nel configuratore il cliente sceglie ancora la lunghezza in mm e la rivede nel riepilogo, nella richiesta e nel datasheet («Lunghezza richiesta»). Non è una quota nostra, ma è l'unico punto dove si leggono dei mm.
2. **Return loss e VSWR.** Prima erano dati per lunghezza (300/600/1000 mm): ora c'è un solo «Return loss (min.)» (il valore più prudente) e «VSWR (max)».
3. **Dati tolti dal datasheet perché in mm:** raggi minimi di curvatura, ingombro guaina, tolleranza di lunghezza. Si rimettono in un attimo se il titolare li vuole.
4. **Privacy:** testo coerente con il modulo, ma una rilettura legale prima della pubblicazione resta consigliata.

## Cosa manca prima della pubblicazione

1. Variabili su Vercel (le inserisce Riccardo): `SMTP_PASS` e le altre SMTP, `CRON_SECRET`, Blob. Vedi `ISTRUZIONI-SMTP-VERCEL.md`.
2. Foto vere di twist, flessibile twistabile e sede in `00_MATERIALE\FOTO-NUOVE`.
3. Revisione del titolare su `REVISIONE-PRODOTTI.pdf` (da notare: sigla «TT» uguale per le tre transizioni; «SURTEC 650» compare come nome di trattamento).
4. Configuratore da telefono: l'immagine ferma mostra la flessibile argentata, il 3D parte in ottone: piccolo salto di colore da allineare.
5. Al lancio: `NEXT_PUBLIC_ALLOW_INDEXING=true` e togliere l'etichetta «Versione demo».
6. Pulizia (non urgente): componenti non più usati (`src/components/configuratore/**`, `Configurator.tsx`) e script di test vecchi che puntano a `/prodotti/tabelle`.

Nota: la scansione di sicurezza HawkScan non è stata eseguita (strumento e chiave non disponibili su questo PC).
