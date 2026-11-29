# Come è fatta la scheda tecnica del configuratore APEX

Nota per il team del sito Tecnolambro. Data: 29/11/2026.

## Da dove viene questa analisi

- **Fonte: sito dal vivo**, apex-pes.com, pagina "Waveguide configurator"
  (https://apex-pes.com/passive-components/waveguide-configurator/), visitata il 29/11/2026 con un browser automatico.
- Il sito non ha chiesto login, non ha mostrato banner cookie e non ha bloccato l'accesso.
- Configurazione di prova: **guida d'onda rigida, tratto dritto, WR90, flangia 1 UBR 100, flangia 2 PDR 100, lunghezza 300 mm**, materiali lasciati come proposti dal sito.
- Ci siamo fermati al passo 5 di 7. I passi 6 ("destinazione e uso") e 7 ("i tuoi dati") non li abbiamo toccati: nessun modulo inviato, nessun dato personale inserito.
- Screenshot e PDF sono in `docs/apex/`:
  - `live-00-home.png`: home page
  - `live-01-configurator.png`: configuratore vuoto
  - `live-02-step1-tipo.png` … `live-06-step5-materiali.png`: i passi del configuratore
  - `live-07-pagina-intera.png`: pagina completa con la configurazione fatta
  - **`live-08-datasheet-web.png`: la scheda tecnica, pulita (è l'immagine di riferimento)**
  - `live-09-anteprima-stampa.png`: anteprima di stampa
  - `apex-datasheet-stampa.pdf`: PDF A4 ottenuto simulando il loro pulsante "Download datasheet (PDF)"
- Nota sul PDF: il loro pulsante non scarica un file, apre la stampa del browser. Abbiamo ricreato la stampa da script, quindi il PDF è molto vicino al loro, ma non identico al 100%. In stampa escono **3 pagine A4**: prima i disegni grandi delle due flange, poi la scheda. A video la scheda dice "Page 1 of 1".

## Come funziona il configuratore (in breve)

7 passi: 1 Tipo, 2 Misura, 3 Flange, 4 Dimensioni, 5 Materiali e opzioni, 6 Destinazione e uso, 7 I tuoi dati.
A destra c'è un modello 3D che gira e cambia mentre scegli. Sotto c'è un riquadro "La tua configurazione" con il riepilogo e un **codice di configurazione**.
In fondo alla pagina c'è la **scheda tecnica**, che si riscrive da sola a ogni scelta. Il sito dice chiaramente che non mostra prezzi.

Scelte possibili al passo 5: materiale del corpo, finitura del corpo, materiale e finitura delle flange, verniciatura del bordo flange, verniciatura esterna, kit di fissaggio sì/no, pressurizzazione sì/no, ambiente (interno, esterno, navale, mezzi mobili, non so), frequenza minima e massima (facoltative), potenza (facoltativa), quantità, note.

## La scheda tecnica, sezione per sezione

### 1. Testata
- Fascia scura in alto per tutta la larghezza.
- A sinistra il logo.
- A destra: famiglia di prodotto in piccolo ("Waveguides"), nome del prodotto in grande, e sotto il codice ("P/N: …").
- Subito sotto, a destra, la parola "DATASHEET" in grande.

### 2. Immagine del prodotto
- Un'immagine 3D del pezzo configurato (corpo grigio chiaro, flange color ottone), presa dal modello 3D della pagina.
- Sotto, una linea con freccia che indica la lunghezza, con la scritta "Length" (senza il numero).
- Ai due estremi le scritte "Flange 1" e "Flange 2".

### 3. Disegni delle flange
- Per ogni flangia: una vista frontale (la faccia con i fori) con le quote principali, più una vista di fianco stretta con lo spessore.
- Sopra ogni disegno il nome della flangia (es. "Flange 1: UBR 100").
- I disegni sono schematici, in linea sottile.

### 4. Codice
- Riga "Part Number:" con il codice in grassetto, es. `APEX-WG-RS-WR90-UBR100-PDR100-0300-AS-BN-N-H`.
- Il codice è costruito a blocchi: marchio, famiglia (WG), forma (RS = rigido dritto), misura (WR90), flangia 1, flangia 2, lunghezza in mm a 4 cifre, corpo (AS = alluminio argentato), flange (BN = ottone nichelato), verniciatura (N = no), kit (H = con kit).
- Il sito precisa che è un codice di configurazione, non un codice di magazzino: il codice vero lo danno con l'offerta.

### 5. Tabella dei dati
Tabella a due colonne ("Parameter" / "Specification"), intestazione scura, con quattro gruppi separati da una fascia azzurra.

**Descrizione**
- Tipo di prodotto
- Misura della guida (con i tre nomi: americano / europeo / inglese)
- Flangia 1 (con la norma di riferimento)
- Flangia 2 (con la norma di riferimento)
- Lunghezza (in mm e in pollici)
- Materiale / finitura delle flange
- Kit di fissaggio
- Materiale delle guarnizioni

**Costruzione**
- Materiale / finitura del corpo
- Verniciatura esterna
- Pressurizzazione
- Pressione massima consigliata → *"da confermare in offerta"*
- Dimensioni interne (es. 22,86 x 10,16 mm)

**Dati elettrici**
- Banda di frequenza (es. 8,2 – 12,4 GHz)
- Perdita di inserzione → *"da confermare in offerta"*
- Perdita di ritorno → *"da confermare in offerta"*
- Potenza di picco → *"da confermare in offerta"*
- Potenza media → *"da confermare in offerta"*
- Frequenza di taglio (calcolata)

**Ambiente**
- Ambiente d'uso (es. interno)
- Temperatura, UV, ozono, grado IP, nebbia salina → *"da confermare in offerta"*

Totale: 21 righe, di cui **7 senza un valore vero** ("da confermare in offerta").
Prima di completare la configurazione, la scheda mostra anche "Non selezionato" e "Da impostare".

### 6. Note in piccolo
Un paragrafo in corpo piccolo, sotto la tabella, che dice in sostanza:
- le voci "da confermare" dipendono dal progetto finale;
- la scheda è generata dal configuratore in quella data e non è un'offerta né un disegno di produzione;
- i disegni delle flange sono schematici, le misure sono valori nominali presi dalle norme;
- avviso sui controlli all'esportazione.

### 7. Piè di pagina
- Titolo "Contact Information" con linea azzurra.
- Due colonne: a sinistra nome azienda e indirizzo, a destra telefono, email, sito.
- Riga finale piccola: copyright e codice ripetuto a sinistra, "Page 1 of 1" a destra.

## Cosa fanno bene

- **Scheda che si aggiorna mentre scegli**: il cliente vede subito il risultato, senza aspettare.
- **Un solo codice che riassume tutto**, ripetuto in testata, sopra la tabella e nel piè di pagina.
- **Immagine 3D del pezzo vero** configurato, non una foto generica.
- **Le due flange sono disegnate una accanto all'altra**: si capisce subito che sono diverse.
- **Tabella ordinata in 4 gruppi** con titoli chiari: si legge in pochi secondi.
- **Valori in due unità** (mm e pollici) e misure con i nomi delle tre norme.
- **Testata e piè di pagina sobri**, colori coerenti col marchio.
- Pulsanti utili vicino alla scheda: scarica PDF, copia specifica, copia link alla configurazione.

## Cosa non va (e che noi eviteremo)

- **Troppe righe vuote**: 7 righe su 21 dicono solo "da confermare in offerta". Fanno sembrare la scheda incompleta.
- **Immagine piccola** e poco definita; la freccia della lunghezza non riporta il valore.
- **Disegni delle flange piccoli e un po' affollati** (vista frontale + vista di fianco per ognuna).
- **Note legali lunghe** in corpo piccolo, più di un paragrafo.
- **Il PDF non è un vero file**: passa dalla stampa del browser e in stampa diventa di 3 pagine.

## Cosa faremo meglio per Tecnolambro

1. **Una sola pagina A4**, sempre. Il PDF è un file vero, generato dal sito, uguale per tutti.
2. **Render 3D grande e ad alta risoluzione** come elemento principale della pagina, con due richiami chiari: **"Flangia 1"** e **"Flangia 2"**, con il nome della flangia accanto. Lunghezza indicata con il valore.
3. **Niente vista in sezione** e niente disegni tecnici affollati: il render basta per capire il pezzo.
4. **Solo righe con un valore vero.** Se un dato non c'è, la riga non compare. **Mai "da definire", "su richiesta", "TBD"** o simili.
5. **Codice di configurazione** ben visibile in alto, costruito a blocchi leggibili (tipo, misura, flange, lunghezza, materiali), con le regole nostre.
6. **Tabella divisa in pochi gruppi** con titoli brevi in italiano (e in inglese per la versione EN).
7. **Una sola frase fissa in piccolo** in fondo (es. che la scheda è indicativa e i dati finali sono confermati in offerta). Niente paragrafi legali.
8. **Piè di pagina aziendale Tecnolambro**: ragione sociale, indirizzo, telefono, email, sito, P. IVA.
9. Grafica, colori e testi **nostri**: da APEX prendiamo solo l'ordine delle sezioni, non le parole né la grafica.

### Struttura proposta della nostra pagina (dall'alto in basso)
1. Testata: logo Tecnolambro, nome prodotto, codice di configurazione, data.
2. Render 3D grande con richiami Flangia 1 / Flangia 2 e lunghezza.
3. Tabella dati (solo righe con valore).
4. Una frase fissa in piccolo.
5. Piè di pagina aziendale.
