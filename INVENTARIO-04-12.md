# Inventario 04/12/2026 (Fase 1)

Ramo di lavoro: `tecno-sessione-04-12`, creato nella cartella `20_SITO_tecnolambro-site` da `tecno-anteprima-papa-3d`
(03/12, il più recente: contiene intro, «Segui il segnale», configuratore 3D, flange con quote vere, parti A e B).
La cartella era ancora sul ramo vecchio `premium-configuratore` (26/11): nessun file è stato perso, gli altri rami sono intatti.

## Cosa c'è
- Home A «Guidiamo le microonde» (foto leggera) di default; intro + percorso «Segui il segnale» solo con `?hero=b`.
- Configuratore unico `/configuratore` (PremiumConfigurator + palco 3D), 7 passi numerati, flangia 1 e 2 separate.
- Catalogo dal file ufficiale Tecnolambro (`src/data/catalogo-ufficiale.json`, quote flange da SPINNER TD-00077).
- Schede flangia `/flange/[id]`: 3D e PDF solo per le 20 flange verificate sui disegni veri.
- Footer, contatti, privacy, cookie, termini, dati strutturati letti da un solo file (`src/data/site.ts`).

## Cosa manca / cosa è rotto
| Punto | Stato trovato |
|---|---|
| Intro + «Segui il segnale» in home | solo con `?hero=b` |
| Famiglie | tutte accese nel codice, ma le righe «da confermare» sono nascoste: **disassati spariscono del tutto** (0 righe confermate), twist 3 misure su 14, transizioni 3/13, terminazioni 3/14, pressurizzatori 3/14 |
| Trattamenti | una sola finitura per pezzo (non interno/esterno); manca «altro» |
| Regola verniciatura flangia | non spiegata nel configuratore |
| Avanti/Indietro | in fondo al pannello: con liste lunghe (flange, misure) escono dallo schermo |
| Finale | aggiunge alla richiesta, poi serve un secondo click per i dati di contatto |
| Twist nei PDF | `datasheet-fields.ts` scriveva «orario / antiorario» |
| Nota lunghezze flessibili | assente sotto tabelle e scelta lunghezza |
| Server locale | serviva `npm.cmd` dal terminale (cache SWC bloccata nel browser integrato) |

## Catalogo per famiglia (righe del catalogo ufficiale) e struttura Apex
| Famiglia | Misure confermate | Da confermare | Flange possibili (sigle) | Apex |
|---|---|---|---|---|
| Flessibile twistabile | 10 (WR-28…WR-187) | 4 | 85: UG, UBR, PBR, CBR, UDR, PDR, CPR, UAR, PAR, CAR | sì, 14 misure WR-22…WR-284 |
| Flessibile (seamless) | 12 (WR-22…WR-284) | 0 | 73: stesse sigle | sì, 7 misure |
| Curva piano E | 6 | 8 | 85 | sì, tutte le misure |
| Curva piano H | 6 | 8 | 85 | sì, tutte le misure |
| Twist | 3 (WR-75, 112, 229) | 11 | 85 | sì, tutte le misure |
| Disassato | 0 | 14 | «altra flangia» | no (su richiesta) |
| Tratto dritto | 8 | 6 | 85 | sì, tutte le misure |
| Transizione | 3 coppie | 10 | 28: UDR, PDR, CPR, UBR, PBR, CBR, UG | no (su richiesta) |
| Terminazione | 3 (WR-42, 62, 112) | 11 | 24 | no (su richiesta) |
| Pressurizzatore | 3 (WR-22, 34, 51) | 11 | 12 | no (su richiesta) |
| Spessore | 4 | 0 | 32 | no |

Su ogni prodotto: 2 flange (la terminazione 1), scelte liberamente per misura. Finiture Apex: argentatura,
nichelatura, stagnatura, SURTEC 650, nessuna; verniciatura nera; rivestimento in silicone solo sui flessibili.
Le quote delle flange del configuratore vengono da SPINNER TD-00077 (`src/data/flanges.ts`), non da Apex.

## Testi sbagliati rispetto alle decisioni
| Testo | Dove | Correzione |
|---|---|---|
| «Tecnolambro S.a.s. di Pasquini Marco & C.» | `src/data/site.ts` (usato ovunque) | TECNOLAMBRO S.A.S. DI MARCO PASQUINI & C. |
| PEC «tecnolambrosnc@pec.it» | `src/data/site.ts` | tecnolambro.snc@pec.it |
| REA assente | footer, legali, schema.org | MI-1239800 |
| 2 telefoni, cellulare per primo, manca 375 989 4224 | footer, contatti, header, home, schema.org | fisso 0382 75385, 375 989 4224, 375 577 1084 |
| Orari 8–12 / 13:30–17:30 per tutti | contatti, FAQ, schema.org | ufficio dalle 9, officina dalle 8 |
| «orario / antiorario» | PDF scheda twist | destrorso / sinistrorso |
| «illuminatori» | home EN/IT (applicazioni, settori) | tolto |
| «S.n.c.», «Strada degli Spinedi 20/22», Leonardo, Siemens, elettroformatura | — | non trovati (già corretti) |
| Cast bend | solo codice morto nel configuratore | tolto |
| «Da confermare», «Dati indicativi, da confermare in offerta», «Quote su richiesta», «disegno e scheda arrivano insieme al preventivo» | badge e schede | tolti: se il dato manca il campo non compare |
