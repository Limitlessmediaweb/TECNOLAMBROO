# Report del 22/12/2026: Sito Tecnolambro WOW

**Anteprima:** https://tecnolambroooo-git-wow-22-12-limitlessmediaweb.vercel.app
Worktree `..\20_SITO_tecnolambro-site_wow-22-12`, ramo `wow-22-12` (partito da `migliorie-19-12`, commit `9a7ebec`).
**Produzione non toccata**: nessun merge o push su `main`, nessun deploy sul dominio. L'anteprima resta `noindex`.
I dati tecnici non sono stati toccati (regole di `src/data/FONTI.md`).

---

## 1. Cosa ho fatto

Tutto il lavoro è sulla home, in 5 lingue (it, en, es, de, zh).

1. **Fascia fotografica a tutto schermo** subito dopo i numeri: foto vera d'archivio delle guide flessibili allineate per misura. Su PC si apre da riquadro a tutta larghezza mentre entra e scorre più lenta della pagina. Titolo: «Guide flessibili da WR-22 a WR-284».
2. **Sezione «Dentro l'officina»**: sei foto vere nell'ordine del lavoro (materiale, fresatura, formatura, saldatura, collaudo, imballo). Su PC la sezione resta ferma e la fila scorre in orizzontale mentre si scende, con una riga rame di avanzamento. Su telefono è una fila da scorrere col dito.
3. **Hero con profondità** (PC): scendendo il testo sale e sfuma, il pezzo 3D resta indietro e si avvicina. Struttura, poster e 3D dell'hero sono rimasti com'erano, quindi il primo caricamento non cambia.
4. **Riflesso rame che segue il mouse** sulle card di prodotti e flange (solo PC).
5. **«Perché Tecnolambro»**: due foto vere verticali (guide flessibili curvate con flangia, flangia montata) che scorrono a velocità diverse. Fresatura e collaudo sono passate in «Dentro l'officina», così nessuna foto è ripetuta.
6. **Foto**: 9 ritagli da `00_MATERIALE` (18/12, 21/11, archivio 2011 e 2021–22), tutti con la stessa resa di colore. Solo ritaglio, curve, viraggio e vignettatura: niente AI. Tutti sotto 185 KB, caricati solo quando servono. Script ripetibile: `scripts/foto-wow-22-12.py`.

**Prestazioni.** Il movimento legato allo scroll è tutto in CSS (`animation-timeline`), senza JavaScript e senza librerie. Non ho aggiunto nessun WebGL: resta l'unico renderer che c'era già. Con «riduci movimento» la pagina è ferma e completa.

| Lighthouse mobile, home (mediana di 3 giri) | Prima | Dopo |
|---|---|---|
| Anteprima Vercel: Performance | 73 | 71 |
| Anteprima Vercel: LCP · CLS | 2,0 s · 0 | 2,0 s · 0 |
| Locale: Performance | 68 | 67 |
| Locale: LCP · CLS | 2,4 s · 0 | 2,4 s · 0 |
| Accessibilità · Best practice | 100 · 100 | 100 · 100 |

La differenza di 1–2 punti viene dal TBT, che su questo PC oggi oscilla molto da un giro all'altro (da 900 a 1.570 ms sulla stessa pagina). Il 20/12 la stessa home misurava 80: oggi il PC era più lento, per questo ho rimisurato «prima» e «dopo» nello stesso momento.

**Controlli passati:** build di produzione, `tsc`, eslint sulla home, `i18n:check` (0 errori), `check:alt`, console senza errori su PC e telefono (it e en), nessuno scorrimento orizzontale a 1440 e 390 px, fila dell'officina misurata all'inizio, a metà e alla fine dello scorrimento.

## 2. Link e file

- Anteprima: https://tecnolambroooo-git-wow-22-12-limitlessmediaweb.vercel.app
- Codice nuovo: `src/components/home/Pellicola.tsx`, `Officina.tsx`, `Riflettore.tsx`, `home-wow.css`; modifiche in `HomeV5.tsx` e `messages/*.json`.
- Foto: `public/foto/wow/` (script `scripts/foto-wow-22-12.py`).
- Screenshot (cartella `screenshots/22-12/`, non in git):
  - `contact-sheet-desktop.jpg` e `contact-sheet-mobile.jpg`: gli effetti nei vari punti dello scroll
  - `prima-*` e `dopo-*`: hero e pagina intera, 1440 e 390 px
  - `provino-foto-wow.jpg`: le foto scelte dopo lo sviluppo
- Lighthouse: `lighthouse/prima-home-mobile.report.html`, `dopo-home-mobile.report.html`, `anteprima-migliorie-19-12-mobile.report.html`, `anteprima-wow-22-12-mobile.report.html`.
- Commit: `62aea69` (foto), `5257ca6` (sezioni ed effetti), più quello di questo report.

## 3. Cosa non è finito o è andato storto

- **Firefox non provato**: il browser di prova non è installato su questo PC. Firefox non supporta ancora queste animazioni CSS, quindi mostra la versione ferma (foto intere, fila da scorrere a mano). È la stessa versione che ho verificato con «riduci movimento», ma su Firefox vero non l'ho vista.
- **Safari / iPhone vero non provato**: i controlli sono su Chromium in formato telefono. Va guardata l'anteprima su un iPhone.
- **Solo la home**: /azienda, /prodotti e le schede non hanno effetti nuovi.
- **Nessun video nell'hero**: l'unico video vero adatto (`IMG_8180`, la flessibile che si piega) dura 3 secondi, è mosso e inquadra anche pavimento e scarpe. Non l'ho usato. I video in `video-sito` sono generati e non li ho usati come riprese vere.
- **Foto «guide flessibili curvate»** in «Perché Tecnolambro»: viene da un telefono del 2022 ed è un po' morbida a schermo grande.
- `check:links` completo (2.009 pagine) e i test e2e del configuratore non li ho rilanciati: ho aggiunto un solo link interno (`/azienda#officina`, l'ancora esiste) e non ho toccato configuratore né moduli.
- **Email [REPORT CC] non inviata e bozza non creata**: in questa sessione Gmail non era autorizzato, né per l'invio né per le bozze. Il report è in LIMITLESS OS (pagina Report, risposta 201) e in questo file.
- L'installazione nel worktree ha richiesto `npm ci`: il collegamento alla cartella `node_modules` del progetto principale faceva fallire la build.

## 4. Cosa serve da Riccardo

1. **Guardare l'anteprima su PC e su iPhone** e dire se la fila orizzontale dell'officina piace o se è troppo lunga (sono 6 foto; si accorcia togliendone una).
2. **Far confermare al papà le sei didascalie** di «Dentro l'officina». Le ho scritte descrivendo le foto, ma tre frasi sono affermazioni sul processo:
   - «Le parti rigide si ricavano dal pieno» (foto della fresatura)
   - «Ai banchi di saldatura le flange vengono unite alla guida»
   - «Tubi di ottone a sezione rettangolare, pronti per il taglio a misura»
3. **Ok all'uso della foto d'archivio del 2011** nella fascia grande (c'è la dicitura «Foto d'archivio Tecnolambro»).
4. Decidere se questa versione va in produzione (vedi punto 5).

### Cosa manca per andare online con questa versione

Il sito è già online su tecnolambro.it con la versione precedente (e tecnolambro.com ci reindirizza). Per pubblicare questa:

| Voce | Cosa manca | Chi |
|---|---|---|
| **Testi** | Conferma delle didascalie dell'officina (punto 2). Traduzioni es, de, zh da far rileggere a un madrelingua, come il resto del sito | papà · traduttore |
| **Foto** | Foto vere di Twist e flessibile twistabile su fondo grigio (ultime due provvisorie, `PROVVISORIE.md`). Una foto nitida di guide flessibili finite per sostituire quella del 2022. Facoltativo: un video orizzontale di 8–15 secondi di una macchina in funzione, per l'hero | Riccardo |
| **Dati** | Decisioni ancora aperte dal 20/12: serie TFTG (R260 e R180), flange CPR sulla twistabile WR-187/137, numero di misure seamless, celle «Su richiesta» (`DATI-DA-CHIEDERE.md`), coordinate della sede | papà |
| **Dominio** | Nessun blocco: tecnolambro.it è attivo. Resta da decidere se passare a tecnolambro.com come dominio principale (mappato in `REPORT-SEO-20-12.md`, non fatto). Search Console: codice di verifica e invio della sitemap | Riccardo |
| **Prove** | Anteprima su iPhone e su Firefox. Una richiesta di preventivo vera dal sito dopo la pubblicazione | Riccardo |

**Data proposta: giovedì 7 gennaio 2027.** La ditta riapre dopo l'Epifania, il papà può confermare le didascalie in pochi minuti e un cambio della home non cade nei giorni di chiusura. Se le conferme arrivano prima si può anticipare: tecnicamente questa versione è pronta.

## 5. Cosa propongo dopo

1. Portare lo stesso linguaggio su **/azienda** (apertura con la foto della sede a tutto schermo, galleria dell'officina con lo stesso scorrimento) e su **/prodotti**.
2. **Girare 2–3 clip orizzontali vere** in officina (avvolgitrice, fresa, banco di collaudo): con una clip buona l'hero può avere il video dietro al pezzo 3D.
3. Rifare le foto dei pezzi finiti con luce uguale, per sostituire quelle da telefono.
4. Dopo l'ok, il merge su `main` lo fa Riccardo con la procedura di `REPORT-20-12.md` (ultimo paragrafo), usando `wow-22-12` al posto di `migliorie-19-12`.

## 6. Com'è stato lavorare con questo modello (Fable)

- **Velocità**: da zero all'anteprima online in una sessione sola, comprese scelta delle foto, sviluppo, 5 lingue e misure. I tempi morti sono stati installazione e build (circa 10 minuti in tutto).
- **Qualità**: gli effetti hanno funzionato quasi al primo colpo e le prestazioni sono rimaste uguali, perché ho scelto animazioni CSS invece di aggiungere librerie.
- **Errori**: tre, tutti trovati dai controlli e corretti: il collegamento a `node_modules` che rompeva la build, il server avviato senza la variabile SWC, e la fila dell'officina che partiva 84 px in anticipo (contava lo spazio dell'header).
