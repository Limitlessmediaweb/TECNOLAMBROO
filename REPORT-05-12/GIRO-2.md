# Tecnolambro – sito premium, giro 2 (05/12/2026)

Ramo `tecno-premium-05-12` · anteprima: https://tecnolambroooo-git-tecno-premium-05-12-limitlessmediaweb.vercel.app
Schermate: `REPORT-05-12/giro2/` · misure: `lighthouse/premium-giro2-*.json`

## Cosa è stato fatto

1. **Configuratore, trattamenti interni**: cavità vera con spessore di parete; nell'esploso spaccato del corpo ed etichetta «Trattamento interno: …».
2. **Flange mai verniciate** in tutti i 3D (configuratore, home, schede, card): la vernice sta solo sul corpo del tubo.
3. **Card prodotti e flange**: foto da catalogo (render Blender Cycles del modello vero, AVIF/WebP) che diventa 3D al passaggio del mouse o al tocco, stessa inquadratura, dissolvenza, rotazione lenta; three.js si carica solo quando serve. `public/foto-prodotti/<famiglia>/` accoglie le foto vere, che sostituiscono i render da sole.
4. **Titoli**: 8 titoli riscritti in 5 lingue (tabella sotto), nessun dato nuovo.
5. **Prestazioni da telefono**: CSS e poster dentro l'HTML, JavaScript dopo il primo fotogramma, primo disegno solo a hero completo.
6. **Rifiniture**: logo più grande nella targhetta, banner cookie che non copre il testo dell'hero, 4 foto vere in Azienda, 7 immagini inutilizzate cancellate.

## Lighthouse (3 giri, mediana, anteprima Vercel)

Il PC era occupato per tutta la sessione (indice Lighthouse 600–1250; sotto ~1500 il profilo standard non vale; un'altra sessione teneva Blender aperto). Per questo ci sono due misure: profilo standard (non valido su questo PC oggi) e profilo tarato sulla velocità reale del PC (metodo indicato da Lighthouse: rallentamento CPU = 4 × indice / 2500).

**Telefono, profilo tarato (confronto alla pari)**

| Pagina | | Performance | LCP | TBT | CLS |
|---|---|---|---|---|---|
| / | prima | 90 | 2,48 s | 114 ms | 0 |
| / | dopo | **98** | **1,69 s** | 85 ms | 0 |
| /configuratore | prima | 87 | 2,94 s | 250 ms | 0 |
| /configuratore | dopo | **96** | **1,64 s** | 194 ms | 0 |

**Profilo standard (CPU 4×), PC occupato: valori non validi, riportati per completezza**

| Pagina | Modo | | Performance | LCP | TBT | CLS | Indice PC |
|---|---|---|---|---|---|---|---|
| / | telefono | prima | 77 | 1,92 s | 808 ms | 0 | 920 |
| / | telefono | dopo | 67 | 1,94 s | 2874 ms | 0 | 863 |
| /configuratore | telefono | prima | 78 | 2,67 s | 727 ms | 0 | ~1000 |
| /configuratore | telefono | dopo | 75 | 1,83 s | 1149 ms | 0 | 1016 |
| / | PC | prima | 99 | 0,68 s | – | 0 | ~900 |
| / | PC | dopo | 95 | 0,48 s | 169 ms | 0 | 1115 |
| /configuratore | PC | prima | 100 | 0,67 s | – | – | ~1000 |
| /configuratore | PC | dopo | 100 | 0,48 s | 43 ms | 0,028 | 1215 |

Lettura: LCP sotto 2,0 s su entrambe le pagine in tutte e due le misure. Performance ≥ 90 da telefono raggiunta nel profilo tarato (98 e 96), **non confermata nel profilo standard** perché il PC era occupato: va rimisurata a PC libero. Home da PC 95 (obiettivo 98) per lo stesso motivo: il tempo di blocco dipende dalla CPU. Accessibilità e Best Practices 100; SEO 69 perché l'anteprima Vercel è «noindex».

**Rimisura del 06/12/2026 a PC scarico (profilo standard, CPU 4×, 3 giri, mediana)**

CPU all'11% a riposo, PC a corrente, ma l'indice Lighthouse è rimasto 1250–1330 (piano energetico «Bilanciato»): sotto la soglia di ~1500, quindi i valori da telefono restano pessimistici.

| Pagina | Modo | Performance | LCP | TBT | CLS | Indice PC |
|---|---|---|---|---|---|---|
| / | telefono | 84 (78, 84, 84) | 1,68 s | 596 ms | 0 | 1256 |
| /configuratore | telefono | 88 (88, 89, 84) | 1,60 s | 437 ms | 0 | 1324 |
| / | PC | 100 (100, 100, 100) | 0,44 s | 40 ms | 0 | 1299 |
| /configuratore | PC | 100 (100, 100, 100) | 0,44 s | 19 ms | 0,028 | 1313 |

Lettura: PC ≥ 98 raggiunto (100 su entrambe le pagine). LCP da telefono sotto 2,0 s raggiunto. Performance da telefono 84 e 88 nel profilo standard: **sotto 90**, con un PC che misura a metà della velocità di riferimento; il profilo tarato dà 98 e 96.

Seconda prova lo stesso giorno con la modalità di alimentazione di Windows su «Prestazioni migliori» (il piano «Prestazioni elevate» su questo PC non esiste): l'indice non è salito (860–1300) e i giri sono stati più irregolari. Mediane: home telefono 82 (67, 84, 82), configuratore telefono 81 (81, 85, 70), home PC 97 (91, 97, 99), configuratore PC 100. La modalità è stata rimessa com'era. Su questo PC il profilo standard da telefono non arriva a una misura valida: serve un altro PC o PageSpeed Insights sul dominio pubblico.

## Titoli: prima → dopo (italiano; en/de/es/zh allineati)

| Dove | Prima | Dopo |
|---|---|---|
| Home · perché Tecnolambro | Chi fa il pezzo risponde al telefono. | Un solo interlocutore, dal progetto al collaudo. |
| Home · settori | Dove lavorano i nostri pezzi. | Dal radar al banco di misura. |
| Home · chiusura | Avete un pezzo in mente? | Che guida d'onda vi serve? |
| Home · flange | {count} flange, ognuna con il suo 3D | Quale flangia monta il vostro impianto? |
| Prodotti · su misura | Il pezzo che cercate non c'è? | Il pezzo che cercate non è a catalogo? |
| Su misura · elenco | Cosa mandarci | Cosa serve per il preventivo |
| Famiglia prodotto | Dove si usa | Applicazioni |
| Richiesta inviata | Cosa succede adesso | Prossimi passi |

## Immagini cancellate da `public/foto/sfondi` (non usate da nessuna pagina)

bg-officina-notte.webp · bg-rame.webp · bg-segnale.webp · wow-flangia-alluminio-scuro.webp · wow-flex-dorata-scuro.webp · wow-pressa.webp · wow-tunnel-segnale.webp

## Non finito o andato storto

- Obiettivo Performance ≥ 90 telefono / ≥ 98 PC non verificabile nel profilo standard: PC occupato (vedi sopra).
- Render delle flange: fatte 4 su 269 (UBR-100, PBR-100, CBR-100, UER-70); ogni render dura 2,5–3,5 minuti, il resto sono circa 12–15 ore di calcolo. `npm run foto:prodotti` riprende da dove si è fermato. La griglia flange di /prodotti usa ancora le immagini da studio precedenti.
- `npm run test:premium`: tutta la parte 3D passa; 3 controlli falliscono (Surtec sull'ottone, riga della richiesta, clic sulla copertura TCF-100) e falliscono uguali sull'anteprima di partenza: test rimasto indietro rispetto ai dati, non toccato.
- `npm run test:3d` si interrompe anche sulla versione di partenza (test vecchio): la regola «flange in metallo» è verificata a vista nelle schermate.
- A 375 px, nell'esploso, la legenda sfiora la flangia 1.
- Disco C: pieno (0 byte liberi a metà sessione): la build locale si è fermata; ho liberato ~790 MB cancellando due build di prova mie. Ultima build verificata su Vercel.
- Scansione di sicurezza HawkScan non disponibile (manca la chiave).
- Premessa «Blender chiuso» non vera: lo usava un'altra sessione, non l'ho toccato.

## Dubbi sui trattamenti (non inventati, da confermare)

- Nei dati non c'è la «doratura»: non è stata aggiunta.
- L'argentatura è selezionabile sia dentro sia fuori: giusto?
- Corpo verniciato + trattamento interno: le flange sono mostrate con l'aspetto del trattamento interno (ipotesi: il pezzo si tratta prima, la vernice arriva dopo).
- La faccia della flangia ora ha lo stesso metallo della flangia.
- L'unica vernice nei dati è il nero.

## Serve da Riccardo

- Foto vere dei prodotti (una per famiglia, fondo scuro) da mettere in `public/foto-prodotti/<famiglia>/`.
- Risposte ai dubbi sui trattamenti.
- Via libera per i 265 render mancanti (una notte di PC) e spazio libero sul disco C:.
- Cancellare a mano `C:\test-output\foto-prodotti\prova\` (cartella finita fuori posto) e, se vuole, la cartella di lavoro `20_SITO_tecnolambro-site_perf-05-12` (già unita) e `TECNOLAMBRO_2026\.swc`.

## Proposte

- Rimisurare Lighthouse a PC libero e collegato alla corrente (5 minuti).
- Lanciare di notte i render delle flange.
- Aggiornare i 3 controlli vecchi di `test:premium` e `test:3d`.
