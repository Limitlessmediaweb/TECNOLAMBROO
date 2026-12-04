# Report 04/12/2026 – sito Tecnolambro

Ramo `tecno-sessione-04-12` (cartella `20_SITO_tecnolambro-site`). Anteprima locale: http://localhost:3140
(si avvia con `npm.cmd run dev -- -p 3140`). Commit: Fase 2 `2f269a4`, Fase 3 `ccd583e`.

## Fatto
1. **Inventario** in `INVENTARIO-04-12.md` (prodotti e flange rispetto ad Apex, testi sbagliati).
2. **Dati azienda** in un solo file (`src/data/site.ts`):
   - ragione sociale TECNOLAMBRO S.A.S. DI MARCO PASQUINI & C., PEC tecnolambro.snc@pec.it, REA MI-1239800;
   - 3 telefoni cliccabili nell'ordine richiesto; ufficio dalle 9 e officina dalle 8.
   - Contatti, mappa e spedizioni: solo Miradolo. La sede legale compare solo nel footer e nelle pagine legali.
   - Footer completo; link a privacy, cookie e informativa trattamento dati (`/privacy#sezione-2`).
3. **Home**: intro con «Salta intro» → «Guidiamo le microonde» → percorso «Segui il segnale». Su telefono resta statica, senza video.
4. **Configuratore** (uno solo, con il 3D):
   - trattamento INTERNO ed ESTERNO separati: brillantatura, argentatura, verniciatura, stagnatura, Surtec 650 (alluminio), grezzo, altro;
   - verniciatura interna bloccata con spiegazione; con verniciatura esterna compare la regola della flangia (mai dentro né sulla faccia frontale);
   - Avanti/Indietro sempre visibili;
   - finale «Continua: i tuoi dati e invio», che porta a quantità, note, allegati, dati di contatto e privacy.
5. **Catalogo**:
   - tutte le famiglie e tutte le misure visibili, nessun badge «da confermare»;
   - twist «destrorso/sinistrorso»;
   - nota «Misure standard che possono variare leggermente a discrezione di Tecnolambro» sotto lunghezze e tabelle dei flessibili;
   - disegno PDF senza vista in sezione;
   - tolti «dati indicativi» e «arrivano col preventivo».
6. **Test**:
   - 12 configurazioni end-to-end su tutte le 11 famiglie, con flange 1 e 2 diverse e trattamenti diversi: tutte aggiunte alla richiesta con codice e dettaglio corretti; «Continua» porta a `/shop/richiesta`;
   - tsc pulito, lint 0 errori, i18n completo in 5 lingue.

## Catalogo finale (righe visibili nel configuratore)
| Famiglia | Misure | Flange (sigle) |
|---|---|---|
| Flessibile twistabile | 14 (WR-22…WR-284) | UG, UBR, PBR, CBR, UDR, PDR, CPR, UAR, PAR, CAR + altra |
| Flessibile seamless | 12 | stesse sigle |
| Curva piano E | 14 | stesse sigle |
| Curva piano H | 14 | stesse sigle |
| Twist (destrorso/sinistrorso) | 14 | stesse sigle |
| Disassato | 14 | stesse sigle |
| Tratto rigido | 14 | stesse sigle |
| Transizione | 13 coppie | UDR, PDR, CPR, UBR, PBR, CBR, UG |
| Terminazione (1 flangia) | 14 | stesse sigle |
| Pressurizzatore | 14 | stesse sigle |
| Spessore | 4 | stesse sigle |

## Modelli 3D da rifare
- **Flange con dubbi aperti** (oggi niente 3D/PDF, si vede «Richiedi il disegno»):
  - UDR 100, PDR 100, UDR 84, PDR 84, UDR 70, PDR 70;
  - CPR 112 F/G, CPR 137 F/G;
  - UG-40B (M3922-59-006), UG-52B (M3922-59-007);
  - PAR 70, CAR 70, CAR 48, CPR 187 G, CPR 284 G.
  - Dettaglio in `DUBBI-3D.md`, punti 1–18.
- **232 flange** delle altre misure: hanno ancora le quote prese da apex-pes.com. Elenco in `INVENTARIO-DISEGNI.md`: 91 hanno un file candidato, 143 hanno solo la norma.
- **Prodotti** (curve, twist, disassati, flessibili, transizioni, terminazioni, pressurizzatori): il 3D è uno schema semplificato generato dalle misure WR, non dai disegni. Le quote vere sono nei DATASHEET, molti in .cdr (`DA-ESPORTARE.md`).
- Choke: va modellato il codolo posteriore (punto 13 di `DUBBI-3D.md`).

## Immagini provvisorie
La cartella `00_MATERIALE\FOTO-NUOVE` **non esiste**: non ho sostituito nulla. Restano provvisorie:
- `public/foto/studio/prod-twistabile.webp`
- `public/foto/studio/prod-twist.webp`
- `public/foto/officina/sede-provvisoria.webp`

Basta mettere le foto vere (vedi `PROVVISORIE.md`) e il sito le usa senza toccare codice.
Transizione, terminazione e pressurizzatore non hanno ancora una foto propria.

## Dubbi / decisioni prese da me
- Ho mostrato anche le misure che nel catalogo ufficiale erano «da confermare» (altrimenti i disassati sparivano). La fattibilità si valuta nel preventivo.
- Il trattamento «Surtec 650» porta il corpo in alluminio. «Altro» chiede di scrivere il trattamento nelle note.
- Scorrimento da tastiera: è quello nativo del browser, già fluido su Chrome/Edge/Firefox, e nessun codice blocca frecce/spazio/PagGiù. Nel browser integrato di prova il tasto non arriva alla pagina, quindi va riprovato a mano.
- Lo spessore (spacer) ha 4 misure, come nel file ufficiale.
