# Correzioni sito Tecnolambro – visita in ditta del 7/12 (decise col titolare)

Applica tutto, poi build e verifica che il sito resti veloce e che configuratore, schede prodotto e datasheet siano coerenti tra loro.

## 1. NUOVO STEP "MATERIALE" NEL CONFIGURATORE (e campo Materiale in tutte le schede prodotto e nel datasheet)
- Si sceglie prima il materiale, poi i trattamenti. Le opzioni dei trattamenti dipendono dal materiale.
- Materiali: "Copper Alloy" (scritto così) e "Alluminio".
- Con Alluminio NON c'è la brillantatura.
- I trattamenti esistenti restano come sono, cambia solo quello che dice qui.
- Flessibili seamless e twistabili: materiale fisso Copper Alloy (step saltato o bloccato).

## 2. VERNICIATURA
- Togli "standard nero opaco / a richiesta altro": l'opzione si chiama solo "Verniciatura", con nota "colore su richiesta".
- Anche le flange si verniciano esternamente: tutto il contorno verniciato, tranne la faccia frontale di accoppiamento che resta non verniciata (anche nel 3D).

## 3. TRANSIZIONI DI GUIDA
- Misure: WR137→WR112, WR112→WR90, WR90→WR75, WR75→WR62, WR62→WR51, WR51→WR42, WR42→WR28.
- Materiali: Copper Alloy, Alluminio.

## 4. TRATTO DRITTO
- Materiali: Copper Alloy, Alluminio. Trattamento interno invariato, esterno = Verniciatura (punto 2).

## 5. CURVA PIANO H
- Nell'elenco prodotti del configuratore c'è un "disassato" al posto della curva in piano H: correggi e metti la curva in piano H (nome, 3D e immagine).
- Aggiungi la nota: "A richiesta anche il disassato può essere realizzato in piano H".

## 6. FLESSIBILI
- Flessibile seamless: solo Copper Alloy.
- Flessibile twistabile: solo Copper Alloy, trattamento solo argentatura. Togli "ottone argentato" e ogni riferimento al berillio.

## 7. TESTI SEDE / ORARI
- Togli "Sede di Miradolo Terme" → scrivi "Sede operativa".
- "Officina aperta dalle 8" → "Reparto produttivo aperto dalle 8".

## Consegna
- Scrivi in REPORT-07-12.md l'elenco delle modifiche fatte e il link di anteprima.
- Puoi fare un deploy di ANTEPRIMA su Vercel (mai --prod, non pubblicare sul dominio).
