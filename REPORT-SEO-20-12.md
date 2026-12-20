# Report SEO – 20/12/2026

Ramo `migliorie-19-12`, push solo su `nuovo/migliorie-19-12`.
Anteprima: https://tecnolambroooo-git-migliorie-19-12-limitlessmediaweb.vercel.app

La sessione è partita alle 10:56. Alle 17:33 si è interrotta per un errore di rete (PC offline) ed è ripresa alle 17:47. Il lavoro sta in 5 commit:

| Commit | Contenuto |
|---|---|
| `cd2f340` | `scripts/seo-audit.mjs`: controllo automatico sull'HTML reale (lang, title/description, canonical, hreflang, og:locale, robots, JSON-LD, H1 e salti di titolo, alt, «rumore» 3D, link «Configura» senza nome) |
| `d655a93` | Schede flangia con canonical, hreflang, title e description propri (prima avevano quelli di /flange). `lastmod` della sitemap preso dalla storia git |
| `413de0e` | Testi SEO in 5 lingue: title e description unici, testo tecnico in home e in Twist, Transizioni, Terminazioni, Pressurizzatori e Spessori, titoli con parole chiave, informativa cookie corretta |
| `a98eb14` | Alt descrittivi per famiglia e flange, l'invito «3D» tolto dal testo indicizzato, «Configura» con il nome della famiglia, flange «*» scritte in chiaro, flange compatibili cliccabili |
| `157e7e6` (ripresa) | JSON-LD: `ItemList` in /prodotti, immagine nel `Product` delle famiglie, `Product` nelle schede flangia. Title e description delle schede flangia nei limiti. Dalla scheda flangia, link ai prodotti su cui si monta |

## Come ho controllato

Ho fatto la build e lanciato `next start` in locale, poi `scripts/seo-audit.mjs --tutte` su tutte le pagine della sitemap. Il controllo è girato in due modi:
- **come l'anteprima di oggi**: tutto `noindex` (`NEXT_PUBLIC_ALLOW_INDEXING` non è attivo) e es/zh/de "in revisione";
- **come al lancio**: con `NEXT_PUBLIC_ALLOW_INDEXING=true` e `NEXT_PUBLIC_NEW_LOCALES_NOINDEX=false`. Erano variabili solo del processo locale: le variabili su Vercel non le ho toccate. Il controllo ha coperto **1515 pagine**.

| Controllo | Prima della ripresa | Dopo |
|---|---|---|
| Problemi trovati, simulazione di lancio (1515 pagine) | 4663 (anteprima, 606 pagine) | **10** (solo title di 49 caratteri, vedi sotto) |
| Lighthouse mobile, simulazione di lancio: home, /prodotti, /prodotti/twist, /en/flanges/UBR-100 | SEO 69 (per il noindex) | **SEO 100 · Best Practices 100** su tutte e 4 |

Le prestazioni le ha misurate la sessione di stamattina sull'anteprima Vercel (`REPORT-20-12.md`): home mobile P80–82 con LCP 1,9 s, /prodotti P88–92, configuratore P89; desktop 100 ovunque. Accessibilità e Best Practices erano già a 100.

## Punto per punto (prompt originale)

| # | Punto | Esito |
|---|---|---|
| 1 | hreflang, og:locale, canonical, `<html lang>` | **Già ok.** Con l'indicizzazione aperta ogni pagina ha hreflang it, en, es, zh-Hans, de e x-default, coerenti con la sitemap, e og:locale più gli alternate per tutte e 5 le lingue. Canonical giusto per lingua; `lang` giusto (zh-Hans). **Oggi** l'anteprima mostra solo it/en perché es/zh/de sono `noindex` finché `NEXT_PUBLIC_NEW_LOCALES_NOINDEX` resta `true` (scelta già presa: prima serve la revisione di un madrelingua). Quando la si spegne, hreflang e sitemap passano a 5 lingue da soli |
| 2 | JSON-LD | **Corretto.** C'erano già Organization (ragione sociale, sede legale, P.IVA, REA, telefoni, email, fondazione 1987, logo, certificazioni ISO), LocalBusiness (sede operativa di Miradolo, orari), WebSite, BreadcrumbList su tutte le pagine interne, Product sulle famiglie e sulle misure WR, ItemList in home e FAQPage in Contatti. Nella ripresa ho aggiunto l'`ItemList` in /prodotti, l'`image` nel Product delle famiglie (la stessa foto delle card) e il `Product` nelle schede flangia (sigla, norma, WR, sku = codice). Nessun campo vuoto e nessun `price` o `offers` (verificato dallo script su tutte le pagine) |
| 3 | Alt delle immagini | **Corretto** (`a98eb14`) |
| 4 | Gerarchia dei titoli | **Già ok / corretto** (`413de0e`): un solo H1 per pagina, nessun salto di livello su 1515 pagine, titoli con le parole chiave |
| 5 | Testo tecnico | **Corretto** (`413de0e`): home e le 5 famiglie deboli, in 5 lingue |
| 6 | Title e meta description | **Corretto.** Le pagine statiche e le famiglie erano a posto già con `413de0e`. Nella ripresa ho corretto le **schede flangia**: in inglese 170 title superavano i 60 caratteri, e in it/en 251 description superavano i 155. Adesso, se il testo è troppo lungo, si usa una variante breve, presente in tutte e 5 le lingue. Restano 10 title inglesi/tedeschi di 49 caratteri (es. «CMR 90 flange for WR-90 waveguide \| Tecnolambro»): uno sotto la soglia, nessun danno |
| 7 | Rumore «3D» e «Configura» | **Corretto** (`a98eb14`) |
| 8 | Tabelle in /prodotti | **Già ok**: `th scope="col"`/`"row"`, «Potenza» con `colSpan={2} scope="colgroup"`, colonna Configura con `rowSpan={2}`. Le flange «*» sono scritte in chiaro (`a98eb14`). Le celle «Su richiesta» sono dati che mancano davvero: non li ho inventati |
| 9 | Link interni e breadcrumb | **Corretto.** Breadcrumb visibili e in JSON-LD su tutte le pagine interne. Dalle schede prodotto si va alle flange (`a98eb14`). Nella ripresa ho aggiunto il percorso inverso: dalla scheda flangia alle famiglie su cui si monta. `check:links`: 2009 pagine, 0 link rotti |
| 10 | Tecnico | **Già ok.** Sitemap con `lastmod` dalla storia git (`d655a93`). `robots.txt`: in anteprima `Disallow: /`; al lancio `Allow: /`, `/dev/` escluso, Sitemap e Host. Trailing slash: `/prodotti/` → 308 → `/prodotti`. La 404 ha status 404, è `noindex` e porta link a Home, Prodotti e Preventivo. Il redirect degli host secondari (www, .com, vercel.app) è già nel codice (`next.config.ts`) e si attiva con `CANONICAL_REDIRECT=true`. Il tag `google-site-verification` ha un punto unico, legge `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` e non esce mai vuoto (controllato) |
| 11 | Core Web Vitals | **Già ok / non toccato.** Hero con `fetchPriority="high"`, font con `display: swap`, immagini AVIF/WebP. Misure di stamattina sopra; non c'era nessuna ottimizzazione semplice e sicura da fare senza toccare il 3D |

Controlli prima del push: `npm run build` ok, `npx tsc --noEmit` ok, eslint 0 errori (2 avvisi già presenti in `opengraph-image.tsx`), `npm run i18n:check` 0 errori, `npm run check:links` ok.

## Cosa resta / da decidere

1. **Indicizzazione chiusa fino al lancio**: al momento giusto vanno impostate su Vercel `NEXT_PUBLIC_ALLOW_INDEXING=true` e `CANONICAL_REDIRECT=true`. Lo fa Riccardo.
2. **es / zh / de**: restano `noindex` finché un madrelingua non rivede i testi. Dopo basta `NEXT_PUBLIC_NEW_LOCALES_NOINDEX=false` e hreflang e sitemap passano a 5 lingue.
3. **Product senza prezzo**: è valido per schema.org, ma Google mostra la scheda prodotto «ricca» solo con `offers`, `review` o `aggregateRating`. In Search Console, nel report «Snippet prodotto», gli elementi potrebbero comparire come «non validi». Non è una penalizzazione: i prezzi non li mettiamo per scelta.
4. **Celle «Su richiesta»** nelle tabelle: mancano i dati veri (vedi `DATI-DA-CHIEDERE.md`).
5. `geo` (coordinate della sede) in LocalBusiness: serve la conferma del titolare.

## Cambio dominio a tecnolambro.com (non fatto, solo mappato)

**L'URL del sito è già centralizzato**: canonical, hreflang, sitemap, robots (Sitemap e Host), og:url, og:image e tutti gli `@id`/`url` del JSON-LD arrivano da `ENV.siteUrl`, cioè dalla variabile **`NEXT_PUBLIC_SITE_URL`**. Nota: nel `.env.local` del PC è già `https://www.tecnolambro.com`, ed è per questo che le prove locali escono con .com. Su Vercel va controllato cosa c'è impostato.

Punti del codice dove compare `tecnolambro.it`:

| File | Riga | Uso | Al cambio |
|---|---|---|---|
| `src/data/site.ts` | 174 | valore di riserva di `siteUrl` se manca `NEXT_PUBLIC_SITE_URL` (alimenta canonical, hreflang, sitemap, robots, og, JSON-LD) | cambiare il valore di riserva e la variabile su Vercel |
| `next.config.ts` | 11 | stesso valore di riserva, per i redirect degli host | come sopra |
| `next.config.ts` | 14 | elenco degli host da reindirizzare (`REDIRECT_HOSTS`): oggi include `tecnolambro.com` e `www.tecnolambro.com` | togliere .com e aggiungere `tecnolambro.it` e `www.tecnolambro.it` (anche nella variabile `REDIRECT_HOSTS`, se è impostata) |
| `.env.example` | 4, 28 | esempio di `NEXT_PUBLIC_SITE_URL` e di `REDIRECT_HOSTS` | aggiornare |
| `scripts/seo-audit.mjs` | 14 | dominio atteso nel controllo (oppure `SITE_URL=…`) | aggiornare |
| `src/3d/disegno/flangia-pdf.ts` | 34, 36 | piè di pagina e link nei PDF delle flange | mettere il nuovo dominio (meglio leggere `ENV.siteUrl`) |
| `src/lib/pdf.ts` | 54 | campo «Creator» dei PDF | idem |
| `messages/*.json` | 1067 (`sheetFooter`) | testo «tecnolambro.it/shop» nel piè delle schede, in 5 lingue | aggiornare il testo |

L'email `info@tecnolambro.it` (site.ts, modulo preventivo, SMTP Aruba, testi privacy/termini) **resta com'è**: la casella non cambia con il dominio del sito.

**Inglese alla radice e italiano in /it**: oggi la lingua predefinita è l'italiano (`DEFAULT_LOCALE = "it"` in `src/i18n/locales.ts`, `localePrefix: "as-needed"` in `src/i18n/routing.ts`) e anche x-default punta all'italiano. Per passare all'inglese basta cambiare `DEFAULT_LOCALE` in `"en"`: rotte, hreflang, x-default e sitemap si adeguano da soli. In più servono:
- redirect 308 dai vecchi URL italiani senza prefisso (es. `/prodotti` → `/it/prodotti`) e dagli URL inglesi `/en/...` → `/...`, in `next.config.ts`;
- un ricontrollo dei collegamenti scritti a mano nei testi.

È un cambio a parte, da fare insieme al dominio.

## Azioni SEO fuori dal codice (in ordine di impatto)

1. **Google Search Console** (lo fa Riccardo): verificare la proprietà di dominio, inviare `sitemap.xml` subito dopo il lancio, controllare «Pagine» e «Snippet prodotto». Se si passa a .com, verificare entrambi i domini e usare «Cambio di indirizzo».
2. **Google Business Profile** per la sede di Miradolo Terme: categoria «Produttore di componenti elettronici» o simile, gli stessi orari del sito, foto vere dell'officina, link al sito.
3. **everything RF** (lo fa Riccardo): scheda azienda e prodotti con il link alle pagine delle famiglie e delle misure WR.
4. **LinkedIn**: pagina aziendale completa (sito, settori, sede) e post con le foto vere del collaudo.
5. **Backlink reali**: fornitori di materiali, associazioni di categoria, enti di certificazione (elenco delle aziende certificate) e clienti che citano i fornitori. Senza fare nomi sul sito.
6. **Articoli tecnici** (uno al mese, in IT ed EN): come scegliere tra flessibile twistabile e seamless; tabella WR, bande e flange compatibili; come specificare una guida d'onda su disegno; collaudo VSWR e tenuta in pressione.
7. **Revisione madrelingua** di es/zh/de per poterle indicizzare.

## Difficoltà

- La sessione si è fermata alle 17:33 per un errore di rete (API non raggiungibile, PC offline). L'ho ripresa dai commit senza rifare il lavoro già fatto.
- `next start` in locale funziona solo con `SWC_NATIVE_BINDING_CACHE` impostata, come per la build.
- Le pagine es/zh/de e l'indicizzazione sono chiuse da variabili d'ambiente: per verificarle ho simulato il lancio con variabili locali del solo processo.
