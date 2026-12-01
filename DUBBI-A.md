# DUBBI – Parte A (dati e configuratore) · 02/12/2026

Branch `tecno-A-dati-configuratore`. Per ogni dubbio ho scelto l'opzione più prudente: nessuna misura inventata, i valori non verificabili sono marcati `daVerificare` nei file dati.

## Dati da verificare (marcati `daVerificare`)

1. **Spessore di parete delle guide**: Apex non lo pubblica. In `src/data/wr.ts` `parete` è `null` per tutte le 25 misure. Serve il valore da Tecnolambro (o dalla norma) per ogni WR.
2. **Numero dei fori delle flange**: Apex dà le quote dei fori (semi-interassi E, F, G, H) ma non sempre il numero. L'ho ricavato dallo schema delle vecchie flange del sito e marcato `daVerificare`. L'interasse è calcolato come 2 × E.
3. **Spessore delle flange CPR**: preso dal vecchio `flanges.ts` del sito, non da Apex. Le flange senza spessore noto (spessore 0) sono **escluse** dal configuratore e da /flange (`flangiaUsabile`).
4. **Banda di WR-42**: le tabelle Apex non coincidono tra loro. Ho usato quella della tabella guide. **WR-90** ora è 8,2–12,4 GHz (prima il sito diceva 12,5).

## Scelte di catalogo da confermare

5. **Misure**: Apex arriva fino a **WR-2300**, quindi dritto, curve e twist hanno 25 misure (da WR-22 a WR-2300). Va confermato che Tecnolambro le produce tutte.
6. **Flessibile seamless**: ora ha 7 misure (quelle di Apex); il vecchio sito ne mostrava 12.
7. **Trattamenti interno ed esterno separati**: il brief li chiede separati, Apex non li distingue. Le opzioni sono le stesse per i due lati (argentatura, nichelatura, stagnatura, SurTec 650, nessuno).
8. **Verniciatura**: messo solo **nero**, l'unico colore indicato da Apex. Grigio RAL 7035 e bianco del vecchio configuratore sono tolti. Non c'è sul flessibile twistabile.
9. **Rivestimento in silicone**: solo per i flessibili. Il materiale (alluminio/ottone) non è uno step.
10. **Disassati, transizioni, terminazioni, pressurizzatori e spessori**: Apex non li ha, oppure li ha con codici suoi. Sono presi dal catalogo Tecnolambro e i limiti dei parametri dal vecchio configuratore. I valori di default (es. lunghezza 300 mm) sono scelte del sito, **non** misure di prodotto.
11. **Prodotti solo Apex non inseriti**: combinatore COMBX-0910, magic tee, arc detector. Hanno codici Apex e non sono nel catalogo Tecnolambro.
12. **Nome del verso dei twist**: Apex non lo nomina. Uso DESTRORSO/SINISTRORSO (RH/LH nel codice). Gli URL vecchi con `antiorario` sono ancora accettati e convertiti.

## Cose per la parte B (non toccate da me)

13. `src/lib/datasheet-fields.ts:108` dice ancora "antiorario / CCW" e "orario / CW" (generazione PDF). Va rinominato in destrorso/sinistrorso (RH/LH). Anche un commento in `src/lib/drawing.ts:21`.
14. **Download /flange**: i link sono `/download/disegno/flange.pdf` e `/download/scheda/flange.pdf` (id `flange`). La parte B deve generare anche questo id, oppure dirmi quale usare.
15. **Codice pezzo**: formato `TL-<sigla>-WR<n>[-WR<n2>]-<flangiaA>[-<flangiaB>]-<parametri>[-RH|LH]-I<x>E<y>[K][S|R]`, es. `TL-TW-WR90-UBR100-UBR100-A90-L100-RH-ISES`. Se la parte B stampa il codice sui PDF, usi `codicePezzo()` da `src/lib/configurazione.ts`.
16. Il testo del placeholder `Viewer3D` è "Anteprima 3D" in italiano in tutte le lingue, come da contratto. Viene sostituito dal viewer vero della parte B.

## Altro

17. La pagina elenco **/prodotti** mostra ancora 13 immagini (foto studio e generate) nella griglia famiglie. Il brief parlava di schede prodotto e /flange, quindi l'elenco non l'ho toccato. Se vanno tolte anche lì basta `images={false}` su `ProductGrid`.
18. Il vecchio `PremiumConfigurator` non è più usato in /configuratore ma il file c'è ancora (non cancellato per prudenza).
19. `docs/fonti-apex/apex-data.json` contiene i dati grezzi con la fonte di ogni valore ed è nel repo, così `scripts/dati-apex.mjs` può rigenerare `wr.ts` e `flange.ts`. Contiene solo numeri e URL, nessun testo o immagine copiati.
