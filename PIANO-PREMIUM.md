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
