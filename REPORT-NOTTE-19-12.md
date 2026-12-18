# Report notte 18→19/12/2026 · migliorie sito Tecnolambro

**Anteprima del ramo `migliorie-19-12`:** https://tecnolambroooo-git-migliorie-19-12-limitlessmediaweb.vercel.app
(il deploy esatto di stanotte è https://tecnolambroooo-59wg9q3tu-limitlessmediaweb.vercel.app)
**Produzione (tecnolambro.it):** NON toccata. Niente push su main, niente `vercel --prod`, niente variabili, domini o DNS.
Il modulo preventivo non è stato toccato.

Controlli prima del push, tutti passati: `npx tsc --noEmit` ok · `eslint` 0 errori (13 avvisi, tutti in file vecchi
non toccati) · `npm run build` ok · `npm run i18n:check` 0 errori · `check:links` ok su 2009 pagine.

Schermate (in locale, la cartella `screenshots/` non va su git): `screenshots/19-12/`
- `configuratore-twistabile-trattamenti.png`: passo Trattamenti con la guaina fissa
- `configuratore-seamless-trattamenti.png`: passo Trattamenti con la scelta della guaina
- `scheda-twistabile.png` · `azienda.png`

---

## 1. Configuratore e prodotti

### Trattamenti: resta solo il nome
- Configuratore: tolte le spiegazioni sotto ogni trattamento («Bagno d'argento, meno perdite», «Lucidato a specchio»,
  «Strato di stagno protettivo», «Passivazione protettiva», ecc.). Tolte anche quelle sotto i materiali e sotto
  «Trattamento interno/esterno» («dove passa il segnale…»).
- Resta solo la regola sulla verniciatura interna, accorciata in «Non applicabile all'interno.» (5 lingue).
- Riepilogo, richiesta e datasheet PDF avevano già solo i nomi: non c'era altro da togliere.

### Guaina: fissa e inclusa sulla twistabile (TFTG) ✅ certo dai datasheet
- Ho controllato **tutti** i PDF TFTG (cartella DATASHEET FLEX TWIST, ogni misura da R48 a R320, lunghezze 600/900/1200,
  anche le versioni Horrer, RFS e Belco). Tutti riportano «External Jacket: rivestimento in gomma siliconica
  MIL-S-23586». Non c'è nessun TFTG senza guaina.
- La seamless invece esiste anche senza guaina (TGRF-70/84 Entek, TGF-70 verniciata, TLFX nuda): per lei resta la scelta.
- Cosa cambia nel sito:
  - configuratore: per la twistabile niente bottoni con/senza, solo la riga «Guaina in gomma siliconica
    MIL-S-23586: sempre montata, inclusa»;
  - 3D: la guaina è sempre montata;
  - scheda prodotto: «Gomma siliconica nera (MIL-S-23586), sempre montata, inclusa»;
  - datasheet PDF: riga Guaina «Gomma siliconica MIL-S-23586, inclusa» e dati della guaina sempre presenti;
  - codice: la «-G» finale resta solo sulla seamless con guaina;
  - testi in 5 lingue: seamless «guaina a richiesta» (prima diceva «con guaina»).
- La regola è in `src/data/materiali.ts` → `guainaFissa()`.

### Prodotti e dati aggiunti (solo dati veri dai PDF, verificati uno per uno)
| Cosa | Dato | Fonte |
|---|---|---|
| Curve WR-137 piano H | VSWR max 1,09 | esempi gomito R70 (TCH-70/100, /50, /50X100-DE) |
| Curve WR-112 piano E e H | VSWR max 1,09 | esempi gomito R84 (TCE/TCH-84…) |
| Curva WR-187 piano E | VSWR 1,06 | TCE-48/150-DE |
| Curva WR-229 piano H | VSWR 1,06 | TCH-40/150-DE |
| Seamless WR-112 | 0,25 dB/m · VSWR 1,08 | TGRF-84/600 e /900, TGFG-84 |
| Seamless WR-137 | 0,20 dB/m · VSWR 1,08 | TGRF-70/600, TGF-70/350 |
| Seamless WR-284 | 0,05 dB/m · VSWR 1,05 | TGFG-32/152.4 e /380 |
| Seamless: nuove misure **WR-187 e WR-284** nelle schede | codici TLFX-48, TLFX-32, TGFG-32 | DATASHEET FLEX, GUIDA FLEX NUDA |
| Peso TFTG-48 (600/900/1200) | 1800 / 2300 / 2850 g | DATASHEET FLEXTWIST EXAMPLE |
| Peso TFTG-70 (600/900/1200) | 950 / 1450 / 1730 g | DATASHEET FLEXTWIST EXAMPLE |
| Materiali della twistabile (scheda) | flange Copper Alloy, guaina MIL-S-23586 inclusa, guarnizioni silicone o NBR, viteria inox | tutti i TFTG |

Sulla seamless i **raggi minimi di curvatura** non li ho messi: cambiano con e senza guaina (WR-112: 25/42 mm nuda,
60/85 mm con guaina) e il file dati non distingue i due casi.

### Incoerenze corrette
- Tavola PDF delle schede: elencava tutte le finiture per ogni famiglia (es. brillantatura e Surtec sulla twistabile).
  Ora elenca solo quelle ammesse per la famiglia, con le regole di `finiture.ts`.
- Scheda seamless: «Con guaina esterna» → «Guaina in gomma siliconica a richiesta».

### Dati che esistono ma NON ho messo (da decidere o da controllare)
1. **Due serie di datasheet TFTG che non coincidono.** Il sito segue la serie EXAMPLE. Nelle cartelle R84/R120/R220/R320/R100
   i valori sono diversi. Esempi: TFTG-84 rE/rH 57/82 contro 77/120 del sito; TFTG-320 IL 2,10 dB/m e torsione
   920°/m contro 2,0 e 360. → **Quale serie vale?**
2. **Flange della twistabile WR-187 e WR-137.** Il sito propone solo UDR/PDR, ma esistono TFTG-48 e TFTG-70 con CPR187G
   e CPR137G/F.
3. **Lettere H e I dei codici = CPR…G e CPR…F**, confermate da più datasheet. C'è però un'eccezione (TGR-40/150-HI ha
   l'ordine invertito), quindi non ho cambiato la generazione dei codici.
4. **Seamless: quante misure?** Testi «14 misure», schede 9 (dopo stanotte), configuratore 12 (catalogo ufficiale).
   WR-22, WR-51 e WR-229 non hanno datasheet.
5. **Bande di frequenza nella tabella seamless** (`waveguides.ts`): TLFX-70 dice 5,8–8,5 GHz, i datasheet 5,38–8,18;
   TLFX-84 dice 7,0–10, i datasheet 6,58–10. Potrebbe essere la banda consigliata EIA, da confermare. Anche
   l'attenuazione WR-284 non coincide: 0,15 in tabella, 0,05 nel TGFG-32.
6. **Altri prodotti con dati, da accendere se Riccardo vuole:**
   - guarnizioni PDR serie TLG-0xx/07 (12 misure, da scansione);
   - TLG-70/00S;
   - dati elettrici TTGC-48/D (RL 19 dB, VSWR 1,25, 4,0–5,8 GHz: oggi «su richiesta»);
   - quote degli SHIM;
   - tratti TGR-120/2000 e TGR-140/3";
   - curva flessibile TCFE-32 (WR-284);
   - lunghezze TFTG fuori catalogo (300…2000 mm).
7. **Errori nei PDF della ditta:**
   - TCE-100/50-FG ha la flangia 2 diversa tra testata e tabella;
   - TGFG-84/600 riporta il codice della /1000;
   - TTG-84-100 indica una «choke flange».
8. **Solo .cdr o solo per cliente** (non usati):
   - disassati, twist rigidi, tappi in plastica, tubi R32/R48/R58, TFTG WR-22;
   - documenti RFS, Leonardo, Horrer, Belco, SIAE, Fimo, Tecnovein.

---

## 2. Foto vere (preparazione)
Stanotte la cartella `..\00_MATERIALE\FOTO-NUOVE-18-12\` non c'era: è tutto pronto per lo script.
- `scripts/foto-18-12.py` (+ `scripts/foto-18-12.ps1`).
  - Correzioni solo di luce e ritaglio: EXIF, livelli, luminosità ±30%, ritaglio centrato al formato. Salva in WebP. **Niente AI.**
  - Salva le foto sostituite in `_sostituite\`.
  - Crea un provino per scartare le foto con persone, bottiglie o calendari: basta rinominarle `scarta-…`.
- Mappa completa nome → posto: **`FOTO-18-12.md`**.
  - sede → riquadro della sede in /azienda: si riaccende da solo con `sede.webp`, senza toccare `MOSTRA_SEDE_PROVVISORIA`;
  - macchine/saldatura/officina → le 3 foto verticali al posto di officina-1/2/3 ritoccate;
  - collaudo → home e /azienda#qualita;
  - flangia → montaggio flange;
  - pezzi-carrello → magazzino (oggi vuoto);
  - `prodotto-<famiglia>-<pezzo>` → card del prodotto;
  - le altre → galleria /azienda#officina.
- Domattina: `.\scripts\foto-18-12.ps1` (prova + provino), poi `.\scripts\foto-18-12.ps1 -Pubblica` (build + push sull'anteprima).
- Provato con 13 foto finte: mappa e formati giusti.

## 3. Altre migliorie
- **SEO, title e description nuovi in 5 lingue:**
  - home: «Guide d'onda flessibili e rigide, WR-22 – WR-284»; description con twistabili/seamless, flange UBR/PBR, UDR/PDR, CPR, UG, collaudo, 1987;
  - /prodotti e configuratore: tolto «in 7 passi», che non è sempre vero;
  - famiglie: titoli con le parole dei buyer, es. «Twistable flexible waveguide (flex-twist)», «Waveguide bends, E-plane and H-plane».
- **Dati strutturati:** aggiunto `Product` (senza prezzi, produttore = Organization) in ogni pagina famiglia. Organization c'era già.
- **Velocità:** nessuna immagine pubblica sopra 300 KB (solo il video officina 820 KB, che ha già la versione 640).
  Non c'era niente da alleggerire.
- **Testi:**
  - nessun nome di cliente nel sito;
  - la frase sulle «più grandi aziende di telecomunicazioni» resta senza nomi;
  - 100.000+ pezzi, collaudo del 100% e dal 1987 sono coerenti.

## Da sapere
- `npm run test:3d` fallisce sulle flange UAR/PAR/CAR-48/70 («8 fori invece di 0»). Fallisce **anche su nuovo/main**
  senza le mie modifiche: è un problema vecchio, non di stanotte.

## Cosa resta da decidere (Riccardo / ditta)
1. Quale serie di datasheet TFTG vale (punto 1.1).
2. Flange CPR sulla twistabile WR-187 e WR-137.
3. Quante misure per la seamless.
4. Se accendere guarnizioni PDR, dati TTGC-48 e lunghezze TFTG extra.
5. Bande e attenuazione della tabella seamless.

## Pubblicare in produzione (domani, dopo l'ok)
```powershell
cd C:\Users\ricca\Desktop\TECNOLAMBRO_2026\20_SITO_tecnolambro-site
git fetch nuovo
git checkout main
git pull nuovo main
git merge --no-ff nuovo/migliorie-19-12 -m "Migliorie del 19/12"
git push nuovo main
```
Vercel pubblica da solo tecnolambro.it dal ramo `main` del remote `nuovo`. Se prima arrivano le foto, conviene lanciare
`.\scripts\foto-18-12.ps1 -Pubblica` sul ramo `migliorie-19-12`, controllare l'anteprima e poi fare il merge.
