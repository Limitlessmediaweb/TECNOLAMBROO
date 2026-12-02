# DUBBI-3D: dove le fonti non coincidono o manca un valore

Branch `tecno-3d-quote-vere`, 02/12/2026. Regola seguita: niente valori inventati. Dove manca una quota il
modello lo dice (tabella in rosso su `/dev/confronto`, riga «Da verificare» nella scheda PDF).
Percorsi relativi a `TECNOLAMBRO_2026/FLANGE TUTTE/` salvo dove indicato.

## A. Da decidere (servono a mio padre)

| # | Pezzo | Fonte 1 | Fonte 2 | Cosa uso oggi |
|---|---|---|---|---|
| 1 | CPR 137 G / F: spessore | Flexiguide `Flange flexiguide/DISEGNI FLANGE/R70/14C`, `14D`: **9,0** | Tecnolambro `Flange rigida/R70/CPR 137 G-F.pdf` (18/05/2012): **6,35** | 9,0 |
| 2 | CPR 137: lato corto | Flexiguide: **49,2** | Tecnolambro: **49,30** | 49,2 |
| 3 | Fori passanti UDR/PDR 100 e 84 | Flexiguide 16L, 16H, 15L, 15H: **Ø4,0** (C15) | Tecnolambro `FLANGE FLANGE FLANGE/flange/Flangia flex twist UDR/PDR 100` e `84`: **Ø4,5** | Ø4,0 |
| 4 | Fori UDR/PDR 70 alti/bassi | Flexiguide 14L, 14H: **Ø5,0** | Tecnolambro `Flange Flex twist/R70/UDR 70 PDR70.pdf`: **Ø5,5** | Ø5,0 |
| 5 | UDR/PDR 70 ingombro | Tecnolambro flex twist: vista sopra **63,30 × 44,20**, vista sotto **68,30 × 49,20** | Flexiguide 14L/14H: 68,30 × 49,2 | 68,3 × 49,2 |
| 6 | CPR 112 F / G: spessore | Flexiguide 15D (F): **5,7** | Flexiguide 15C (G): **6,4** | come da disegno (diversi) |
| 7 | UG-40B gola: Ø esterno | Flexiguide 16A: **39,39** | ATM `FLANGE FLANGE FLANGE/FLANGE UG VARIE/flg_90choke.pdf`: 1,554 in = **39,47** (ottone; alluminio 1,548 = 39,32) | 39,39 |
| 8 | UG-52B lato | Flexiguide 15A: **47,63** | ATM `flg_112choke.pdf`: 1,88 in = **47,75** | 47,63 |
| 9 | Profondità gola stessa gola Ø51,1/60,6 | `R70/14R` (PAR 70): **2,9** | `R70/14Y` (UG-344 mod.) e `14W` (CAR 70): **2,6** | 2,9 PAR, 2,6 CAR |

## B. Valori che mancano sui disegni

10. **Smussi degli angoli** delle quadrate (UBR, PBR, CBR, UG-39, UG-40B, UG-51, UG-52B): disegnati ma non quotati. Modello con angoli vivi. Unica quota trovata: 3,5×45° su `flangia UG40BU MIL 3922.pdf`, che però è una cover M3922/54-008 per Leonardo, non la UG-40B: non usata.
11. **Raggio degli angoli** non quotato: CPR 112 F/G, UDR/PDR 48, CPR 187 F/G, UDR/PDR 32, CPR 284 F/G → angoli vivi. Dove un nostro disegno lo dà l'ho usato: R6 (UDR/PDR 100, 84, 70: flex twist Tecnolambro), R6,35 (CPR 90 G/F: `CPR90G FLEXTWIST.pdf`; CPR 137: disegno Tecnolambro).
12. **UDR 100** (16L): il lato corto 40,50 non è stampato; preso dal flex twist Tecnolambro (53,2 × 40,5).
13. **Profondità della choke**: su tutti i disegni la cava choke è più profonda dello spessore della piastra (CBR 100: 6,4; UG-40B: 6,7; CBR 84: 8,8; UG-52B: 8,4–8,76; UG-148C: 14,5; CAR 70: 10,3) perché continua nel **codolo posteriore**, il cui diametro è quotato solo su alcuni disegni (Ø39,0 R84, Ø69,9 R48). Il modello oggi è una piastra: la cava è fermata a spessore − 0,5 mm. Per farla vera serve modellare il codolo: ditemi se il codolo va nel 3D (e su quali disegni prendere diametro e altezza).
14. **CAR 48** (`R48/CAR48.pdf`): della choke c'è un solo diametro (Ø55,6 stampato due volte): choke non modellata.
15. **CPR 187 G** (12C) e **CPR 284 G** (10C): gola quotata con un solo rettangolo (53,90 × 28,50 e 88,91 × 50,81) e due «CONST.»; non si capisce se il rettangolo è l'asse o un bordo → **gola non modellata**. Il disegno Continental `CPR187G flange 161222.pdf` (pollici) è una scansione con catene di quote ambigue. Serve un nostro disegno della CPR 187 G / 284 G con gola interna ed esterna (come quello della CPR 137 G).

## C. Interpretazioni che ho fatto (controllare)

16. **Gola rettangolare PDR**: sui Flexiguide il rettangolo quotato è l'**asse** della gola e la quota «CONST.» maggiore è la **larghezza**. Confermato da tre fonti nostre: flex twist PDR 100 (gola 15,92×28,62 / 23,08×35,78 → asse 19,50×32,20 = Flexiguide), flex twist PDR 84 (19,02×34,92 / 26,18×42,08 → asse 22,60×38,50 = Flexiguide) e tabella guarnizioni Tecnolambro TLG-…/07 (`DATASHEET Guarnizioni/Tabella generale PDR NORMATIVA IEC.pdf`: PDR-100 asse 32,26×19,56 sezione 3,56; PDR-048 58,67×33,4 sezione 4,72; PDR-032 84,07×45,97 sezione 4,72). Applicata a PDR 70 (3,58), PDR 48 (4,8), PDR 32 (4,78).
17. **CBR 84** (15G) e **UG-52B** (15A): 4 cerchi Ø32,3 / 38,0 / 39,7 / 45,7 senza dire quali sono gola e choke. Uso gola = 39,7/45,7 (è la gola della PBR 84, 15K) e choke = 32,3/38,0. L'ATM `flg_112choke.pdf` conferma: choke Ø1,270/1,495 in = 32,26/37,97.
18. **CAR 70** (14W): due coppie Ø40,59/47,24 e Ø51,1/60,6. Uso gola = 51,1/60,6 (la gola della PAR 70) e choke = 40,59/47,24 (vicina alla guida, come in CBR). La trascrizione aveva letto il contrario dalla sezione (profondità 2,6 sulla coppia interna, 10,3 sull'esterna): **da controllare sul disegno**.
19. **UG-148C** (12A): gola data con Ø esterno 76,68 e larghezza 4,27 → Ø interno ricavato 68,14. Fori filettati #10-32 disegnati con Ø nominale 4,83.
20. Fori filettati (8-32 UNC su UG-40B e UG-52B) disegnati con Ø4,17, come i C9 delle IEC.

## D. Fuori da questo giro

- Le altre **232 flange** del catalogo A (misure diverse da WR-90/112/137/187/284, MIL-DTL-3922 senza disegno Flexiguide, UER/RDR/CMR) usano ancora le quote della parte A (fonte apex-pes.com). Sono elencate in INVENTARIO-DISEGNI.md con il file candidato o «solo norma».
- **Prodotti** (curve, twist, disassati, flessibili, transizioni): non rifatti. Le quote sono nei DATASHEET, gran parte in .cdr (DA-ESPORTARE.md).
- UG-149A/U, UG-343B/U, UG-344/U hanno disegni interni ma **non sono nel catalogo della parte A**: non aggiunti (la struttura del catalogo resta quella di A).
- Esecuzioni speciali `Flange Flex per gommati/R32/UG-1724 … modificata` e `UG-1725 …`: differiscono tra loro (84,8×44,8 contro 83,8×43,8, r4 contro r2, prof. 9 contro 9,5, 33 contro 34,036) ma non sono flange del catalogo.
