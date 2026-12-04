# Report Tecnolambro – Fasi 5-10 (04/12/2026)

Ramo `tecno-sessione-04-12`. Commit principali: 874ee9b (Fase 5) e 3711ea3 (Fasi 6-7).
Dati aziendali, catalogo e configuratore non sono stati toccati, salvo i bug elencati sotto e la regola delle flange Apex.

## Cosa è fatto
- **Fase 5 – Velocità**
  - Il 3D parte solo se il PC ha una scheda video vera (`src/lib/gpu.ts`). Sui PC senza accelerazione si vede la versione statica, mentre configuratore e preventivo funzionano lo stesso.
  - Font locali, immagini con lazy load già a posto. `npm audit fix`: 0 vulnerabilità.
- **Fase 6 – Bug** (`scripts/fase6-e2e.mjs`, Playwright, a 375, 768 e 1440 px)
  - Il test passa su tutto:
    - 26 pagine e tutte le famiglie;
    - 500 link interni, compresi i PDF delle certificazioni ISO;
    - i 3 telefoni;
    - la pagina 404;
    - lo scroll con rotella, PagGiù, frecce, spazio e Home;
    - il menu da telefono;
    - le combinazioni del configuratore;
    - l'invio vero del preventivo con PDF allegato (in modalità prova);
    - l'antispam;
    - zero errori in console.
- **Fase 7 – Sicurezza**
  - Header attivi: HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP.
  - **La CSP completa ora è applicata** (prima era solo "Report-Only"). Verificato il 3D con la GPU vera: funziona, console pulita.
  - Il form non espone chiavi né l'email di destinazione: tutto lato server.
  - Antispam:
    - campo trappola;
    - scarto degli invii fatti in meno di 3 s;
    - limite di invii per IP;
    - controllo che le richieste arrivino dal sito stesso.
  - File: tipi ammessi, massimo 20 MB, PDF controllati contro script incorporati.
  - Nessun segreto nel repository (`.env*` è escluso). npm audit: 0 vulnerabilità.
- **Fase 8 – SEO**: tutte le 108 pagine della sitemap hanno:
  - title, description e canonical;
  - Open Graph con immagine;
  - alt su tutte le immagini.
  - In più: schema.org Organization (con P.IVA e REA), sitemap.xml, robots.txt e `llms.txt`.
- **Flange Apex (regola del titolare)**: niente quote né 3D con misure Apex.
  - Nel configuratore compaiono solo nome, sigla e "Compatibile con WR-xx".
  - Il 3D è spento finché non ci sono i nostri disegni.
  - Tolte le colonne con le misure da /flange e dalle schede delle singole flange.

## Lighthouse prima → dopo (telefono, P/A/BP/SEO)
| Pagina | Prima | Dopo |
|---|---|---|
| Home | 73/100/100/69 | 92/100/100/100 |
| Prodotti | 98/100/100/69 | 96/100/100/100 |
| Famiglia twistabile | 92/100/100/66 | 92/100/100/100 |
| Configuratore | 61/94/100/66 | 90/100/100/100 |
| Flange | 61/…/…/… | 91/100/100/100 |
| Azienda | 93 | 94/100/100/100 |
| Contatti | 91 | 93/100/100/100 |
| Richiesta | 95 | 92/100/100/66 |

- Da PC: 99-100 su tutto.
- La SEO 66 su /shop/richiesta è voluta: la pagina è `noindex` perché è il carrello.
- Prima il SEO era 66-69 ovunque perché la build locale era in modalità "non indicizzare".
- I punteggi da telefono oscillano di ±3 tra un giro e l'altro: la home varia fra 88 e 92.

## Bug trovati e corretti
1. Il configuratore bloccava la pagina fino a 160 s su PC senza GPU. Ora mostra la versione statica.
2. Le pagine con una lingua non valida (es. `/xx/...`) davano un errore del server. Ora rispondono 404.
3. A 768 px le schede delle certificazioni in /azienda sbordavano di 45 px. Corretto.
4. Accessibilità del configuratore: etichette dei passi lette due volte e ordine dei titoli sbagliato. Corretto (A11y 100).
5. Le dipendenze `cross-spawn` e `ws` avevano vulnerabilità. Aggiornate.

## Checklist legale e fiscale (controllo, non consulenza)
| Voce | Stato |
|---|---|
| P.IVA nel footer di ogni pagina (art. 35 DPR 633/72) | OK |
| Ragione sociale, sede legale, REA MI-1239800 e Camera di commercio (art. 2250 c.c.) | OK: aggiunta "CCIAA Milano Monza Brianza Lodi" accanto al REA |
| Privacy policy coerente con il form (azienda, nome, email, telefono, paese, P.IVA, pezzi, file) | OK, ma è ancora segnata **"Bozza da far revisionare prima del lancio"** |
| Casella "ho letto l'informativa" sul form | OK, obbligatoria |
| Cookie | Solo strumenti tecnici, nessun cookie. Il banner lo dice; "Rifiuta" e "Accetta" hanno lo stesso peso |

**Servizi esterni e dati che ricevono:**
- **Vercel** (USA, clausole contrattuali standard UE): hosting. Riceve IP e richieste di pagina.
- **Vercel Web Analytics**: solo dopo il consenso, visite aggregate, senza cookie.
- **Vercel Blob**: solo i file del preventivo troppo grandi per la mail diretta.
- **Resend** (USA) **oppure Aruba SMTP** (Italia): l'email del preventivo, con tutti i dati del form e gli allegati.
- **Plausible**: previsto nel codice ma oggi spento.
- **Google Maps e WhatsApp**: solo link in uscita. Nessun dato parte finché la persona non ci clicca.

**Punti dubbi:**
- **Numero di iscrizione al Registro imprese**: non è scritto a parte. Di solito coincide con il C.F. 08639310153, da confermare.
- **PEC**: l'indirizzo è `tecnolambro.snc@pec.it`, ma la società oggi è S.a.s. Funziona, ma va confermato che sia quello giusto.
- **File su Vercel Blob**: non vengono mai cancellati in automatico, mentre la privacy promette di tenerli 24 mesi. Serve una pulizia periodica (la propongo sotto).
- **Privacy e cookie policy**: vanno fatte rivedere da un consulente prima del lancio.

## DA RIFARE
- **Le 232 flange con quote Apex**: oggi nel sito c'è solo nome, sigla e compatibilità, con il 3D spento.
  - Servono i nostri disegni per riaccendere quote e 3D.
  - Delle 37 flange già ridisegnate da noi, 20 sono pubblicate. Le altre 17 hanno dubbi aperti (vedi `DUBBI-3D.md`).

## Anteprima
- Link fisso del ramo: https://tecnolambroooo-git-tecno-sessione-04-12-limitlessmediaweb.vercel.app
- Deploy: https://tecnolambroooo-bvphje1s4-limitlessmediaweb.vercel.app
- Il dominio non è collegato. Su Aruba non è stato toccato niente.

## Passi DNS su Aruba (da fare SOLO quando decidete di andare online)
Percorso: **admin.aruba.it → Hosting/Domini → tecnolambro.it → Gestione DNS e name server → Gestisci DNS**.

| Azione | Tipo | Nome | Valore |
|---|---|---|---|
| modifica | A | `@` | `216.198.79.1` (oggi `31.11.36.13`) |
| cancella | AAAA | `@` | `2a00:6d40:4:1::c322:13` |
| cancella | A e AAAA | `www` | `31.11.36.13` / `2a00:6d40:4:1::c322:13` |
| crea | CNAME | `www` | `7f09ac46c9fb750b.vercel-dns-017.com.` |
| **NON toccare** | MX, TXT, record della posta | | l'email resta su Aruba |

- Valori confermati oggi dall'API di Vercel. Alternative accettate da Vercel: A `76.76.21.21`, CNAME `cname.vercel-dns.com.`
- Prima del cambio, su Vercel:
  1. aggiungere i domini `tecnolambro.it` e `www.tecnolambro.it` (www con redirect al dominio principale);
  2. impostare le variabili d'ambiente di produzione (vedi `PUBBLICARE-TECNOLAMBRO.md`). Serve in particolare la chiave Resend **oppure** la password SMTP Aruba, altrimenti i preventivi non partono.
- Per tornare indietro: rimettere A `31.11.36.13` e AAAA `2a00:6d40:4:1::c322:13`.
- `tecnolambro.com` oggi punta a un altro hosting Aruba (`89.46.109.26`). Va trattato a parte, dopo il .it.

## Cosa serve da Riccardo o dal padre
1. I nostri disegni delle 232 flange Apex, oppure decidere quali ridisegnare per prime.
2. Conferma di numero Registro imprese e PEC (snc o sas).
3. Revisione della privacy policy da parte del consulente.
4. La chiave Resend oppure la password SMTP di info@ (da inserire voi su Vercel, non in chat).
5. Il via libera per il cambio DNS.
