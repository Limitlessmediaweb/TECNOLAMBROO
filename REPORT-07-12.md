# Report correzioni del 07/12 (visita in ditta)

Ramo: `tecno-correzioni-07-12` (remote `nuovo`), commit `e887cff`.
`main` non è stato toccato e non ho fatto deploy `--prod`.

**Anteprima Vercel (solo anteprima):**
https://tecnolambroooo-git-tecno-correzioni-07-12-limitlessmediaweb.vercel.app/it

> Da qui non ho potuto verificare l'esito della build Vercel, perché il controllo di rete richiedeva un'approvazione. Prima di passare il link, apri l'anteprima e controlla che risponda.

## 1. Materiale
- Nel configuratore c'è un nuovo passo **Materiale**, prima dei trattamenti: *Copper Alloy* oppure *Alluminio*.
- Per le flessibili (seamless e twistabile) il passo viene saltato: il materiale è fisso, Copper Alloy, e il riepilogo lo indica.
- Con **Alluminio** la brillantatura non c'è. Gli altri trattamenti restano come prima; Surtec 650 resta solo sull'alluminio, com'era già.
- Il campo **Materiale** compare anche in:
  - tutte le schede prodotto;
  - il datasheet PDF del configuratore;
  - il cartiglio del disegno tecnico;
  - le schede PDF statiche, tutte e 95 rigenerate.
- Nuovi file: `src/data/materiali.ts` (regole materiale → trattamenti) e `src/data/transizioni.ts`.

## 2. Verniciatura
- C'è una sola voce, **"Verniciatura"**, con la nota "colore su richiesta", in tutte e 5 le lingue.
- Flange: la vernice copre tutto il contorno esterno, tranne la faccia frontale di accoppiamento.
  - Valgono la stessa regola il 3D del configuratore (`src/lib/part3d.ts`, faccia separata dal contorno) e il 3D delle schede (`src/3d/materiali.ts`).
  - Anche i testi della tavola e delle schede flangia sono aggiornati.

## 3. Transizioni
- Restano solo WR137→WR112, WR112→WR90, WR90→WR75, WR75→WR62, WR62→WR51, WR51→WR42, WR42→WR28.
- Materiale: Copper Alloy o Alluminio.
- Ho aggiunto le schede prodotto delle transizioni 75→62, 62→51, 51→42 e 42→28.

## 4. Tratto dritto
- Materiale: Copper Alloy o Alluminio.
- Interno: trattamenti invariati.
- Esterno: solo Verniciatura.

## 5. Curva piano H
- Il disegnino nell'elenco del configuratore era una "S" da disassato. Ora è una curva a 90° sul lato largo.
- Il 3D era già corretto.
- Ho aggiunto la nota "A richiesta anche il disassato può essere realizzato in piano H" nel configuratore e nelle schede della curva H e del disassato.

## 6. Flessibili
- Seamless: solo Copper Alloy.
- Twistabile: solo Copper Alloy e solo argentatura.
  - Tolto "ottone" ovunque, anche "OT 80 UNI 4897" nel campo materiale delle pagine `guida-flessibile`.
  - Non ho trovato nessun riferimento al berillio nel codice né nei PDF.

## 7. Sede e orari
- "La sede di Miradolo Terme" → **"Sede operativa"** (anche nel testo alternativo della foto).
- "Officina aperta dalle 8" → **"Reparto produttivo aperto dalle 8"** (orari e FAQ, tutte le lingue).

## Scelte da confermare
- **Nichelatura tolta dalle schede prodotto**, per allinearle al configuratore, dove non c'era.
- **Verniciatura**: non esisteva una frase "nero opaco / a richiesta altro". C'era "verniciatura nera", che ora è la voce unica "Verniciatura".
- Per la **transizione WR42→WR28** il CSV ufficiale non ha righe. Per ora entra con tutte le flange della misura.
- Il **disassato** mantiene la scelta tra piano E e piano H, con la nota aggiunta.

## Verifiche fatte
- `npx tsc --noEmit`: nessun errore.
- eslint sui file toccati: nessun errore.
- Test logico delle regole materiale, trattamenti e transizioni: tutto OK.
- Schede PDF rigenerate e controllate a campione:
  - twistabile: "in Copper Alloy argentata";
  - WR90: "Materiale Copper Alloy".

## Cosa non è andato
- **`npm run build` in locale non parte.** Il binario nativo di SWC rifiuta la cartella `%LOCALAPPDATA%\swc` per i suoi permessi (ACL). È un problema del PC, non del codice.
  - Come sistemarlo: cancellare la cartella `C:\Users\ricca\AppData\Local\swc`, oppure impostare `SWC_NATIVE_BINDING_CACHE` su un'altra cartella.
  - La build di riferimento è quella di Vercel sull'anteprima.
- La velocità (PageSpeed) sull'anteprima non è ancora misurata. Le modifiche non aggiungono librerie né immagini: solo logica e testi.
