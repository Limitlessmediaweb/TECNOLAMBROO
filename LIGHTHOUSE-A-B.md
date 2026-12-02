# Lighthouse telefono: hero A e hero B (03/12/2026)

Mediana di 3 misure, Lighthouse in modalità telefono (Moto G Power, 4G lento, CPU 4×), build di produzione
in locale (`next start`), script `scripts/lighthouse-mediana.mjs`. Rapporti in `lighthouse/` (non in git).

| Pagina | Perf | LCP | TBT | CLS | Peso |
|---|---|---|---|---|---|
| PRIMA: home di prima (= hero B) | 89 | 3,67 s | 131 ms | 0 | 514 KiB |
| DOPO: home hero A (`/?hero=a`, default) | 92 | 3,26 s | 54 ms | 0 | 604 KiB |
| DOPO: home hero B (`/?hero=b`) | 88 | 3,72 s | 53 ms | 0 | 527 KiB |

Obiettivo hero A: LCP < 2,5 s e TBT < 200 ms. TBT raggiunto; LCP no in laboratorio (tra 2,9 e 3,3 s nelle
varie misure). In laboratorio la foto e il testo si vedono a 0,5 s (misura non rallentata): il tempo simulato
viene dai ~250 KB di JavaScript del sito (React, Next, componenti di tutte le pagine) che partono insieme.
Il peso in più dell'hero A sono le immagini sotto la piega (card prodotti e miniature delle flange), caricate
in differita.

Fatto: font del titolo 6 KB con preload (prima 72 KB), foto hero telefono 5 KB AVIF dentro l'HTML, foto PC
AVIF/WebP alla misura giusta, GSAP caricato dopo il load, niente 3D né animazioni sopra la piega.
Provato e tolto: CSS inline di Next (`experimental.inlineCss`): il CSS finiva due volte nella pagina, FCP da
1,2 a 1,8 s.
