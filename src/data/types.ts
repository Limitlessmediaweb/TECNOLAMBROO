export type Mm = number;
export interface Flangia { id: string; nome: string; standard: string; perWR: string[]; diametroEsterno?: Mm; lato?: Mm; spessore: Mm; fori: { n: number; diametro: Mm; interasse: Mm }[]; note?: string; fonte: string; daVerificare?: string[] }
export interface Prodotto { id: string; famiglia: string; nome: string; misureWR: string[]; parametri: Record<string, Mm | string>; flangeCompatibili: string[]; fonte: string; daVerificare?: string[] }
export interface OpzioneFinitura { id: string; nome: string; zona: 'interno'|'esterno'; tipo: 'trattamento'|'verniciatura'|'rivestimento'; colore?: string; fonte: string }
export interface Configurazione { prodottoId: string; wr: string; parametri: Record<string, Mm|string>; flangiaA?: string; flangiaB?: string; finitureInterne: string[]; finitureEsterne: string[]; verso?: 'destrorso'|'sinistrorso' }
