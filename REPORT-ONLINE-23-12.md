# Report del 23/12/2026 (sera): due correzioni e messa online di tecnolambro.it

**Online e verificato alle 19:30:** https://tecnolambro.it
`main` del repository TECNOLAMBROO è al commit `2b3c3b0`. Merge e pubblicazione autorizzati da Riccardo.
Dati tecnici non toccati (regole di `src/data/FONTI.md`). Nessun messaggio a clienti.

## 1. Cosa ho fatto

**Configuratore doppio in home** (`bdf043b`). Tolta la sezione vecchia «Configuratore 3D — Il vostro pezzo in 3D, prima di ordinarlo» (immagine fissa, quattro passi). Resta quella nuova con la guida WR-90 in 3D e il pulsante «Apri il configuratore». Vale per tutte e 5 le lingue: la sezione è una sola nel codice. Nessun link o ancora puntava alla sezione tolta (controllato nel codice e nelle pagine).

**Richiesta di preventivo in due passi** (`69dd6fb`). «La tua richiesta» ora ha in testa due passi: **1 Pezzi e file** e **2 I tuoi dati**.
- Dal configuratore («Continua»), da «Vai alla richiesta» e da «Richiedi preventivo» delle schede si arriva **subito al passo 2**: riepilogo dei pezzi in alto con **«Modifica»**, sotto i dati, cursore già nel campo Azienda, campo dentro lo schermo senza scorrere.
- Chi apre la richiesta dall'icona in alto parte dal passo 1 e trova il pulsante **«Continua: i tuoi dati»** (fisso in basso su telefono, nel riepilogo a destra su PC).
- Il tasto Indietro del browser dal passo 2 torna ai pezzi, non esce dalla pagina.
- Validazione come prima, divisa per passo: «Continua» controlla quantità e descrizioni dei pezzi, «Invia» controlla i dati e porta il cursore sul primo campo sbagliato.
- File, note e dati non si perdono passando da un passo all'altro.
- Testi nuovi in 5 lingue.

**Prove.**
- `scripts/prova-flusso-richiesta.mjs`, in locale: **106 controlli superati** a 1440 e 390 px (arrivo dal configuratore e da una scheda flangia, Modifica, Indietro, invio a vuoto, email sbagliata, invio riuscito, richiesta vuota, pezzo su disegno senza descrizione, le 5 lingue, home con una sola sezione).
- La prova ha trovato un difetto mio, corretto prima di pubblicare: con un pezzo su disegno incompleto il modulo saltava da solo al passo 2 mentre si scriveva la descrizione.
- Build pulita (379 pagine), lint 0 errori (13 avvisi già presenti), tipi ok, traduzioni 0 errori.
- Segnaposto: **0 su 377 pagine** costruite con le impostazioni di produzione (`scripts/controllo-segnaposto-html.mjs`).
- 15 pagine a 1440 e 390 px in locale e poi dal vivo: nessun errore di console, nessuno scorrimento orizzontale.

**Pubblicazione.**
- Il dominio era già sul progetto Vercel **`tecnolambroooo`** (online dal 18/12). L'ho riconosciuto così: delle tre pubblicazioni di produzione del 18/12, solo quella di `tecnolambroooo` serviva la stessa identica pagina di tecnolambro.it. Le altre due non hanno dominio e sono dietro login.
- Merge **fast-forward** di `wow-22-12` su `main` (31 commit, nessun conflitto), push alle 19:01, deploy pronto alle 19:07.
- Non ho toccato domini, DNS, Aruba né variabili di Vercel.

### Verifica dal vivo

| Controllo | Esito |
|---|---|
| `https://tecnolambro.it` | 200, versione nuova (sezione vecchia assente, due passi presenti) |
| `https://www.tecnolambro.it` e `http://tecnolambro.it` | 308 verso `https://tecnolambro.it/`, poi 200 |
| Certificato | Let's Encrypt, valido fino al 18/03/2027, sia dominio sia www |
| `/`, `/en`, `/de`, `/es`, `/zh`, `/azienda`, `/flange`, `/flange/UBR-100`, `/prodotti`, `/configuratore`, `/contatti`, `/su-misura`, `/privacy`, `/cookie`, `/termini` | 200, `index, follow` |
| `/shop/richiesta` e `/en/shop/request` | 200, `noindex` voluto: è una pagina personale |
| `robots.txt` | `Allow: /`, solo `/dev/` escluso, riga `Sitemap:` presente |
| `sitemap.xml` | 200, 1.515 indirizzi |
| Nessun badge «Versione demo» | confermato |
| Flusso della richiesta nel browser, 1440 e 390 px | passo 2 aperto da configuratore e da scheda flangia, cursore su Azienda, 0 errori di console |
| **Invio vero** | riuscito: richiesta **TL-261223-9641**, una sola volta |

L'invio di prova ha «TEST LIMITLESS – ignorare» in azienda, nome e note. È andato a info@tecnolambro.it, con conferma a limitlessmediaweb@gmail.com. Il sito ha risposto «inviata», quindi **la posta in produzione è configurata**. Le variabili SMTP su Vercel non le ho potute leggere.

### Lighthouse mobile, home (mediana di 3, stessa ora, PC occupato: indice ~1000)

| | Prima (produzione del 18/12) | Dopo (produzione nuova) |
|---|---|---|
| Performance | 75 | 74 |
| LCP | 1,90 s | 1,90 s |
| CLS | 0 | 0 |
| TBT | 1.100 ms | 1.255 ms |
| Peso | 777 KiB | 792 KiB |

Nessun calo misurabile. Il numero assoluto è basso perché il PC era carico: a PC libero la stessa home aveva dato 98 (report del pomeriggio). Build nuova in locale: 73.

## 2. Link e file

- Sito: https://tecnolambro.it
- Deploy nuovo: https://tecnolambroooo-rk5doh6ia-limitlessmediaweb.vercel.app (commit `2b3c3b0`)
- **Per tornare indietro in 1 minuto:** Vercel → progetto `tecnolambroooo` → Deployments → deploy **`tecnolambroooo-4gmky67af`** del 18/12 (commit `626ed2e`) → ⋯ → **Promote to Production**. `main` prima del merge era a `626ed2ed3bd802f52f9f4a3147808df207844f77`.
- Commit: `bdf043b` (home), `69dd6fb` (richiesta in due passi), `2b3c3b0` (controlli). Questo report è solo sul ramo `wow-22-12`, per non far ripartire la produzione.
- Codice: `src/components/request/RequestForm.tsx`, `src/lib/request.ts` (`PASSO_DATI`), `src/components/home/HomeV5.tsx`, `messages/*.json` (`request.stepItems`, `continue`, `edit`, `dataIntro`, `filesOne`, `filesCount`, `stepsLabel`)
- Script: `scripts/prova-flusso-richiesta.mjs` (con `LIVE=1` fa un solo invio marcato TEST), `scripts/controllo-segnaposto-html.mjs`
- Schermate: `screenshots\23-12-online\` (flusso a 390 e 1440, lingue; `dal-vivo\` dal sito vero), `screenshots\23-12\online-*` (15 pagine dal vivo), `screenshots\23-12\contact-sheet-desktop-online.jpg` e `contact-sheet-mobile-online.jpg`
- Lighthouse: `lighthouse\online-23-12-prima-produzione`, `-dopo-locale`, `-dopo-produzione` (`.mediana.json` e report HTML)

## 3. Cosa non è finito o è andato storto

- **Arrivo dell'email di prova non visto.** So che il sito l'ha spedita, non che sia arrivata: la casella info@ non è mia e Gmail non era autorizzato in questa sessione.
- **Vercel non letto direttamente** (accesso non autorizzato in questa sessione). Progetto, deploy e stato li ho ricavati da GitHub e dal sito. Le variabili non le ho viste.
- **La home ha perso una frase.** Con la sezione vecchia è sparito «Oltre 40.000 configurazioni possibili, ognuna con modello 3D e datasheet PDF». Scelta mia: ho tolto la sezione intera come chiesto, senza spostare testi.
- **Interpretazione mia del «doppio».** Nel codice la sezione del configuratore era una sola. Le due viste erano la sezione nuova con il 3D e, subito sotto, quella vecchia con l'immagine. Ho tolto la vecchia. Se intendevi altro, `bdf043b` si annulla da solo.
- **Tre progetti pubblicano a ogni push** (`tecnolambroo`, `tecnolambrooo`, `tecnolambroooo`). Anche stasera sono partiti tutti e tre; conta solo l'ultimo.
- Il controllo ufficiale dei segnaposto (`check:placeholders`) apre ogni pagina nel browser e con 1.500 pagine non finisce: l'ho sostituito con la scansione dell'HTML costruito.
- `check:links` completo e i vecchi test `test:request` e `test:configurator` non rilanciati: usano `/shop`, il configuratore di prima.
- Non provato su iPhone vero, Safari e Firefox.
- La build si fermava per un permesso sulla cartella `AppData\Local\swc` di questo PC. Risolto usando `C:\Users\ricca\.cache\swc-tl` come cartella di appoggio (variabile `SWC_NATIVE_BINDING_CACHE`). Su Vercel non succede.
- Lighthouse a PC libero ancora da fare.
- HawkScan non eseguito: su questo PC mancano programma e chiave.
- **Email [REPORT CC] non inviata e bozza non creata**: Gmail non era autorizzato in questa sessione, né per l'invio né per le bozze. Il report è in LIMITLESS OS (pagina Report, risposta 201) e in questo file.

## 4. Cosa serve

**Da Riccardo**
1. Guardare in info@tecnolambro.it che sia arrivata la richiesta **TL-261223-9641** con il PDF, e nella tua Gmail la conferma. Poi avvisare papà che è una prova.
2. Provare la richiesta su iPhone: dal configuratore fino a «I tuoi dati».
3. Dire se la frase «Oltre 40.000 configurazioni» va rimessa nella sezione nuova.
4. Search Console: proprietà `tecnolambro.it` e invio di `https://tecnolambro.it/sitemap.xml` (`PUBBLICARE-TECNOLAMBRO.md` §6).
5. Tenere un solo progetto Vercel collegato al repository.

**Dal papà** (invariato)
1. Conferma dei tre testi accanto al 3D della guida, di ottone e flange UBR 100 per l'esempio.
2. Voci aperte del 22/12: didascalie di «Dentro l'officina», serie TFTG R260/R180, flange CPR sulla twistabile, numero di misure seamless, celle «Su richiesta».

## 5. Cosa resta da fare e cosa propongo

- **Traduzioni da far rileggere.** DE, ES e ZH sono online e indicizzabili. I testi nuovi di stasera (passi della richiesta) li ho scritti io nelle 5 lingue: vanno riletti da un madrelingua insieme al resto.
- **Foto provvisorie.** Restano le card di Twist e Flessibile twistabile (`PROVVISORIE.md`): da sostituire con le foto vere su fondo grigio chiaro.
- **Search Console e scheda Google Business** con il sito nuovo.
- PageSpeed Insights sul sito vero: https://pagespeed.web.dev/?url=https://tecnolambro.it
- Aggiornare i vecchi test automatici al configuratore nuovo, così `test:request` torna utilizzabile.
- Un anti-spam vero sui moduli (Turnstile), già in elenco da ottobre.
