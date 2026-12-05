# Piano premium – 05/12/2026

Ramo `tecno-premium-05-12` (da `tecno-sessione-04-12`). Obiettivo: sito da multinazionale RF/aerospace, scuro, veloce, che porta al preventivo.

## Direzione visiva

1. **Tema.** Scuro di base al primo accesso, sempre (non segue il sistema). Il tasto chiaro/scuro resta e ricorda la scelta. Il chiaro è curato ma secondario: l'hero resta scura in entrambi.
2. **Palette.** Blu notte/grafite `#060b11` → `#0b131c` → `#111c28` (tre piani, niente nero puro). Testo `#eaf0f5`, secondario `#93a4b5` (7,6:1). **Rame** `#f0a368` per materia ed energia (numeri, linee, impulso nella guida). **Azzurro tecnico** `#4cc2ff` per le azioni (pulsanti, link, focus): testo scuro sopra, 9:1. Il blu del logo `#0070bd` resta nel logo e nel tema chiaro. Tutto AA.
3. **Tipografia.** Due famiglie: **Archivo** (titoli larghi e pesanti, e ora anche il testo) e **IBM Plex Mono** (numeri, sigle WR, etichette). Tolto IBM Plex Sans: una famiglia in meno da scaricare. Titoli fino a 5,5rem, interlinea 0,96; etichette mono maiuscole spaziate.
4. **Ritmo.** Hero → blocco numeri → prodotti → configuratore → su misura → settori → perché noi → preventivo. Piani scuri alternati, separati da linee sottili e da una riga rame, mai da salti chiaro/scuro. Ogni sezione chiude con un'azione verso preventivo o configuratore.
5. **Dettagli tecnici.** Griglia da disegno appena visibile, tacche agli angoli dei riquadri, coordinate e sigle in mono, linee da 1 px. Angoli quasi vivi (2–6 px); solo i pulsanti sono a pillola.
6. **Animazioni.** Solo `transform` e `opacity`, tutte brevi (0,25–0,7 s, uscita decelerata). Comparse con IntersectionObserver, niente pin, scrub o parallax. Con «riduci movimento» tutto fermo. Il 3D parte dopo il caricamento, solo con scheda video vera.

## Due concept di hero

**A – «Percorso del segnale» (scelto).** A sinistra titolo che entra parola per parola e i due pulsanti; a destra la curva in rame in 3D. Un impulso luminoso percorre l'interno da flangia a flangia, in loop; a ogni uscita parte un anello dietro il pezzo. All'arrivo del 3D le flange fanno uno scatto di serraggio (1,2 s), poi il pezzo segue mouse o inclinazione. «Collaudate una per una» si riempie con una passata di scansione. Prima del 3D c'è il poster nella stessa posa, con lo stesso impulso in CSS: nessun salto.

**B – «Dal disegno al metallo».** Tavola tecnica a tutto schermo che scorrendo diventa il pezzo vero, con sezione fissata. Scartato: richiede pin e scrub (vietati su telefono dalla nostra checklist, causa dei salti del 28/11), LCP più lento e il pulsante del preventivo scende sotto la piega.

Perché A: il primo fotogramma è già completo (poster = LCP), il wow è il metallo che «si accende», il messaggio si legge in un secondo e i due pulsanti stanno sopra la piega anche a 375 px.

## Correzioni previste

Scorrimento (hero che trema), configuratore (scroll a ogni passo, riepilogo), logo vero su targhetta bianca, sede legale separata, cartella `public/foto-nuove/`, banner cookie compatto, blocco numeri con contatori, SEO (Product, Open Graph nuova).

## Com'è andata (05/12/2026, fine giornata)

**Fatto e verificato**

- Tema scuro di base, hero «Percorso del segnale» con poster = primo fotogramma, blocco numeri, pulsanti verso preventivo/configuratore in ogni sezione.
- Logo vero (`public/brand/logo.png`) su targhetta bianca; banner cookie compatto in basso (stesse scelte, stessa logica).
- Sede legale separata dalla sede operativa (pagina Azienda `#sedi`, footer, sezione preventivo).
- Cartella `public/foto-nuove/`: le foto messe lì compaiono da sole in Azienda.
- Configuratore: ogni Continua/Indietro porta all'inizio del passo (provato a 375/768/1440, anche dopo una delle ultime flange).
- Scorrimento iPhone (WebKit): 0 salti su home, configuratore, azienda, contatti, /en. Testi a 360/390/430: niente che sfora.
- Modulo preventivo fino alla pagina di conferma (invio intercettato) a 375/768/1440; 0 errori in console.

**Prestazioni**

- JS iniziale della home: da 184 a 166 KB gzip (obiettivo < 170).
- Font: Archivo variabile da 72 a 50 KB; tolto il ripiego «Arial corretto» che pesava quasi metà del primo layout.
- PC: Performance 100, LCP 0,7 s, CLS 0 (misure del mattino, PC a piena velocità).
- Telefono (Lighthouse simulato, 4G lento, CPU 4×): Performance 86–89, LCP ≈ 3,5–3,9 s. **L'obiettivo LCP < 2,0 s non è raggiunto.**
  Motivo: il simulatore conta come bloccanti tutti gli script che partono prima del primo fotogramma
  (su localhost arrivano in pochi millisecondi) e moltiplica per 4 il primo layout. Con Next.js il solo
  framework pesa 118 KB gzip. Le strade rimaste: ridurre il primo layout (meno elementi sopra la piega al primo
  disegno) e misurare sull'anteprima Vercel (HTTP/2 e brotli, più vicina al vero).
- Le misure del pomeriggio non valgono come standard: PC a batteria e Blender in rendering (indice PC ~850 invece di ~2500).
  Confronto prima/dopo a condizioni uguali in `lighthouse/premium-confronto.json` (`scripts/lighthouse-confronto.mjs`).
