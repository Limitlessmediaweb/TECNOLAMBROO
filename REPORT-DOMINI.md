# Report del 24/12/2026: due domini, un sito

**Pronto sul ramo `domini-it-com`, non pubblicato.** Non ho toccato `main`, i domini su Vercel né i DNS. Online c'è ancora la versione di ieri, con `tecnolambro.com` che rimanda a `tecnolambro.it`.

## 1) Cosa ho fatto

- **Un codice e un progetto Vercel, due domini.** Italiano su `tecnolambro.it`; inglese su `tecnolambro.com`, con `/es`, `/zh` e `/de`. Ogni lingua sta su un dominio solo.
- **Redirect 301 in un salto solo**: italiano chiesto sul .com → .it, altre lingue chieste sul .it → .com, `/en/...` → .com senza prefisso, `www` → senza www.
- **SEO per dominio**: canonical, hreflang reciproci (`it-IT`, `en`, `es`, `zh-Hans`, `de`, x-default sul .com), sitemap, robots, `llms.txt`, Open Graph, Twitter e dati strutturati con il dominio giusto.
- **Titoli e descrizioni**: controllati a campione (130 pagine), già a posto, non cambiati.
- **Cambio lingua**: porta alla stessa pagina sull'altro dominio. La lista «La tua richiesta» segue il cliente; dati personali e allegati no.
- **Un difetto vecchio corretto**: nel codice delle pagine estere i link alle altre lingue portavano alla home invece che alla stessa pagina.
- **76 schede PDF estere** rigenerate: cambiano solo l'indirizzo del sito (ora .com) e la data. Testi del sito e schede italiane invariati.

### Prove sulla build finale

| Controllo | Esito |
|---|---|
| Pagine delle due sitemap (303 .it + 1212 .com) | tutte 200, con canonical, hreflang, lingua e dati strutturati giusti |
| **Pagine italiane che rispondono 200 sul .com** | **0** (5149 indirizzi doppi provati) |
| **Indirizzi vecchi, chiesti su entrambi i domini** | 3550 prove: 1239 aperti subito, 2311 con un solo 301, **0 errori 404** |
| Browser a 1440 e 390 px, in locale e sull'anteprima | tutto superato, console pulita, nessuno scorrimento orizzontale |
| Richiesta di preventivo (invio simulato) | 53 su 53 a 1440 e 53 su 53 a 390 |
| Build, tipi, lint | 379 pagine pre-generate, 0 errori (2 avvisi già presenti) |

### Lighthouse mobile (mediana di 3 giri, sul PC)

| Pagina | Prestazioni prima → dopo | LCP | TBT | Accessibilità / Best practice |
|---|---|---|---|---|
| .it, home | 73 → 72 | 2,51 → 2,51 s | 1020 → 1084 ms | 100 / 100 |
| .it, guida WR-90 | 88 → 86 | 1,98 → 1,85 s | 397 → 509 ms | 100 / 100 |
| .com, home | 69 → 70 | 2,52 → 2,51 s | 1317 → 1266 ms | 100 / 100 |
| .com, guida WR-90 | 87 → 87 | 1,99 → 1,90 s | 449 → 482 ms | 100 / 100 |

Differenze di 1-2 punti, in su e in giù: con 3 giri non indicano un peggioramento. Il TBT della WR-90 .it è l'aumento più grande (+112 ms) e va riguardato online. SEO: 100 su tutte. Il «prima» segnava 69 solo perché quella build locale era chiusa a Google: non è un miglioramento.

### Dove finiscono gli indirizzi

| Indirizzo di oggi | Dove finisce |
|---|---|
| `tecnolambro.it/` e tutte le pagine italiane | 200, invariate |
| `tecnolambro.com/prodotti` (e ogni pagina italiana sul .com) | 301 → `tecnolambro.it/prodotti` |
| `tecnolambro.com/it/...` | 301 → `tecnolambro.it/...` |
| `tecnolambro.it/en` | 301 → `tecnolambro.com/` |
| `tecnolambro.it/en/products` | 301 → `tecnolambro.com/products` |
| `tecnolambro.it/de/produkte` (uguale per `/es` e `/zh`) | 301 → `tecnolambro.com/de/produkte` |
| `tecnolambro.com/` | 200, home inglese (oggi rimanda al .it) |
| Vecchio sito, per esempio `/about` | .it → `/azienda`; .com → `/company` |
| Vecchio negozio, per esempio `/cart` | configuratore dello stesso dominio |

Tabella pagina per pagina: `docs/domini/INDIRIZZI.md`. Elenco completo con tutte le flange: `docs/domini/indirizzi.csv`.

## 2) Link e file

- **Anteprima .it**: https://tecnolambroooo-git-domini-it-com-limitlessmediaweb.vercel.app/?dominio=it
- **Anteprima .com**: https://tecnolambroooo-git-domini-it-com-limitlessmediaweb.vercel.app/?dominio=com
  (stesso indirizzo: la scelta resta finché non chiudi il browser)
- Cartella: `C:\Users\ricca\Desktop\TECNOLAMBRO_2026\20_SITO_tecnolambro-site_wow-22-12`, ramo `domini-it-com` su TECNOLAMBROO
- Come funziona: `docs/due-domini.md`
- Schermate: `screenshots/24-12-domini/contact-sheet-1440.jpg` e `contact-sheet-390.jpg` (solo sul PC)

**Provare i due siti sul PC:** `npm run build`, poi `npm start -- -p 3480`. Apri http://it.localhost:3480 e http://com.localhost:3480 con Chrome, Edge o Firefox. Non serve toccare il file hosts.

## 3) Cosa non è finito o è andato storto

- **Pannello Vercel non letto**: non ho il permesso. Il .com oggi risponde 308 verso il .it, ma non so se per un'impostazione del dominio o per una variabile. Lo vedi al passo 1 qui sotto.
- **Redirect 301 sui domini veri**: provati in locale con i nomi veri dei domini. Online si potranno provare solo dopo la pubblicazione. Sull'anteprima sono 307 apposta.
- **Spagnolo, cinese e tedesco** sono aperti a Google, come già oggi, ma non risultano riletti da un madrelingua.
- **228 flange meno comuni per lingua** si generano alla prima visita, come prima. Le altre pagine sono pronte in anticipo.
- **Tema chiaro/scuro e scelta dei cookie** non passano da un dominio all'altro: il banner ricompare una volta.
- **Non provato** su iPhone vero, Safari e Firefox. Scansione di sicurezza HawkScan non eseguita: mancano programma e chiave.

## 4) Cosa serve da Riccardo

Il tuo ok, poi questi passi. **Fai 1 e 2 uno dopo l'altro.** Se il codice nuovo va online mentre il .com rimanda ancora al .it, le pagine estere girano a vuoto tra i due domini.

**1. Vercel → progetto `tecnolambroooo` → Settings → Domains**

| Dominio | Come deve essere |
|---|---|
| `tecnolambro.it` | non toccare: principale per l'italiano |
| `www.tecnolambro.it` | non toccare: rimanda a `tecnolambro.it` |
| `tecnolambro.com` | Edit → togli «Redirect to» se c'è → collegato a **Production**: principale per l'estero |
| `www.tecnolambro.com` | Edit → Redirect to **`tecnolambro.com`** (308), non più al .it |

Tra il passo 1 e il 2 il .com può mostrare per qualche minuto il sito vecchio, o rimandare ancora al .it: è normale. I DNS di Aruba puntano già a Vercel.

**2. Pubblica** (o scrivimi «pubblica» e lo faccio io), dalla cartella del sito:

```
git push nuovo domini-it-com:main
```

**3. Controlla**, quando Vercel segna «Ready»:
- `tecnolambro.com` si apre in inglese
- `tecnolambro.com/prodotti` porta a `tecnolambro.it/prodotti`
- `tecnolambro.it/en/products` porta a `tecnolambro.com/products`
- `www.tecnolambro.com` porta a `tecnolambro.com`

**Per tornare indietro:** prima rimetti `tecnolambro.com` e `www.tecnolambro.com` in redirect verso `tecnolambro.it`, poi Vercel → Deployments → pubblicazione precedente (`173bfce`) → Instant Rollback.

**4. Google Search Console** (dopo la pubblicazione), una volta per `tecnolambro.it` e una per `tecnolambro.com`:
1. Aggiungi proprietà → **Dominio** → scrivi il dominio senza `www`.
2. Copia il codice `google-site-verification=...`.
3. Aruba → gestione DNS di quel dominio → **aggiungi** un record **TXT**, nome vuoto o `@`, valore il codice. Non toccare i TXT e gli MX che ci sono già: servono alla posta.
4. Torna su Google e premi Verifica. Se non va subito, riprova più tardi.
5. Sitemap → invia `https://tecnolambro.it/sitemap.xml` nella prima e `https://tecnolambro.com/sitemap.xml` nella seconda.
6. **Non usare «Cambio di indirizzo»**: il .it non si sposta, restano attivi tutti e due.

**5. everything RF**: chiedi che il link dell'azienda porti al .com. Testo pronto, non ho inviato niente:

> Hello, please update the website link on the Tecnolambro company profile and product listings to https://tecnolambro.com (our international website, in English). Thank you.

**Scelte mie da confermare:** gli indirizzi del vecchio sito senza lingua, chiesti sul .com, vanno alle pagine inglesi. `/privacy` e `/cart` sul .com quindi sono in inglese.

## 5) Cosa propongo dopo

1. Dopo la pubblicazione rifaccio le prove sui due domini veri, Lighthouse compreso.
2. Rilettura di un madrelingua per tedesco, spagnolo e cinese.
3. Ogni push fa partire la build su tre progetti Vercel (`tecnolambroo`, `tecnolambrooo`, `tecnolambroooo`): tenere solo l'ultimo, dopo aver controllato che gli altri non servano.
4. Rinnovo dei domini: da un controllo precedente scadono il 12 e il 14/02/2027. Verificare il rinnovo automatico su Aruba.
5. Tra 3-4 settimane guardare in Search Console le pagine indicizzate sui due domini.
