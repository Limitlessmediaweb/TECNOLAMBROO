# Report pre-lancio – 18/12/2026

Ramo `tecno-correzioni-07-12` (remote `nuovo`), commit `eaeff9b`. **`main` non toccato, nessun deploy in produzione, nessuna variabile o DNS cambiati.**
Anteprima: https://tecnolambroooo-git-tecno-correzioni-07-12-limitlessmediaweb.vercel.app/it

## 1. Cosa ho cambiato

- **Home, blocco numeri:** il 4° numero ora è **100.000+ «pezzi costruiti dal 1987»**, al posto di «9 famiglie di prodotto…».
  - Il contatore arriva a 100.000 e mostra il «+».
  - Le cifre seguono la lingua: 100.000+ in IT, ES e DE; 100,000+ in EN e ZH.
  - La misura del numero si adatta alla colonna, quindi non esce dal riquadro su telefono, tablet o PC (controllato a 375, 1000 e 1440 px).
  - Il valore sta in una sola costante, `PEZZI_COSTRUITI` in `src/components/home/HomeV5.tsx`.
- **Home, prodotti:** famiglie, misure e flange sono diventate una riga piccola sotto il titolo: «9 famiglie di prodotto · 25 misure WR · 269 flange», in 5 lingue.
- **Home, configuratore:** sotto il titolo c'è **«Oltre 40.000 configurazioni possibili, ognuna con modello 3D e datasheet PDF»**, in 5 lingue (il calcolo è al punto 2).
- **Tolta in 5 lingue** la frase «in collaborazione con le più grandi aziende di telecomunicazioni». Era in 6 punti: meta e intro di /azienda, storia 1987, «chi siamo» e i due testi del titolare. Nessun nome di cliente aggiunto.
- **/azienda:** ho nascosto la foto della sede, perché è rielaborata (vedi punto 4).
  - L'interruttore è `MOSTRA_SEDE_PROVVISORIA` in `src/data/photos.ts`: con `true` la foto torna.
  - Appena c'è la foto vera `public/foto/officina/sede.webp`, il riquadro torna da solo.
  - Senza foto, il testo prende tutta la riga.
- **/configuratore:** ho aggiunto l'ancora `#configura`. Molti link «Configura» la usavano ma non esisteva, quindi la pagina si apriva in cima.

**Controlli fatti:**
- **Build e controlli del codice:** `npx tsc --noEmit` senza errori; `eslint` con 0 errori (13 avvisi, tutti nelle cartelle video e prototipi); `npm run build` in locale riuscito (379 pagine).
- **Link:** `check:links` su 2009 pagine, nessun link interno rotto.
- **Modulo preventivo in modalità test:** HTTP 200, richiesta TL-261218-5806. Le email per ufficio e cliente sono state scritte in `test-output/quote/` e nessuna email è partita; la cartella di prova l'ho poi cancellata.
- **Screenshot:** in `screenshots/18-12/`.

**Build locale:** l'errore di permessi su `%LOCALAPPDATA%\swc` si aggira impostando `SWC_NATIVE_BINDING_CACHE`.
- Una cartella **dentro il progetto non va bene**: il percorso del file di blocco supera i 260 caratteri di Windows.
- Funziona con un percorso corto, da PowerShell:
  ```powershell
  $env:SWC_NATIVE_BINDING_CACHE = "C:\Users\ricca\swcc"; npm run build
  ```
- La stessa variabile serve anche per `npx next start`.

## 2. Calcolo delle configurazioni

Il calcolo l'ha fatto uno script che importa i dati veri del configuratore e conta le combinazioni una per una. Le regole usate:
- `catalogo.ts` e `catalogo-ufficiale.json`: misure per tipo di pezzo;
- `flanges.ts`: flange per misura;
- `materiali.ts`: materiali e trattamenti per tipo e per zona;
- `transizioni.ts`: le 7 coppie di misure;
- `types.ts`: la terminazione ha una sola flangia.

L'ho verificato a mano su seamless, twist e transizioni.

**Cosa ho contato:** tipo di pezzo × misura (più la 2ª misura per le transizioni) × flangia 1 × flangia 2 × materiale × trattamento interno × trattamento esterno.
**Cosa ho escluso:** lunghezze, raggi e altri valori liberi in mm; le voci «altra flangia» e «altro trattamento»; il pezzo su disegno; gli accessori.

| Variante | Totale |
|---|---|
| Tutto ciò che il configuratore permette: flange 1/2 come coppie ordinate, transizioni nei due versi, con la guaina delle flessibili | 181.430 |
| Come sopra, più angoli, rotazioni, senso e piano a scelta fissa | 413.030 |
| **Più prudente**: solo misure confermate a catalogo, flange invertite = stesso pezzo, transizioni in un verso, niente guaina né geometria | **43.941** |

**Variante prudente, per tipo di pezzo:**

| Tipo | Configurazioni |
|---|---|
| Transizione | 12.920 |
| Curva E | 7.160 |
| Spessore | 5.840 |
| Seamless | 5.780 |
| Curva H | 5.760 |
| Twist | 2.800 |
| Pressurizzatore | 1.240 |
| Tratto dritto | 1.256 |
| Terminazione | 920 |
| Twistabile | 265 |
| Disassato | 0 (nessuna misura confermata) |

In home c'è **«Oltre 40.000»**, arrotondato per difetto partendo dalla variante più prudente, quindi è vero con qualunque modo di contare.
- Il valore sta nella costante `CONFIGURAZIONI` in `HomeV5.tsx`. Se cambia il catalogo, va ricalcolato.
- «Ognuna con modello 3D e datasheet PDF» è vero: il 3D è sempre acceso e il pulsante del datasheet c'è per ogni pezzo completo (accessori esclusi).

## 3. Informazioni da verificare (stasera col titolare)

**Le più importanti:**
1. **«Collaudate una per una» / «Collaudo al 100%».** È nel titolo grande della home, nell'immagine di anteprima delle condivisioni, in «Perché Tecnolambro», /azienda#qualita, le pagine famiglia, /su-misura, le FAQ (anche nei dati per Google) e i testi del titolare.
   - Viene dalla riunione col titolare del 7/10 (README), ma nel materiale non c'è una fonte scritta: la brochure dice solo «Mechanical and electrical testing, with Agilent instrumentation».
   - **Non l'ho toccato e non ho aggiunto nulla.**
   - **Proposta:** se il titolare non conferma «ogni pezzo», sostituire con «Collaudo elettrico e meccanico con strumenti Agilent» e un titolo diverso in home. Lo faccio in 10 minuti.
2. **Anno di fondazione:** il sito dice 1987 ovunque, la brochure dice «since 1986». La domanda è ancora aperta in `MANCA-PER-ONLINE.md`.
3. **PEC:** `tecnolambro.snc@pec.it` non è mai stata confermata. Contiene ancora «snc» mentre la società è S.a.s., e altri documenti la scrivono senza punto.
4. **Ragione sociale:** il sito ha «TECNOLAMBRO S.A.S. DI MARCO PASQUINI & C.», i certificati PJR «Tecnolambro s.a.s. di Pasquini Marco & C.».
5. **Senza fonte nel materiale:**
   - P.IVA 08639310153, REA MI-1239800 e «Registro Imprese di Milano n. …»;
   - il cellulare +39 375 989 4224 (confermato solo a voce il 04/12).
6. **Orari:**
   - il sito dice ufficio 9–12 e 13:30–17:30;
   - `docs/messa-online.md` (scheda Google) dice 8–12 e 13:30–17:30.

   Vanno resi uguali **prima** di aggiornare Google Business.

**Altri dati senza fonte:**
- «Preventivo in 24/48 h» (scelta commerciale);
- «Spedizione in tutto il mondo»;
- Surtec 650 e stagnatura (decisione a voce del 04/12);
- **tabella tecnica della flessibile seamless** (VSWR, attenuazione, potenze per 12 misure): `FONTI.md` dice che solo il WR-90 ha dati verificati. Proposta: «dati su richiesta» finché non c'è il datasheet;
- «Foro competente: Pavia» nei termini, mentre la sede legale è in provincia di Milano: da far vedere al consulente;
- **privacy:** dice che le email passano da Aruba. È giusto solo se si usa SMTP Aruba e non Resend.

**Dati con fonte, a posto:**
- certificati ISO 9001 e 14001 (numeri, date, ente PJR: PDF verificati);
- sede operativa e legale;
- telefono fisso, WhatsApp 375 577 1084, info@;
- misure WR-22…WR-284, quote delle flange, tabella della twistabile.

**Segnaposto con `NEXT_PUBLIC_DEMO=false`:** non resta nulla di visibile. In produzione la modalità demo è comunque spenta (`next.config.ts`): spariscono badge «Versione demo», «da confermare», «[DA COMPLETARE]» e segnaposto foto. Niente lorem.

**Link e pagine:** nessun link rotto (2009 pagine). L'unica ancora mancante (`#configura`) l'ho aggiunta.

## 4. Foto provvisorie – decisioni

| Foto | Dove | Decisione |
|---|---|---|
| Sede (`foto/officina-nuove/chisiamo-esterno.webp`; la `sede-provvisoria.webp` non si vedeva già più) | /azienda, «Storia di famiglia» | **Nascosta.** È la sede vera ma rielaborata: cancello grigio invece che blu, luce da render. Il 30/11 era stata tolta come «generata», il 05/12 rimessa come «vera». Torna con la foto vera `public/foto/officina/sede.webp` o con l'interruttore. |
| Twist (`foto/studio/prod-twist.webp`) | nessuna pagina oggi | **Lasciata così.** Home e schede usano il render 3D (`_render/twist-640.webp`); la provvisoria è solo una riserva in `studio-photos.ts`. |
| Flessibile twistabile (`foto/studio/prod-twistabile.webp`) | nessuna pagina oggi | **Lasciata così**, come sopra. |
| Officina (`foto/officina-nuove/officina-1/2/3.webp`) | /azienda, «L'officina» | **Lasciate**, ma da guardare. Sembrano foto vere molto ritoccate. Erano nello stesso elenco «generate» del 30/11; il 05/12 sono state indicate come vere. Se non sono dell'officina, basta togliere i 3 file. |

`PROVVISORIE.md` non era più aggiornato: le info giuste sono qui.

## 5. CHECKLIST DI STASERA (passo passo)

Prima di tutto, col titolare: punti 1–6 della sezione 3 (collaudo, 1986/1987, PEC, ragione sociale, orari). Se cambia qualcosa, me lo dite e lo correggo sul ramo prima del passo A.

**A. Unire il ramo su main** (questo pubblica in produzione su tecnolambroooo.vercel.app)
1. Aprire l'anteprima e controllare la home (numero 100.000+), /azienda e il configuratore.
2. Su GitHub (repo TECNOLAMBROO) aprire una Pull Request da `tecno-correzioni-07-12` verso `main` e fare **Merge**.
   - In alternativa, da terminale:
     ```
     git checkout main
     git merge tecno-correzioni-07-12
     git push nuovo main
     ```
3. Su Vercel aspettare che il deploy di Production sia **Ready**.

**B. Variabili su Vercel** (Settings → Environment Variables → Production; dettagli in `ISTRUZIONI-SMTP-VERCEL.md`)
1. Email via Aruba:
   - `SMTP_PASS`: password di info@, segnata **Sensitive**;
   - `SMTP_HOST` = `smtps.aruba.it`;
   - `SMTP_PORT` = `465`;
   - `SMTP_USER` = `info@tecnolambro.it`;
   - `QUOTE_TO_EMAIL` = `info@tecnolambro.it`;
   - `QUOTE_FROM_EMAIL` = `Tecnolambro <info@tecnolambro.it>`.

   **Non** creare `RESEND_API_KEY` né `QUOTE_TEST_MODE`.
2. Sito:
   - `NEXT_PUBLIC_SITE_URL` = `https://tecnolambro.it`;
   - `NEXT_PUBLIC_DEMO` = `false`;
   - `NEXT_PUBLIC_ALLOW_INDEXING` = `true`;
   - `NEXT_PUBLIC_NEW_LOCALES_NOINDEX` = `false`;
   - `REDIRECT_HOSTS` = `www.tecnolambro.it,tecnolambro.com,www.tecnolambro.com,tecnolambroooo.vercel.app`.
3. File grandi e pulizia:
   - Storage → Create → **Blob** → Connect al progetto: crea da solo `BLOB_READ_WRITE_TOKEN`;
   - `CRON_SECRET`, segnata Sensitive. Si genera in PowerShell con:
     ```powershell
     -join ((48..57)+(65..90)+(97..122) | Get-Random -Count 40 | % {[char]$_})
     ```
4. **NON mettere ancora `CANONICAL_REDIRECT`.**
5. Deployments → ultimo deploy → ⋯ → **Redeploy**, senza la cache.
6. **Prova di invio** su `https://tecnolambroooo.vercel.app/it/contatti#preventivo`, con la tua email e un PDF piccolo. Devono arrivare:
   - l'email a info@tecnolambro.it, con allegato e `richiesta.json`;
   - la conferma a te.

   Se non arriva niente: Logs → cerca `[quote]`. `Invalid login` = password sbagliata o SMTP spento nel pannello Aruba.

**C. Dominio e DNS Aruba** (dettagli in `docs/messa-online.md`)
1. Vercel → Settings → Domains → aggiungere:
   - `tecnolambro.it`;
   - `www.tecnolambro.it`, con «Redirect to tecnolambro.it (308)».
2. Aruba → Gestione DNS di tecnolambro.it:
   - record **A di `@`** = il valore che mostra Vercel (di solito `76.76.21.21`), al posto di `31.11.36.13`;
   - **CNAME `www`** = `cname.vercel-dns.com`, oppure il valore di Vercel. Se oggi `www` è un record A, va cancellato e rifatto come CNAME.
3. **NON toccare MX, SPF, DKIM, DMARC né i record `webmail`/`mail`/`send`**: la posta info@ continua a passare da Aruba.
4. Aspettare che Vercel mostri il dominio «Valid Configuration» con il lucchetto. Ci vogliono da pochi minuti a qualche ora.

**D. CANONICAL_REDIRECT** (solo quando `https://tecnolambro.it` si apre)
1. Aggiungere `CANONICAL_REDIRECT` = `true` (Production) → **Redeploy**.
2. Provare:
   - `www.tecnolambro.it` e `tecnolambroooo.vercel.app` devono portare a `tecnolambro.it`;
   - `http://webmail.tecnolambro.it` deve aprirsi ancora.
3. Rifare una prova di invio preventivo da `https://tecnolambro.it`.

**E. Search Console e Google**
1. Su search.google.com/search-console: Aggiungi proprietà → **Dominio** `tecnolambro.it` → copiare il record TXT → crearlo su Aruba (DNS) → Verifica.
2. Sitemap → inviare `https://tecnolambro.it/sitemap.xml`.
3. Controllare che `https://tecnolambro.it/robots.txt` permetta l'indicizzazione.
4. Scheda Google Business: sito `https://tecnolambro.it` e orari **uguali a quelli del sito**.
5. Vercel → Analytics → Enable.
6. Più avanti: tecnolambro.com sullo stesso progetto Vercel, e poi spegnere il vecchio WordPress (vedi `docs/messa-online.md` §3).

## Cosa non ho potuto fare

- **Variabili su Vercel non controllate:** non ho il permesso di leggerle da qui, quindi la checklist parte dallo stato del 06/12, quando c'erano solo `NEXT_PUBLIC_DEMO` e `NEXT_PUBLIC_NEW_LOCALES_NOINDEX`.
- **«Collaudo al 100%» lasciato com'è**, in attesa della conferma del titolare.

## Correzioni del pomeriggio

- **Frase sulle telecomunicazioni ripristinata** in 5 lingue e nei 6 punti in cui era (meta e intro di /azienda, storia 1987, chi siamo, i due testi del titolare), senza nomi né loghi di clienti. Il resto di eaeff9b non è stato toccato.
- **«Ogni pezzo collaudato uno per uno», anno 1987, PEC, ragione sociale, P.IVA, REA e cellulare** lasciati come sono, perché confermati.
- **Orari:** il sito era già giusto. Ufficio lun–ven 9:00–12:00 e 13:30–17:30 (il pomeriggio coincide), reparto produttivo dalle 8:00, uguali in footer, contatti, FAQ e schema.org `openingHours` (solo ufficio), in 5 lingue. Ho corretto le note interne che dicevano ancora 8:00: `docs/messa-online.md` (scheda Google = orari dell'ufficio), `docs/dati-centralizzati.md` e un commento in `src/data/site.ts`.
- **Tabella seamless confrontata con i datasheet:** 3 righe corrette (dettaglio in `src/data/FONTI.md`).
  - TLFX-32: B 39,2 → 39,4.
  - TLFX-48: A 54,2 · B 26,3 · C 48,5 · D 20,7 · P 2,8 (prima 54,4 · 26,7 · 48 · 20,4 · 2,5).
  - TLFX-100: A 28 · B 13,6 · C 24 · D 9,6 (prima 27,9 · 13,8 · 23,9 · 9,4).
  - Dati elettrici e raggi del WR-90 già corretti. Le altre misure non hanno un datasheet con cui confrontarle.
- **Lasciati così, da far decidere al titolare:** per TLFX-100 la tabella del sito ha una sola tolleranza (±0,2), mentre il datasheet indica ±0,30 per le quote esterne e ±0,20 per quelle interne. Il datasheet riporta poi 8,2–12,5 GHz, contro gli 8,2–12,4 del sito (banda standard WR-90).
