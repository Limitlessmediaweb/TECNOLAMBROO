# Dati da chiedere in ditta – lunedì 30/11/2026

Foglio da stampare e compilare a mano con il papà. Quando me lo rimandi (anche una foto), copio i numeri nel file `src/data/prodotti.json` e compaiono **da soli** nel datasheet del configuratore. Se un dato non c'è, lasciate la casella vuota: nel datasheet quella riga semplicemente non compare (niente «da confermare»).

**Come compilare**: un numero per casella, con l'unità già scritta nell'intestazione. Se un valore vale per tutte le misure scrivetelo solo nella prima riga e aggiungete «tutte».

## 0. Domande generali (valgono per tutto)

| Domanda | Risposta |
|---|---|
| Temperatura di esercizio dei pezzi in ottone (da … a … °C) |  |
| Temperatura di esercizio dei pezzi in alluminio (da … a … °C) |  |
| Viteria standard fornita con i pezzi rigidi (inox? quale classe?) |  |
| Guarnizione standard sulle flange con gola (materiale) |  |
| Tolleranza generale sulle lunghezze dei pezzi rigidi (± mm) |  |
| Grado di protezione / tenuta (es. IP67 con pressurizzazione) |  |
| La ragione sociale per il datasheet è «Tecnolambro S.a.s. di Pasquini Marco & C.» (come sul sito) o «Tecnolambro S.n.c.»? |  |

## 1. Guide flessibili twistabili (TFTG)

_Abbiamo già: perdita (dB/m), return loss a 600/900/1200 mm, potenza CW, raggi statici, torsione, pressione, peso di alcuni codici. Mancano WR28-34-42-51-62 nel peso (TFTG-48 e TFTG-70 senza peso)._

| Misura WR | Temperatura di esercizio (da … a … °C) | Potenza di picco (kW) | Raggio minimo di curvatura DINAMICO piano E (mm) | Raggio minimo DINAMICO piano H (mm) | Peso al metro, senza flange (g/m) |
|---|---|---|---|---|---|
| WR28 |  |  |  |  |  |
| WR34 |  |  |  |  |  |
| WR42 |  |  |  |  |  |
| WR51 |  |  |  |  |  |
| WR62 |  |  |  |  |  |
| WR75 |  |  |  |  |  |
| WR90 |  |  |  |  |  |
| WR112 |  |  |  |  |  |
| WR137 |  |  |  |  |  |
| WR187 |  |  |  |  |  |

## 2. Guide flessibili seamless (TLFX)

_Oggi abbiamo i dati solo del WR90 (TLFX-100)._

| Misura WR | Perdita di inserzione (dB/m) | VSWR max | Potenza CW (W) | Raggio min. piano E statico (mm) | Raggio min. piano H statico (mm) | Pressione max (psi) | Temperatura (°C) |
|---|---|---|---|---|---|---|---|
| WR22 |  |  |  |  |  |  |  |
| WR28 |  |  |  |  |  |  |  |
| WR42 |  |  |  |  |  |  |  |
| WR51 |  |  |  |  |  |  |  |
| WR62 |  |  |  |  |  |  |  |
| WR75 |  |  |  |  |  |  |  |
| WR90 |  |  |  |  |  |  |  |
| WR112 |  |  |  |  |  |  |  |
| WR137 |  |  |  |  |  |  |  |
| WR187 |  |  |  |  |  |  |  |
| WR229 |  |  |  |  |  |  |  |
| WR284 |  |  |  |  |  |  |  |

## 3. Curve piano E (TCE)

_Dati presenti solo per curve a 90°. Se valgono anche per 30°, 45°, 60° scrivetelo._

| Misura WR | Perdita di inserzione max (dB) | VSWR max | Raggio interno standard (mm) | Potenza CW (W) | Pressione max (psi) |
|---|---|---|---|---|---|
| WR28 |  |  |  |  |  |
| WR75 |  |  |  |  |  |
| WR90 |  |  |  |  |  |
| WR112 |  |  |  |  |  |
| WR137 |  |  |  |  |  |
| WR187 |  |  |  |  |  |

## 4. Curve piano H (TCH)

| Misura WR | Perdita di inserzione max (dB) | VSWR max | Raggio interno standard (mm) | Potenza CW (W) | Pressione max (psi) |
|---|---|---|---|---|---|
| WR28 |  |  |  |  |  |
| WR34 |  |  |  |  |  |
| WR42 |  |  |  |  |  |
| WR112 |  |  |  |  |  |
| WR137 |  |  |  |  |  |
| WR229 |  |  |  |  |  |

## 5. Twist (TWR)

_Oggi nessun dato tecnico nel file._

| Misura WR | Perdita di inserzione max (dB) | VSWR max | Lunghezza standard (mm) | Potenza CW (W) | Pressione max (psi) |
|---|---|---|---|---|---|
| WR75 |  |  |  |  |  |
| WR112 |  |  |  |  |  |
| WR229 |  |  |  |  |  |

## 6. Tratti di guida rigida (TGR)

_Oggi i dati valgono solo per le lunghezze dei datasheet (es. WR90 da 100 mm). Se valgono per tutte le lunghezze scrivete «tutte»._

| Misura WR | Perdita (dB/m) | VSWR max | Potenza CW (W) | Pressione max (psi) | Tolleranza sulla lunghezza (± mm) |
|---|---|---|---|---|---|
| WR22 |  |  |  |  |  |
| WR34 |  |  |  |  |  |
| WR42 |  |  |  |  |  |
| WR51 |  |  |  |  |  |
| WR62 |  |  |  |  |  |
| WR75 |  |  |  |  |  |
| WR90 |  |  |  |  |  |
| WR229 |  |  |  |  |  |

## 7. Transizioni (TTG)

| Misura WR | VSWR max | Perdita max (dB) | Lunghezza standard (mm) | Potenza CW (W) |
|---|---|---|---|---|
| WR137 → 112 |  |  |  |  |
| WR112 → 90 |  |  |  |  |
| WR90 → 75 |  |  |  |  |

## 8. Terminazioni (TR)

| Misura WR | VSWR max | Potenza massima dissipata (W) | Materiale del carico |
|---|---|---|---|
| WR42 |  |  |  |
| WR62 |  |  |  |
| WR112 |  |  |  |

## 9. Pressurizzatori (TGP)

| Misura WR | VSWR max | Perdita max (dB) | Pressione max (psi) | Attacco dell'aria (filetto) |
|---|---|---|---|---|
| WR22 |  |  |  |  |
| WR34 |  |  |  |  |
| WR51 |  |  |  |  |

## 10. Spessori (TSP)

| Misura WR | VSWR max | Spessori disponibili (mm) |
|---|---|---|
| WR42 |  |  |
| WR90 |  |  |
| WR112 |  |  |
| WR187 |  |  |

## 11. Flange

Nel configuratore ora tutte le flange IEC ed EIA della misura si possono scegliere su flangia 1 e flangia 2. Per il datasheet ci servono solo queste conferme:

| Domanda | Risposta |
|---|---|
| Materiale delle flange sui pezzi in ottone (stesso del corpo?) |  |
| Materiale delle flange sui pezzi in alluminio |  |
| Le flange CPR (EIA) le fate su tutte le misure dal WR229 in su? |  |
| Flange tonde (UG) disponibili su quali misure? |  |
| Nel codice TFTG (es. FF.GF) cosa indica la seconda F? |  |
