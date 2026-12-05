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
