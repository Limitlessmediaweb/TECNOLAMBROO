# Report del 23/12/2026: Sito Tecnolambro WOW, seconda passata

**Anteprima (si apre, controllata alle 17:10):** https://tecnolambroooo-git-wow-22-12-limitlessmediaweb.vercel.app
Ramo `wow-22-12`, ultimo commit `bf72c17`. **Produzione non toccata:** nessun merge su `main`, nessun deploy sul dominio.
Dati tecnici non modificati (regole di `src/data/FONTI.md`).

## 1. Cosa ho fatto

**Anteprima.** I «3 deployments failed» erano un solo commit, `6210a9f` (un commento JSX scritto male), costruito da **tre progetti Vercel collegati allo stesso repository** (`tecnolambroo`, `tecnolambrooo`, `tecnolambroooo`): un errore, tre avvisi. Il commit dopo (`e7550e4`) era già andato a buon fine su tutti e tre. Build locale pulita (379 pagine). I due commit di oggi sono verdi sull'anteprima; home, /en, /azienda, /flange/UBR-100 e /shop/richiesta rispondono 200.

**3D nella home: «Cosa succede dentro una guida d'onda».** Sezione nuova tra i prodotti e il configuratore.
- Un tratto dritto **WR-90 in ottone con due flange IEC-UBR 100**, costruito dallo stesso motore del configuratore: sezione 22,86 × 10,16 mm, parete e flangia vengono dai dati del sito, nel codice della scena non c'è nessuna quota scritta a mano.
- Scorrendo il pezzo ruota di poco più di un quarto di giro, la parete verso chi guarda diventa trasparente e dentro si vede avanzare **l'onda del modo TE10** (massima al centro del lato largo, zero sulle pareti strette), rame e azzurro come i colori del sito.
- Su PC il riquadro resta fermo mentre scorrono tre testi (il pezzo, il campo, perché la precisione conta). Su telefono scorre con la pagina, senza sezioni bloccate.
- Sotto: sezione interna, banda 8,2–12,5 GHz (quella della tabella della ditta), sigla della flangia, e la nota «ampiezza non in scala».
- Testi in 5 lingue.

Regole rispettate:
- **un solo renderer**, scaricato e acceso solo quando la sezione si avvicina allo schermo (700 px prima); disegna solo mentre è visibile;
- **telefono**: versione leggera (meno pixel, maglia dell'onda più rada); telefoni deboli, «risparmio dati» e dispositivi senza scheda video vedono l'**immagine statica** della stessa scena (30 KB);
- **«riduci movimento»**: sempre immagine statica;
- **fluidità misurata** con la scheda video vera: 61 fotogrammi al secondo in scorrimento a 1440 e a 390 px, zero fotogrammi lenti, console senza errori.

**Rifinitura.** Tutte le pagine girate a 1440 e 390 px (15 pagine: home it/en/de, azienda, prodotti, due famiglie, scheda WR-90, su misura, flange, scheda flangia, configuratore, contatti, richiesta, privacy): nessuno scorrimento orizzontale, nessun errore di console, nessun titolo con una parola sola a capo, nessun testo fuori schermo. Due cose corrette:
1. nelle schede flangia, dove il 3D non parte, la scritta «Il 3D non è disponibile su questo dispositivo» finiva **sopra** il pezzo: ora sta in basso su una fascia;
2. in «La tua richiesta» su telefono, l'avviso «Aggiungi almeno un pezzo o un file» era schiacciato in quattro righe accanto al pulsante: ora ha una riga sua.

### Lighthouse mobile, home

| | Prima (`e7550e4`) | Dopo (`bf72c17`) |
|---|---|---|
| Anteprima, PC scarico (ore 15, mediana di 3) | **98** · LCP 1,5 s · CLS 0 | non misurabile a PC scarico (vedi sotto) |
| Anteprima, stesse condizioni, giri alternati (5 mediane di 3) | 75 · 68 · 62 · 72 · 75 → media **70** | 69 · 65 · 68 · 71 · 93 → media **73** |
| Peso della pagina | 611 KiB | 614 KiB |
| CLS | 0 | 0 |

Dalle 16 il PC era occupato da altre sessioni (37 processi node, indice di velocità sceso da ~2300 a ~600) e anche la versione **vecchia** misurava 62–75. Per questo il confronto valido è quello alternato: vecchio e nuovo misurati uno dopo l'altro. Non c'è calo: +3 KiB di peso, e l'ultimo giro a PC più libero ha dato 93. Il motivo è che il 3D non viene nemmeno scaricato finché non si scorre. **Da rimisurare a PC scarico** per avere il numero pulito del «dopo».

## 2. Link e file

- Anteprima: https://tecnolambroooo-git-wow-22-12-limitlessmediaweb.vercel.app (la sezione è a metà home, dopo le flange)
- Contact sheet prima/dopo: `screenshots\23-12\contact-sheet-desktop-prima.jpg`, `-desktop-dopo.jpg`, `contact-sheet-mobile-prima.jpg`, `-mobile-dopo.jpg`; pagine singole `prima-*` e `dopo-*` nella stessa cartella; viste del 3D in `screenshots\23-12\lavoro\` (`prod-griglia.jpg`, `dev-griglia.jpg`, `correzioni.jpg`)
- Codice nuovo: `src/3d/guida-onda.ts`, `src/3d/config-guida.ts`, `src/components/home/Onda.tsx`, `GuidaOnda.tsx`, stile in `home-wow.css`, testi in `messages/*.json` (`homeV5.wave`)
- Immagine statica: `public/home/guida-onda-{720,1200}.webp` (`scripts/render-guida-onda.mjs`)
- Script: `scripts/prova-guida-onda.mjs` (prova con scheda video), `screenshots-23-12.mjs`, `contact-sheet-23-12.py`, `controllo-rifinitura.mjs`
- Lighthouse: `lighthouse/23-12-*.mediana.json` e relativi report HTML
- Commit: `7a956dd` (sezione 3D), `0a9a38e` (script), `bf72c17` (rifinitura), più quello di questo report

## 3. Cosa non è finito o è andato storto

- **Lighthouse «dopo» a PC scarico manca** (spiegato sopra).
- **Non visto su un telefono vero né su Safari/iPhone.** Le prove sono su Chromium con la scheda video del PC, anche in formato telefono. Su iPhone va guardato a mano.
- **Firefox non provato oggi.** Il 3D non dipende dalle animazioni CSS che a Firefox mancano, quindi dovrebbe andare; i tre testi restano tutti a piena luce invece di accendersi uno alla volta.
- **Log di Vercel non letti direttamente**: la CLI non è installata e l'accesso a Vercel da questa sessione non era autorizzato. La causa l'ho ricavata dallo stato dei deploy su GitHub e dal messaggio del commit di correzione.
- **Il visore delle schede flangia ha il fondo chiaro** anche nel tema scuro. È il visore tecnico con le quote: non l'ho scurito perché le quote sono disegnate per il fondo chiaro. Stona un po'.
- **Scelte mie da segnalare**: l'onda è disegnata a centro banda e la lunghezza del tratto (tre lunghezze d'onda, circa 112 mm) è calcolata con la formula da manuale partendo dal lato largo: non sono dati di catalogo e non compaiono come numeri nella pagina. Il colore dell'ottone e i riflessi sono solo resa grafica.
- `check:links` completo e i test e2e di configuratore e richiesta non rilanciati: nella richiesta ho cambiato solo due classi di impaginazione.
- **Email [REPORT CC] non inviata e bozza non creata**: Gmail non era autorizzato in questa sessione, né per l'invio né per le bozze. Il report è in LIMITLESS OS (pagina Report, risposta 201) e in questo file.
- La scansione di sicurezza HawkScan non è stata eseguita: su questo PC mancano programma e chiave.

## 4. Cosa serve

**Da Riccardo**
1. Guardare l'anteprima su PC e **su iPhone** e dire se la sezione 3D resta o va tolta.
2. Decidere se tenere **un solo progetto Vercel** collegato al repository: oggi sono tre, e ogni errore arriva come tre avvisi.
3. Dire se il visore delle schede flangia va rifatto scuro (lavoro a parte, tocca il motore delle quote).
4. Una misura Lighthouse a PC libero.

**Dal papà**
1. Conferma dei tre testi accanto al 3D, in particolare: «Un gradino tra due flange o una parete fuori quota rimanda indietro una parte del segnale. Per questo le nostre guide escono dall'officina collaudate una per una.»
2. Conferma che per una WR-90 di esempio vanno bene **ottone** e **flange UBR 100** (o indicare materiale e flangia che preferisce mostrare).
3. Restano aperte le voci del 22/12: didascalie di «Dentro l'officina», serie TFTG R260/R180, flange CPR sulla twistabile, numero di misure seamless, celle «Su richiesta».

## 5. Cosa propongo dopo

1. Lo stesso pezzo in 3D, piccolo, in testa alla pagina **/prodotti** al posto di una foto, riusando la scena.
2. Una seconda vista con **due flange accostate e disallineate**, per far vedere la riflessione: è il discorso sul collaudo reso visibile. Serve prima l'ok del papà sul testo.
3. Unificare i tre progetti Vercel.
4. Dopo l'ok, il merge su `main` lo fa Riccardo con la procedura di `REPORT-20-12.md`. Data proposta invariata: 7 gennaio 2027.
