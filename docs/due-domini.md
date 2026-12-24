# Due domini, un sito

Decisione del 24/12/2026. **Ogni lingua vive su un solo dominio.**

| Dominio | Lingua | Esempi |
|---|---|---|
| `tecnolambro.it` | italiano, alla radice | `/`, `/prodotti`, `/contatti` |
| `tecnolambro.com` | inglese alla radice; spagnolo, cinese, tedesco in `/es`, `/zh`, `/de` | `/products`, `/de/produkte` |

Un solo codice e un solo progetto Vercel (`tecnolambroooo`). Le pagine sono tutte pre-generate: l'host decide solo quale mostrare.

## Dove sta cosa

| File | Cosa fa |
|---|---|
| `src/i18n/domini.ts` | i due domini, quale lingua sta dove, x-default. **Punto unico**: nessuna variabile d'ambiente |
| `src/i18n/instrada.ts` | da un indirizzo qualsiasi a quello definitivo (dominio + percorso), in un salto solo |
| `src/i18n/vecchi-indirizzi.ts` | pagine tolte, rinominate e vecchio sito WordPress. Per un nuovo redirect si aggiunge una riga qui |
| `src/proxy.ts` | legge l'host, risponde 301 o mostra la pagina |
| `src/app/seo/[sito]/[file]/route.ts` | `robots.txt`, `sitemap.xml`, `llms.txt` di ogni dominio |
| `src/lib/seo.ts` | canonical, hreflang, Open Graph, dati strutturati |
| `src/lib/cambia-lingua.ts` | passaggio da un dominio all'altro nel browser: la lista «La tua richiesta» segue il cliente, i suoi dati personali no |

`NEXT_PUBLIC_SITE_URL`, `CANONICAL_REDIRECT` e `REDIRECT_HOSTS` **non si usano più**: su Vercel si possono lasciare o togliere, non cambia niente.

## Provare i due siti sul PC

```bash
npm run build
npm start -- -p 3480
```

- italiano: http://it.localhost:3480
- estero: http://com.localhost:3480

Chrome, Edge e Firefox aprono `*.localhost` da soli, senza toccare il file hosts. I redirect tra i due restano sul PC. Vale anche con `npm run dev` (porta 3000).

Prove automatiche, con il server acceso:

```bash
PORTA=3480 node scripts/prova-domini.mjs           # tutti gli indirizzi, con i nomi veri dei domini
PORTA=3480 node scripts/prova-domini-browser.mjs   # cambio lingua, lista, banner, schermate
```

La prima serve una build indicizzabile (`NEXT_PUBLIC_ALLOW_INDEXING=true`, `NEXT_PUBLIC_NEW_LOCALES_NOINDEX=false`) e riscrive la tabella `docs/domini/indirizzi.csv`.

## Provare i due siti sull'anteprima Vercel

L'anteprima ha un indirizzo solo: si sceglie il dominio aggiungendo `?dominio=it` o `?dominio=com`. La scelta resta finché non si chiude il browser (cookie tecnico, solo sulle anteprime). Qui i redirect sono 307 e tutto è `noindex`; sui domini veri sono 301.
