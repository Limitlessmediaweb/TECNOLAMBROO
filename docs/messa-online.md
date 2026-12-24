# Messa online: tecnolambro.it su Vercel

> **Dal 24/12/2026 i domini sono due** (.it italiano, .com estero): vedi [due-domini.md](due-domini.md). Le parti di questo documento su `NEXT_PUBLIC_SITE_URL`, `CANONICAL_REDIRECT`, `REDIRECT_HOSTS` e sul .com che rimanda al .it sono superate.

Promemoria per il giorno del lancio. **Non farlo prima** che il titolare abbia approvato testi e traduzioni.

## 1. Collegare il dominio su Vercel

1. Vercel → progetto del sito → **Settings → Domains → Add**:
   - aggiungi `tecnolambro.it`;
   - aggiungi `www.tecnolambro.it`, scegliendo **Redirect to `tecnolambro.it` (308)**.
2. Vercel mostra i record DNS da creare. Di norma sono:

   | Tipo | Nome (host) | Valore |
   |---|---|---|
   | A | `@` (dominio nudo) | `76.76.21.21` |
   | CNAME | `www` | `cname.vercel-dns.com` |

   Usa **i valori che mostra Vercel in quel momento**: a volte indica un indirizzo dedicato al progetto.

## 2. DNS su Aruba

**Aruba → Pannello di controllo → Gestione domini → tecnolambro.it → Gestione DNS:**

- modifica il record **A** di `@` (oggi punta all'hosting Aruba) con il valore di Vercel;
- crea o modifica il **CNAME** di `www`;
- **non toccare i record MX** (`mx.tecnolambro.it` o simili), né SPF, DKIM e DMARC esistenti: l'email info@tecnolambro.it continua a passare da Aruba;
- restano anche i record di Resend sul sottodominio `send` (vedi README → Resend).

La propagazione richiede da pochi minuti a qualche ora. Vercel emette il certificato HTTPS da solo.

## 3. Redirect al dominio

- **www → tecnolambro.it**: lo fa Vercel (punto 1).
- **tecnolambroooo.vercel.app → tecnolambro.it**: imposta le variabili del punto 4. Il sito risponde con un 308 verso il dominio. Le anteprime dei branch (`*-git-*.vercel.app`) restano raggiungibili.
- **Vecchio sito tecnolambro.com** (WordPress con pagine demo del tema, ancora indicizzato su Google): aggiungi `tecnolambro.com` e `www.tecnolambro.com` allo stesso progetto Vercel e punta lì i loro DNS. Le vecchie pagine (`/about/`, `/contact/`, `/category/…`, gli articoli datati…) portano già alla pagina nuova più vicina (`next.config.ts`, blocco `oldSite`). Spegni l'hosting WordPress solo dopo aver controllato i redirect.

## 4. Variabili d'ambiente (Production)

| Variabile | Valore |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://tecnolambro.it` |
| `NEXT_PUBLIC_DEMO` | `false` |
| `NEXT_PUBLIC_ALLOW_INDEXING` | `true` |
| `NEXT_PUBLIC_NEW_LOCALES_NOINDEX` | `false` (deciso il 06/12/2026: al lancio si indicizzano tutte le lingue; con `true` ES, DE e ZH restano noindex e fuori dalla sitemap) |
| `CANONICAL_REDIRECT` | `true` |
| `REDIRECT_HOSTS` | `www.tecnolambro.it,tecnolambro.com,www.tecnolambro.com,tecnolambroooo.vercel.app` |
| `QUOTE_TO_EMAIL` | `info@tecnolambro.it` |
| `QUOTE_FROM_EMAIL` | `Tecnolambro <info@tecnolambro.it>` |
| `QUOTE_BCC_EMAIL` | facoltativa |
| `RESEND_API_KEY` **oppure** `SMTP_PASS` | chiave Resend o password della casella Aruba |
| `BLOB_READ_WRITE_TOKEN` | da Vercel → Storage → Blob |
| `CRON_SECRET` | stringa lunga a caso (protegge la pulizia automatica degli allegati) |

Dopo aver cambiato le variabili: **Deployments → Redeploy**.

## 5. Checklist del lancio

- [ ] `NEXT_PUBLIC_DEMO=false`: nessun badge "Versione demo" e nessun segnaposto giallo
- [ ] `NEXT_PUBLIC_ALLOW_INDEXING=true`: robots.txt consente l'indicizzazione
- [ ] Variabili email impostate; dominio verificato su Resend (record nel README)
- [ ] **Test di invio reale**: una richiesta da "La tua richiesta" e una dal modulo breve. Controlla che info@ riceva l'email con allegati e `richiesta.json`, e che arrivi la conferma al cliente
- [ ] Prova i redirect: `www.tecnolambro.it`, `tecnolambroooo.vercel.app`, `/radioamatori`, `www.tecnolambro.com/about/`, `www.tecnolambro.com/2020/12/25/hello-world/`
- [ ] Prova che `http://webmail.tecnolambro.it` si apra ancora dopo aver visitato il sito (HSTS senza includeSubDomains)
- [ ] **Google Search Console**: aggiungi la proprietà `tecnolambro.it` (verifica con un record TXT su Aruba) e invia la sitemap `https://tecnolambro.it/sitemap.xml`
- [ ] **Scheda Google Business** di Tecnolambro: aggiorna il sito con `https://tecnolambro.it` e controlla gli orari: sulla scheda vanno quelli dell'**ufficio**, lun–ven 9:00–12:00 e 13:30–17:30, sabato e domenica chiuso (gli stessi del sito e dei dati strutturati schema.org). Il reparto produttivo apre alle 8:00: non va negli orari della scheda, al massimo nella descrizione («Reparto produttivo aperto dalle 8:00»)
- [ ] Vercel → Analytics → Enable
- [ ] Testi legali rivisti da un legale; traduzioni riviste da madrelingua (se le lingue nuove vanno online)

## Stato al 06/12/2026 e ordine dei passi

- Il sito premium è in produzione su `https://tecnolambroooo.vercel.app` (ramo `main`), ancora **non indicizzabile**.
- Su Vercel (Production) ci sono solo `NEXT_PUBLIC_DEMO` e `NEXT_PUBLIC_NEW_LOCALES_NOINDEX`: mancano tutte le
  altre del punto 4, comprese quelle dell'invio preventivi (senza, il modulo mostra un errore e non invia).
- DNS oggi: `tecnolambro.it` e `www` → Aruba `31.11.36.13` (record A entrambi), posta su `mx.tecnolambro.it`.
- Verificato in locale con le variabili del punto 4: robots.txt aperto con sitemap, tutte le pagine `index, follow`
  nelle 5 lingue, canonical e hreflang sul dominio, sitemap con 1515 indirizzi (303 per lingua), redirect 308 da
  `www`, `tecnolambro.com` e `tecnolambroooo.vercel.app`.

Ordine consigliato: 1) variabili del punto 4 **tranne** `CANONICAL_REDIRECT` → Redeploy → prova di invio preventivo
su vercel.app; 2) dominio su Vercel (punto 1) e DNS su Aruba (punto 2); 3) quando `https://tecnolambro.it` risponde,
`CANONICAL_REDIRECT=true` → Redeploy; 4) checklist del punto 5, Search Console e sitemap.
