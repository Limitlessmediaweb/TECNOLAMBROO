# DUBBI-B – parte B (3D, quote, PDF, velocità) – notte 01→02/12/2026

Branch `tecno-B-3d`, worktree `20_SITO_tecnolambro-site_B-3d`. Niente domande di notte: qui ci sono le
scelte fatte e i punti da confermare. Le righe con **DECIDERE** aspettano Riccardo o l'ufficio tecnico.

## Passaggio ai dati veri (domani, unione con `tecno-A-dati-configuratore`)

1. **Un solo file da toccare**: `src/3d/dati.ts`, i quattro `import` in cima. Da
   `./__fixtures__/prodotti|flange|finiture|wr` a `@/data/prodotti|flange|finiture|wr`. I nomi esportati
   sono già gli stessi (`PRODOTTI`, `FLANGE`, `FINITURE`, `WR`). Nient'altro in `src/3d/`.
2. **Già provato stanotte** con i dati veri letti dal worktree della parte A (commit `13d28c0`), senza
   copiarli nel mio branch: 274 voci (13 prodotti, 261 flange) costruite, 548 PDF generati, 0 errori
   (`test-output/b3d/prova-dati-veri.mjs`). Tempo dei PDF: circa 95 s sul PC (va in `prebuild`).
3. `src/data/types.ts` è **identico byte per byte** a quello della parte A (copiato dal suo branch): nessun conflitto.
4. `src/3d/Viewer3D.tsx`: nell'unione vince il mio (il loro è il segnaposto). Stesse props del contratto.
5. Possibili conflitti banali: `package.json` (ho aggiunto `prebuild`, `genera:pdf`, `genera:miniature`,
   `test:3d`), `.gitignore`, `src/app/robots.ts`, `src/app/sitemap.ts` (una riga di commento).
6. Dopo l'unione: rilanciare `npm run genera:miniature` (le miniature dipendono dai dati: oggi sono quelle
   dei dati di prova, 26 file; con i dati veri diventano 274, circa 4–5 MB) e fare commit.
7. **Codice pezzo sui PDF** (DUBBI-A punto 15): è già previsto. In `scripts/3d/pdf-entry.ts`, funzione `dati`,
   aggiungere `codice: codicePezzo` importato da `@/lib/configurazione`. Oggi il cartiglio stampa «id · misura».
8. **`/download/disegno/flange.pdf` e `/download/scheda/flange.pdf`** (DUBBI-A punto 14): generati. Sono i due
   PDF d'insieme di tutte le flange (viste frontali in griglia, 12 per pagina; tabella delle misure).
   L'id `flange` è riservato a questo.

## Come il 3D legge i dati (cose che il contratto non diceva)

9. **Flangia rettangolare**: il tipo `Flangia` ha un solo `lato` e un solo `interasse` per gruppo di fori, non
   bastano. Con i dati della parte A uso i suoi campi in più (`forma`, `latoB`, semi-interassi `quote` E/F/G/H):
   `lato` = lato corto, `latoB` = lato lungo, fori a (±H, ±F) e (±G, ±E), più (0, ±E) se i fori sono 10.
   Senza quei campi (dati di prova) ricavo: lato lungo = lato + (a − b), fori intermedi equidistanti.
   Ogni quota ricavata finisce negli «avvisi» del modello e nella riga «Da verificare» dei PDF.
10. **Flange senza fori nei dati** (nei dati veri: tonde UFC/UGC/PCR e alcune rettangolari; 27 flange su 261 hanno almeno un avviso): le disegno
    senza fori e lo scrivo negli avvisi. Appena la parte A mette `fori`, compaiono da sole.
11. **8 flange senza spessore** (CPR-650/510/430/340, F e G): non si possono disegnare, restano senza PDF e
    senza miniatura. Sono elencate in `public/download/indice.json` → `flangeSenzaPdf`. **DECIDERE**: servono gli spessori.
12. **Tonde con piatti** (PCR): nei dati manca la misura sui piatti (`latoB` nullo) → disegnate tonde, con avviso.
13. **Spessore di parete**: nei dati veri è `null` per tutte le misure (Apex non lo pubblica). Uso il valore
    nominale EIA / MIL-DTL-85 (1,02 mm fino a WR-62 · 1,27 mm WR-75/90 · 1,63 mm fino a WR-229 · 2,03 mm fino a
    WR-430 · 3,18 mm oltre) e lo segnalo negli avvisi. **DECIDERE**: l'ufficio tecnico conferma o dà i suoi.
14. **Raggio delle curve**: nei dati veri manca → 2 × lato interno nel piano della curva (come il vecchio
    configuratore), con avviso. Stessa cosa per **passo e altezza dell'ondulazione** delle flessibili
    (ricavati dalla sezione) e per la **lunghezza delle terminazioni** (nei dati c'è solo `bocche: 1`).
15. **Nomi dei parametri**: accetto sia i miei sia quelli della parte A (`gamba1/gamba2`, `spostamento`, twist con
    `angolo`, `verso` anche dentro `parametri`, `bocche: 1` = una sola flangia). Elenco in `src/3d/parametri.ts`.
16. **Famiglie**: riconosciute dal testo di `Prodotto.famiglia`, in italiano o in inglese (`straight`, `bends`,
    `twists`, `offsets`, `twistable`, `seamless`, `transitions`, `terminations`, `pressurizers`, `spacers`).
    Il piano delle curve viene dall'id (`curva-e`, `curva-h`) o dal parametro `piano`.
17. **Flangia da sola nel visore**: `prodottoId: "flangia:<id>"` (es. `flangia:UBR-100`). Serve alla pagina /flange
    se vuole il 3D di una flangia.

## Scelte sull'aspetto

18. **Faccia frontale della flangia sempre metallo lavorato** (contratto). Vale anche con un trattamento
    galvanico esterno: con «argentatura» fuori, la faccia resta color ottone. Nella realtà il bagno copre anche
    la faccia. **DECIDERE** se per i soli trattamenti (non la vernice) la faccia deve prendere il colore del trattamento.
19. **Fori delle viti**: li tratto come la faccia (metallo lavorato, mai vernice). **DECIDERE** se invece vanno verniciati.
20. **Verniciatura chiesta all'interno**: ignorata, con avviso («la verniciatura non va mai all'interno»). Idem un
    rivestimento all'interno. Le voci «Nessun trattamento / Nessuna verniciatura / Nessun rivestimento» non cambiano nulla.
21. **Trattamenti senza colore nei dati** (argentatura, nichelatura, stagnatura, SURTEC): uso un colore mio per
    ciascuno (`src/3d/materiali.ts`). **DECIDERE** se i colori vanno bene.
22. **Metallo di base** quando il prodotto non lo dice: ottone. I dati veri non hanno il parametro `materiale`.
23. **Seamless e twistabile**: la seamless ha l'ondulazione ad anelli, la twistabile a elica (è l'unica differenza
    visibile). Con il rivestimento in gomma l'esterno diventa liscio e nero.
24. **Gole e choke delle flange** (PBR, PDR, CPR-G, CBR): non sono nel modello, il tipo `Flangia` non ha le quote.
    Una CPR-F e una CPR-G oggi si vedono uguali. **DECIDERE** se servono.
25. **Verso del twist**: destrorso = guardando la flangia A, la sezione ruota in senso orario allontanandosi
    (vite destra). **DECIDERE** se è la convenzione Tecnolambro.
26. **Scala dei disegni**: scelta tra le scale ISO (5:1 … 1:50) perché le tre viste stiano nelle loro caselle;
    l'isometrica non è in scala (è scritto). Le quote nascoste dietro altre vengono spostate accanto.
27. **Linee nascoste**: non disegnate (né tratteggiate). Disegno al tratto ricavato dallo stesso modello del 3D.

## Velocità

28. **Causa dei blocchi (misurata con il profilo CPU di Chrome)**: three.js aspettava a pagina ferma che il driver
    video compilasse gli shader ogni volta che partiva una scena 3D (`WebGLProgram.onFirstUse` e generazione della
    luce PMREM). Home da computer: 1258 + 1008 ms subito dopo l'intro; home da telefono: 1650 ms scorrendo fino al
    pezzo che ruotava; pagina misura: 1691 ms; configuratore: fino a 1722 ms. Capita "a volte" perche` il driver tiene
    in cache gli shader gia` compilati. Correzione: compilazione in parallelo (`compileAsync`) prima del primo
    fotogramma, in `src/lib/journey/scene.ts`, `src/lib/part3d.ts`, `src/3d/motore.ts` (aiuto comune `src/3d/ambiente.ts`).
    Dopo: 146 ms, 82 ms, 539 ms (qui resta il caricamento del codice di three). Script: `scripts/profilo-blocchi.mjs`.
29. **Home: il pezzo che ruotava nella sezione configuratore ora e` un'immagine** (`src/components/home/HomePart3D.tsx`).
    Era il secondo renderer WebGL della pagina. **DECIDERE** se va bene; per tornare indietro e` un file solo.
30. **Percorso in home a scroll fermo**: dopo 2 s scende da 60 a circa 20 fotogrammi al secondo, dopo 30 s si ferma
    sull'ultimo fotogramma, riparte appena si scorre. **DECIDERE** se il battito fermo dopo 30 s va bene.
31. **Obiettivo LCP < 2,5 s NON raggiunto** sulla home (3,66 s simulato da Lighthouse, era 3,74 s). L'immagine LCP
    arriva subito; il valore simulato dipende dai byte scaricati prima (font 113 KiB, JS 294 KiB, 2 CSS bloccanti).
    Prossimo passo proposto: CSS in linea e font del titolo piu` leggero. TBT e CLS raggiunti.
32. Il vecchio configuratore ricrea i programmi shader a ogni cambio di opzione e disegna sempre (rotazione automatica):
    non toccato, la parte A lo sostituisce.

## Fuori dal mio perimetro (non toccato)

33. Configuratore, pagine prodotto e traduzioni: della parte A. Il visore nuovo ha i suoi sette testi (viste,
    quote, zoom…) in cinque lingue dentro `src/3d/Viewer3D.tsx`, non in `messages/`.
34. `src/lib/datasheet-fields.ts:108` e `src/lib/drawing.ts:21` dicono ancora «orario / antiorario» (DUBBI-A punto 13).
    Sono i PDF del vecchio configuratore: li lascio alla scelta di domani (il vecchio configuratore non è più usato in /configuratore).
