# Immagini PROVVISORIE (aggiornato 20/12/2026)

> 20/12/2026: la **sede ora è vera** (`sede-frontale.jpg` del 18/12 → `public/foto/officina/sede.webp`, ha la
> precedenza su quella provvisoria). Vere anche collaudo, montaggio flange, magazzino, le tre foto verticali de
> «L'officina» e la galleria di /azienda#officina (mappa in `FOTO-18-12.md`, script `scripts/foto-18-12.py`).
> **Restano provvisorie solo Twist e flessibile twistabile** (tabella sotto).

Da sostituire con le foto vere fatte in ditta, su fondo grigio chiaro come le altre card prodotto, con il nome
indicato nella tabella (conversione con `scripts/studio-photos.py`, che sovrascrive lo stesso file).

| Cosa | File provvisorio usato nel sito | Dove si vede | Origine | Foto vera da scattare → file che la sostituisce |
|---|---|---|---|---|
| Flessibile twistabile | `public/foto/studio/prod-twistabile.webp` | card in home, /prodotti, pagina famiglia | `SCELTE-30-11/prod-twistabile.png` (convertita con `scripts/studio-photos.py`) | `prod-twistabile.jpg` su fondo grigio chiaro → sovrascrive lo stesso file |
| Twist | `public/foto/studio/prod-twist.webp` | card in home, /prodotti, pagina famiglia | `SCELTE-30-11/prod-twist.png` (convertita con `scripts/studio-photos.py`) | `prod-twist.jpg` su fondo grigio chiaro → sovrascrive lo stesso file |

Non più usata: `public/foto/officina/sede-provvisoria.webp` (resta come riserva in `PhotoSlot.tsx`: si vedrebbe
solo se si cancellasse `sede.webp`).

Collegamenti nel codice: `src/data/studio-photos.ts` (twistabile, twist), `src/components/ui/PhotoSlot.tsx` (sede).

Non usate (restano solo in `SCELTE-30-11`): `prod-transizione.png`, `prod-terminazione.png`, `prod-pressurizzatore.png`
(le tre famiglie sono spente: `src/data/famiglie-attive.ts`).
