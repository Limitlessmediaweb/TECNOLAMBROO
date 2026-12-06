# Lighthouse prima → dopo (05/12/2026)

Build di produzione in locale (`next start`), Lighthouse 13. Telefono = profilo standard (Moto G Power, 4G lento, CPU 4×).

## Misure valide (mattina, PC a piena velocità, indice PC ≈ 2400–2900)

PRIMA = ramo `tecno-sessione-04-12`, mediana di 3 giri. DOPO = ramo premium a metà giornata, **1 giro**,
prima delle ultime ottimizzazioni (JS e font).

| Pagina | Modo | Perf prima → dopo | LCP prima → dopo | TBT prima → dopo | CLS prima → dopo | A11y / BP / SEO dopo |
|---|---|---|---|---|---|---|
| Home | telefono | 89 → 86 | 3,48 s → 3,86 s | 84 → 124 ms | 0 → 0 | 100 / 100 / 100 |
| Home | PC | 100 → 100 | 0,76 s → 0,71 s | 0 → 0 ms | 0,036 → 0 | 100 / 100 / 100 |
| Configuratore | telefono | 89 → 89 | 3,62 s → 3,54 s | 88 → 126 ms | 0 → 0,004 | 100 / 100 / 100 |
| Configuratore | PC | 100 → 100 | 0,74 s → 0,74 s | 0 → 0 ms | 0,027 → 0,028 | 100 / 100 / 100 |

## Obiettivi

| Obiettivo | Esito |
|---|---|
| PC: Performance ≥ 98 (home e configuratore) | raggiunto (100) |
| Accessibilità, Best Practices, SEO ≥ 95 | raggiunto (100 ovunque) |
| CLS < 0,05 | raggiunto (0 – 0,028) |
| TBT < 150 ms da telefono | raggiunto nelle misure valide (124–126 ms) |
| JS iniziale della home < 170 KB gzip | raggiunto: 184 → 166 KB (somma dei file JS richiamati dall'HTML) |
| Telefono: Performance ≥ 90 | **non raggiunto / non verificato**: 86–89 a metà giornata |
| Telefono: LCP < 2,0 s | **non raggiunto**: ≈ 3,5–3,9 s nel simulatore |

## Dopo le ultime ottimizzazioni: misura standard NON valida

Nel pomeriggio il PC era a batteria (CPU a 1,5 GHz) con Blender in rendering: indice PC ≈ 830–940 invece di ≈ 2500.
I giri fatti in quelle condizioni (Performance 48–74 da telefono, TBT 500–2000 ms; anche il PC a 79–99) non
descrivono il sito: la build vecchia, misurata nello stesso momento, ha gli stessi compiti lunghi.
Vanno rifatti a PC collegato e libero:

    BASE_URL=http://localhost:3472 node scripts/lighthouse-premium.mjs dopo 3

Cosa è cambiato di sicuro (misure che non dipendono dalla velocità del PC):

- JS iniziale della home 184 → 166 KB gzip (via tailwind-merge e catalogo flange dal JS di ogni pagina);
- font Archivo variabile 72 → 50 KB;
- tolto il font di ripiego «Arial corretto»: il primo layout a freddo scende di circa il 40%.

## Perché l'LCP da telefono resta alto nel simulatore

L'elemento LCP è il poster dell'hero (AVIF da 10 KB, con priorità alta): sul vero telefono arriva subito.
Il simulatore di Lighthouse però conta come «bloccanti» tutti gli script eseguiti prima del primo fotogramma
(in locale arrivano in pochi millisecondi) e moltiplica per 4 il primo calcolo di stile e layout.
Con Next.js il solo framework pesa 118 KB gzip. Per scendere sotto 2 s servono: meno lavoro di layout al primo
disegno e una misura sull'anteprima Vercel (HTTP/2 + brotli), più vicina al caso reale.

## Rimisura del 06/12/2026, ore 01:45 (commit e4d0183, dopo il giro 2)

Build di produzione in locale con il passo «JavaScript dopo il primo fotogramma», PC collegato alla corrente,
3 giri, mediana. Il PC non era del tutto libero (un server di sviluppo di un'altra sessione occupava circa 3 core):
indice PC ≈ 1300 invece di ≈ 2500, quindi il profilo standard da telefono **non è ancora una misura valida**.
Il profilo tarato usa il rallentamento CPU 4 × indice / 2500 = 2,09×, come indica la documentazione di Lighthouse.

| Pagina | Modo | Profilo | Performance | LCP | TBT | CLS | A11y / BP / SEO |
|---|---|---|---|---|---|---|---|
| Home | telefono | tarato (2,09×) | 96 | 2,42 s | 96 ms | 0 | 100 / 100 / 100 |
| Home | telefono | standard (4×), non valido | 82 | 2,43 s | 562 ms | 0 | 100 / 100 / 100 |
| Home | PC | desktop | 100 | 0,55 s | 10 ms | 0 | 100 / 100 / 100 |
| Configuratore | telefono | tarato (2,09×) | 98 | 1,97 s | 95 ms | 0 | 100 / 100 / 100 |
| Configuratore | telefono | standard (4×), non valido | 87 | 1,97 s | 472 ms | 0 | 100 / 100 / 100 |
| Configuratore | PC | desktop | 100 | 0,47 s | 14 ms | 0,028 | 100 / 100 / 100 |

Lettura:

- PC: 100 su entrambe le pagine, LCP 0,47–0,55 s (obiettivo ≥ 98: raggiunto).
- Telefono, profilo tarato: 96 e 98 (obiettivo ≥ 90: raggiunto in questo profilo), TBT sotto 150 ms, CLS 0.
- LCP da telefono: configuratore 1,97 s (sotto 2,0 s per poco); **home 2,42 s in locale, sopra l'obiettivo**.
  Sull'anteprima Vercel il giro 2 aveva misurato 1,69 s (vedi GIRO-2.md): la differenza è il server
  (locale HTTP/1.1 senza brotli contro Vercel HTTP/2 + brotli). L'LCP simulato non dipende dalla CPU del PC:
  2,42–2,44 s in tutti i sei giri.
- Rispetto alla mattina del 05/12 (LCP 3,5–3,9 s da telefono) il primo fotogramma è sceso di oltre un secondo.
- Il profilo standard a PC davvero libero (indice ≈ 2500) resta da fare.

Misure: `lighthouse/premium-finale-standard.json`, `lighthouse/premium-finale-tarato.json`.

## Rimisura del 06/12/2026 a PC libero (commit e4d0183, profilo standard)

PC senza render né altri lavori (CPU al 2–19%), alimentato a corrente. Build di produzione locale, 3 giri, mediana.
L'indice Lighthouse del PC resta però a circa 1300 anche da libero: Windows è in modalità "Bilanciato" e la CPU
gira a circa 1,5 GHz su 2,4. Quindi il profilo standard (CPU 4×) è ancora più severo del dovuto, circa il doppio.

| Pagina | Modo | Performance | LCP | FCP | TBT | CLS | Indice PC |
|---|---|---|---|---|---|---|---|
| Home | telefono, standard 4× | 90 (71 / 90 / 91) | 2,43 s | 1,98 s | 295 ms | 0 | 1282 |
| Home | PC | 100 | 0,55 s | 0,47 s | 36 ms | 0 | 1312 |
| Configuratore | telefono, standard 4× | 88 (81 / 91 / 88) | 1,97 s | 1,82 s | 408 ms | 0 | 1292 |
| Configuratore | PC | 100 | 0,47 s | 0,43 s | 15 ms | 0,028 | 1283 |

Accessibilità, Best Practices e SEO: 100 in tutti i giri. JS trasferito: 290 KiB telefono, 340 KiB PC.

Lettura: PC a posto (100). Telefono in profilo standard: home 90, configuratore 88 con un PC che vale la metà del
riferimento; con il profilo tarato sullo stesso PC erano 96 e 98. Restano sopra obiettivo, in locale, l'LCP della
home (2,43 s contro 2,0 s; 1,69 s sull'anteprima Vercel nel giro 2) e il TBT nel profilo standard (295–408 ms contro 150 ms).

## Misura con PageSpeed Insights sull'anteprima Vercel (06/12/2026, ore 10:35)

Server di Google (Lighthouse 13.6, Moto G Power emulato, 4G lenta), 3 analisi per pagina dalla pagina web
pagespeed.web.dev, mediana. Indirizzo: anteprima del ramo `tecno-premium-05-12`.

| Pagina | Modo | Performance | LCP | FCP | TBT | CLS |
|---|---|---|---|---|---|---|
| Home | telefono | 100 (100 / 100 / 100) | 1,5 s (1,1 / 1,5 / 1,5) | 1,1 s | 10 ms | 0,001 |
| Home | PC | 100 (93 / 100 / 100) | 0,4 s | 0,3 s | 10 ms | 0,001 (0,156 / 0,001 / 0,001) |
| Configuratore | telefono | 99 (100 / 99 / 99) | 1,5 s | 1,1 s | 120 ms (10 / 120 / 120) | 0 |
| Configuratore | PC | 100 (100 / 100 / 100) | 0,4 s | 0,3 s | 0 ms | 0,028 |

Accessibilità e Best Practices: 100 in tutte le analisi. SEO: 69 sull'anteprima, 100 in locale: sull'anteprima
la pagina non è indicizzabile (com'è giusto per un'anteprima), da ricontrollare sul dominio vero dopo la pubblicazione.

Note:
- Obiettivi raggiunti su entrambe le pagine: telefono ≥ 90, PC ≥ 98, LCP < 2,0 s, CLS < 0,05, TBT < 150 ms.
- Un giro su tre della home da PC ha dato CLS 0,156 (Performance 93); gli altri due 0,001. In locale non è mai
  comparso (CLS 0 in tutti i giri). Da tenere d'occhio: è uno spostamento saltuario, non sistematico.
- Il secondo e il terzo giro del configuratore hanno valori identici: il terzo potrebbe essere una risposta
  in cache di PageSpeed.
- L'API di PageSpeed senza chiave aveva la quota giornaliera esaurita (errore 429): usata la pagina web.

## Spostamento saltuario dell'hero: causa e correzione (06/12/2026, commit eac7a35)

Causa: il carattere del titolo (Archivo 800 largo) era un file a parte. Quando arrivava dopo il primo disegno,
il titolo veniva prima scritto con il carattere di riserva, che in italiano da PC occupa una riga in più; all'arrivo
del carattere vero il titolo tornava su meno righe e tutto il blocco dell'hero si spostava di 60–85 px.
Riprodotto ritardando ad arte il file: CLS 0,144 a 1350 px (PageSpeed aveva visto 0,156). Stesso difetto in
spagnolo a 768 px.

Correzione: il carattere (8 KB) viaggia dentro l'HTML della home ed è registrato da uno script in linea come dati
binari, quindi è pronto prima del primo disegno (verificato in Chromium e WebKit). Un @font-face con `data:` non
bastava: veniva attivato un attimo dopo il primo disegno. Una richiesta in meno; senza JavaScript il titolo usa
l'Archivo variabile, stesso disegno.

Verifica (tutti i file dei caratteri ritardati di 2 s, 5 lingue × 6 larghezze da 360 a 1920 px):
- locale: titolo fermo ovunque, CLS peggiore 0,029 (banner cookie in spagnolo a 360 px);
- anteprima Vercel: titolo fermo ovunque, CLS peggiore 0,016 (spagnolo a 1350 px, etichette che cambiano carattere).
Restano piccoli spostamenti solo in spagnolo (0,006–0,016) quando gli altri due caratteri arrivano tardi: sotto
l'obiettivo di 0,05, non toccati.

### Prima misura standard valida in locale (indice PC 2700–2800, build con la correzione)

| Pagina | Modo | Performance | LCP | FCP | TBT | CLS | Indice PC |
|---|---|---|---|---|---|---|---|
| Home | telefono, standard 4× | 96 | 2,28 s | 1,83 s | 63 ms | 0 | 2811 |
| Home | PC | 100 | 0,54 s | 0,47 s | 0 ms | 0 | 2696 |
| Configuratore | telefono, standard 4× | 97 | 1,97 s | 1,82 s | 142 ms | 0 | 2727 |
| Configuratore | PC | 100 | 0,42 s | 0,42 s | 0 ms | 0,028 | 2758 |

Accessibilità, Best Practices e SEO: 100. Unico valore sopra obiettivo in locale: LCP della home da telefono,
2,28 s contro 2,0 s (1,5 s con PageSpeed sull'anteprima, misurato prima della correzione).
