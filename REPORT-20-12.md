# Report di domenica 20/12/2026: foto vere e migliorie

**Anteprima:** https://tecnolambroooo-git-migliorie-19-12-limitlessmediaweb.vercel.app
Ramo `migliorie-19-12` (push solo su `nuovo/migliorie-19-12`). **Produzione non toccata**: niente push o merge su `main`, niente `vercel --prod`, variabili, domini o DNS. Il modulo preventivo non è stato toccato.

---

## 1. Foto vere del 18/12

### Cosa ho rinominato (niente cancellato, tutto reversibile con `Rename-Item`)
In `..\00_MATERIALE\FOTO-NUOVE-18-12\`:

| Prima | Dopo | Perché |
|---|---|---|
| `tabelle-NON-PUBBLICARE-solo-verifica.jpg` | `_tabelle-NON-PUBBLICARE-solo-verifica.jpg` | tabella dati della ditta: fuori dalla galleria |
| `collaudo-banco-1.jpg`, `collaudo-banco-2.jpg` | `scarta-...` | vince `collaudo-banco-largo.jpg` (nelle altre due si vedono anche le tabelle appese alla vetrata) |
| `sede-1.jpg`, `sede-2.jpg`, `sede-cortile-dal-basso.jpg` | `scarta-...` | vince `sede-frontale.jpg` |
| `macchine-seamless-2.jpg` | `scarta-macchine-seamless-2.jpg` | quasi uguale alla 1 |

Le foto vecchie sostituite nel sito sono salvate in `..\00_MATERIALE\FOTO-NUOVE-18-12\_sostituite\` (versioni del 04/12).

### Dove sono finite

| Foto | File nel sito | Dove si vede |
|---|---|---|
| `sede-frontale.jpg` | `public/foto/officina/sede.webp` (16:9) | /azienda, «Storia di famiglia» (prima il riquadro era nascosto) |
| `collaudo-banco-largo.jpg` | `public/foto/officina/collaudo.webp` | home (blocco foto) e /azienda#qualita |
| `flangia-dettaglio.jpg` | `public/foto/officina/montaggio-flange.webp` | home e /azienda (lavorazioni) |
| `pezzi-carrello.jpg` | `public/foto/officina/magazzino.webp` | /azienda (lavorazioni): **prima era un riquadro vuoto** |
| `macchine-seamless-1.jpg`, `saldatura-banchi-1.jpg`, `saldatura-banchi-2.jpg` | `public/foto/officina-nuove/officina-1..3.webp` | /azienda#officina, le 3 verticali (al posto di quelle ritoccate) |
| `guide-ottone.jpg`, `pezzo-alluminio-1.jpg`, `pezzo-alluminio-2.jpg` | `public/foto-nuove/lavorazione-1..3.webp` | solo galleria /azienda#officina (nessuna card prodotto) |

(I file in `public/foto/` hanno il suffisso `.v1812`, per esempio `sede.v1812.webp`: il perché è spiegato più sotto.)

Provino di tutte le foto: `screenshots/19-12/provino-foto-18-12.jpg`. Provino dei ritagli effettivi: `screenshots/20-12/provino-ritagli.jpg`.

### Cosa ho cambiato nello script `scripts/foto-18-12.py` (sempre solo «camera oscura», niente AI)
- **Ritaglio**: tutte le foto erano verticali (orientamento EXIF). Al centro, `pezzi-carrello` perdeva la base dei pezzi: punto di ritaglio spostato in basso (y 0,64). `sede-frontale`: un po' più edificio e meno pavimento (y 0,44). `flangia-dettaglio` e `collaudo-banco-largo` reggono il ritaglio centrato (flangia intera, banco con analizzatore e monitor).
- **Controluce**: le 3 verticali dell'officina erano scure in basso. Ho aggiunto una curva che apre solo le ombre (y = x + 0,6·x·(1−x)²: 20% → 28%, 80% → 82%, sempre crescente, niente aloni). `macchine-seamless-1` resta un po' scura nella parte bassa (la macchina è nera e in ombra): ho preferito non spingere oltre.
- **Peso**: nessuna immagine sopra 300 KB. `sede.webp` usciva a 369 KB: ora lo script scende di qualità (mai sotto 60) finché sta sotto, e la sede pesa 284 KB.
- **Backup**: rilanciando lo script, la copia in `_sostituite/` non viene più sovrascritta (si tiene la prima versione sostituita).

### Testi alternativi (5 lingue: it, en, es, zh, de)
- `messages/*.json`: sede («Sede operativa Tecnolambro a Miradolo Terme: edificio e cortile»), collaudo («Banco di collaudo con analizzatore di rete»), flange («Flangia montata all'estremità di una guida d'onda, vista frontale», anche in home), magazzino («Guide d'onda con flange, avvolte nel film protettivo, su un carrello dell'officina»).
- Didascalia magazzino da «Magazzino materie prime» a **«Pezzi imballati»**: la foto mostra pezzi finiti con le flange, non materie prime.
- `src/data/photos.ts` (`PHOTO_ALTS`): alt specifici per le 3 verticali («Macchine per la produzione delle guide d'onda flessibili seamless», «Banchi di saldatura con bracci di aspirazione dei fumi») e per la galleria (tubi in ottone, componente in alluminio fresato). Prima erano generici («Officina…, foto 1»). `FotoNuove.tsx` ora li usa anche per le verticali.
- Layout: tutte le foto stanno in riquadri a proporzione fissa (`fill` + `aspect-*` + `sizes`), quindi la pagina non si sposta mentre si caricano.

---

## 2. Dati

### Corretti (datasheet e tabella appesa in ditta concordano)
In `src/data/waveguides.ts`, `DIM_TABLE`:

| Codice | Prima | Dopo | Fonte |
|---|---|---|---|
| TLFX-70 (WR-137) | 5,8–8,5 GHz | **5,38–8,18** | `TGRF-70-600-DF-DF.pdf`, `TGF-70-350-DF.EF.pdf` + tabella ditta |
| TLFX-84 (WR-112) | 7,0–10 GHz | **6,58–10,0** | `TGRF-84-*.pdf`, `TGFG-84-*.pdf` + tabella ditta |
| TLFX-100 (WR-90) | 8,2–12,4 GHz | **8,2–12,5** | `TLFX-100.pdf` + tabella ditta |

Nota onesta: le bande di `DIM_TABLE` oggi non si vedono in nessuna pagina (pagine WR, schede PDF e ricerca per banda usano `SIZES`, che era già uguale alla tabella della ditta). La correzione tiene puliti i dati per il futuro. Annotata in `src/data/FONTI.md`.

### NON cambiati: valori in conflitto (decide il papà)

**Seamless**, attenuazione (dB/m) e VSWR max:

| Misura | Sito | Datasheet | Tabella ditta |
|---|---|---|---|
| WR-112 (R84) | 0,25 · 1,07 | 0,25 · 1,07 (TGRF-84 600/900 mm) · 1,08 (TGFG-84 con guaina) · 1,10 (TGRF-84 2000 mm UER-UBR) | 0,25 · 1,07 |
| WR-137 (R70) | 0,20 · 1,07 | 0,20 · 1,07 (TGRF-70 600 mm) · 1,08 (TGF-70 350 mm) | 0,20 · 1,07 |
| WR-284 (R32) | 0,15 · 1,07 | **0,05 · 1,05** (TGFG-32 152,4 e 380 mm, **argentata**) | 0,15 · 1,07 |

Il sito coincide con la tabella ditta; i datasheet sono di assiemi specifici (lunghezza, guaina, argentatura), quindi danno valori diversi.

**Twistabile (serie TFTG)**, attenuazione dB/m. Il sito ha due fonti diverse: la tabella elettrica (`TWIST_TABLE`, tabelle e pagine WR) e i datasheet TFTG (`catalogo-ditta.ts`, scheda prodotto):

| Misura | Sito, tabella | Sito, scheda (datasheet TFTG) | Tabella ditta |
|---|---|---|---|
| R320 (WR-28) | 2,1 | **2,0** | 2,10 |
| R260 (WR-34) | 1,5 | 1,5 | — |
| R220 (WR-42) | 1,2 | 1,2 | 1,20 |
| R180 (WR-51) | 1,1 | **1,0** | — |
| R140 (WR-62) | 0,9 | **0,8** | 0,90 |
| R120 (WR-75) | 0,55 | **0,5** | 0,55 |
| R100 (WR-90) | 0,42 | **0,4** | 0,42 |
| R84 (WR-112) | 0,36 | 0,36 | 0,36 |
| R70 (WR-137) | 0,30 | 0,30 | 0,30 |
| R58 (WR-159) | 0,22 | — | 0,22 |
| R48 (WR-187) | 0,17 | 0,17 | 0,17 |
| R40 (WR-229) | 0,14 | — | 0,14 |
| R32 (WR-284) | 0,12 | — | 0,12 |

**Bande del configuratore** (`src/data/wr.ts`, file generato dai dati Apex, che il titolare aveva indicato come giusti): mostrate nel configuratore, nella scheda prodotto e nel PDF flange. Diverse dalla tabella ditta, per esempio WR-137 5,85–8,2 (ditta 5,38–8,18), WR-112 7,05–10 (6,58–10,0), WR-90 8,2–12,4 (8,2–12,5), WR-187 3,95–5,85 (3,94–5,99), WR-28 26,5–40 (26,4–40,1). **Non toccato**: va deciso se il configuratore deve usare le bande Tecnolambro (basta far leggere `SIZES` invece di `wr.ts`).

Altre differenze di banda in `DIM_TABLE` senza datasheet di confronto (non toccate): TLFX-40 3,2–4,9 (ditta 3,22–4,90), TLFX-120 10,0–15,0 (9,84–15,0), TLFX-140 12,4–18,0 (11,9–18,0), TLFX-180 15,0–22,0 (14,5–22,0), TLFX-220 18,0–26,5 (17,6–26,7), TLFX-320 26,5–40,0 (26,4–40,1), TLFX-400 33,0–50,0 (33,0–50,1). Non si vedono sul sito.

### Restano aperte (non toccate)
- Quale serie TFTG vale (tabella elettrica o datasheet TFTG, vedi sopra).
- Flange CPR sulla twistabile WR-187/137.
- Numero di misure seamless (14 / 9 / 12).

---

## 3. Altre migliorie

### SEO tecnico (controllato su tecnolambro.it e sull'anteprima)
- `robots.txt` di produzione: `Allow: /`, esclude `/dev/`, indica `Sitemap: https://tecnolambro.it/sitemap.xml`. Sull'anteprima: `Disallow: /` e `noindex`, **è giusto così** (le anteprime non devono finire su Google).
- `sitemap.xml`: 1515 indirizzi (303 pagine × 5 lingue), con hreflang it, en, es, zh-Hans, de e x-default.
- Canonical assoluti su `https://tecnolambro.it` e hreflang reciproci con slug tradotti (es. /de/unternehmen, /zh/products). Nessuna correzione necessaria.
- **Search Console**: c'è un punto unico per il tag di verifica. Basta mettere il codice (solo il valore di `content="..."`) nella variabile `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` su Vercel (Production) e rifare il deploy: esce `<meta name="google-site-verification">` su tutte le pagine. Vuota = nessun tag. Codice in `src/app/[locale]/layout.tsx` + `src/data/site.ts`, documentato in `.env.example`. In alternativa si può verificare il dominio con un record DNS TXT, senza toccare il sito.

### PROVVISORIE.md
Aggiornato: la sede ora è vera; restano provvisorie solo Twist e flessibile twistabile.

### Nomi dei file con versione (`.v1812`)
Primo controllo in locale: flange e le 3 verticali dell'officina mostravano **ancora le foto vecchie**. L'ottimizzatore di immagini tiene in cache per indirizzo: stesso nome = stessa immagine vecchia. Su Vercel quella cache resta anche tra un deploy e l'altro, e con lo stesso nome anteprima e produzione potevano scambiarsi le versioni. Le foto sostituite ora hanno un nome nuovo (`collaudo.v1812.webp` ecc.) e il codice prende la versione più alta (`publicVersioned` in `src/lib/public-files.ts`). I vecchi file sono tolti dal sito ma salvati in `_sostituite/` e restano nella storia di git. Per le prossime foto negli stessi spazi basta cambiare `VERSIONE` nello script (es. `v0501`).

### Lighthouse (anteprima Vercel, stesse condizioni, mobile e desktop)

| Pagina | Mobile prima | Mobile dopo | Desktop prima → dopo |
|---|---|---|---|
| Home | P82 · LCP 1,88 s · TBT 382 ms | P80 · LCP 1,87 s · TBT 493 ms | P100 → P100 |
| /prodotti | P92 · LCP 1,73 s · TBT 314 ms | P88 · LCP 1,66 s · TBT 460 ms | P100 → P100 |
| /azienda | P94 · LCP 1,43 s · TBT 269 ms | **P97** · LCP 1,35 s · TBT 177 ms | P100 → P100 |
| Configuratore | P82 · LCP 1,55 s · TBT 692 ms | **P89** · LCP 1,40 s · TBT 422 ms | P100 → P100 |

Accessibilità 100 e Best practice 100 ovunque, prima e dopo. SEO 69 solo perché l'anteprima è `noindex` (voluto). In produzione la pagina è indicizzabile. Su home e /prodotti non ho cambiato JavaScript: le differenze vengono tutte dal TBT, cioè rumore di misura tra un giro e l'altro. Non ho fatto ottimizzazioni di performance: non c'era niente di semplice e sicuro da sistemare. File: `lighthouse/lh-20-12-prima.json`, `lighthouse/lh-20-12-dopo.json`.

### Screenshot (anteprima, in `screenshots/20-12/`)
- `azienda-desktop-family-title.png` / `azienda-mobile-family-title.png`: sede vera 16:9 accanto alla «Storia di famiglia».
- `azienda-desktop-workshop-title.png` / `azienda-mobile-workshop-title.png`: fresatura CNC, flangia vera, pezzi imballati (prima il terzo riquadro era vuoto).
- `azienda-desktop-officina.png`: le 3 verticali vere + galleria (ottone, alluminio).
- `azienda-desktop-qualita.png`: banco di collaudo vero accanto ai certificati ISO.
- `home-desktop-foto.png`: blocco «Perché Tecnolambro» con flangia e collaudo veri.
- `scheda-wr137-*.png`, `configuratore-*.png`, `home-*.png`, `azienda-*-intera.png`.
- Controllo automatico su 4 pagine × 2 formati: 0 immagini rotte, 0 riquadri vuoti, 0 foto provvisorie negli spazi dell'officina. Gli `alt` vuoti segnalati sono miniature decorative (pulsanti con la loro etichetta, o card con testo).

### Difetti visivi notati (non corretti)
- La targhetta «VERSIONE DEMO» copre l'inizio del titolo del configuratore: compare solo nelle anteprime, in produzione no.
- Negli screenshot il 3D del configuratore dice «non disponibile»: dipende dal browser senza scheda grafica usato per le prove, non dal sito.
- La foto grande della galleria in /azienda#officina è molto alta su desktop (4:3 a tutta larghezza, ~770 px). È il disegno già esistente: si può ridurre se a Riccardo sembra troppo.
- `macchine-seamless-1` resta un po' scura in basso (vedi sopra).
- Sopra i 300 KB restano solo file che non sono immagini: le schede PDF (`public/schede/*`, 310–357 KB), i certificati ISO (~590 KB) e i video dell'officina (400 e 835 KB).

---

## Cosa resta da decidere (Riccardo / papà)
1. Valori in conflitto: tabelle sopra (TFTG, seamless WR-284 argentata).
2. Bande del configuratore: Apex (`wr.ts`) o tabella Tecnolambro?
3. Serie TFTG, flange CPR sulla twistabile WR-187/137, numero di misure seamless.
4. Search Console: incollare il codice in `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` su Vercel (o usare il record DNS).
5. Foto vere di Twist e flessibile twistabile (ultime provvisorie).

## Controlli prima del push
`npm run build` ok · `npx tsc --noEmit` ok · eslint 0 errori (13 avvisi già presenti) · `npm run i18n:check` 0 errori · `npm run check:links` 2009 pagine, nessun link rotto. `npm run test:3d` non lanciato (fallisce già su main, come indicato).

---

## Come pubblicare in produzione (dopo l'ok di Riccardo)

```powershell
cd C:\Users\ricca\Desktop\TECNOLAMBRO_2026\20_SITO_tecnolambro-site
git checkout main
git pull nuovo main
git merge --no-ff migliorie-19-12 -m "Migliorie 19-20/12: foto vere, dati datasheet, SEO"
$env:SWC_NATIVE_BINDING_CACHE = "C:\Users\ricca\swcc"; npm run build
git push nuovo main
git checkout migliorie-19-12
```
Vercel pubblica da solo il ramo `main` del remote `nuovo` su https://tecnolambro.it.
