# Immagini PROVVISORIE (30/11/2026)

> Aggiornamento 05/12/2026: Twist, flessibile twistabile e sede restano PROVVISORIE. Le foto vere vanno messe in
> `Desktop\TECNOLAMBRO_2026\00_MATERIALE\FOTO-NUOVE` (nomi: `prod-twist.jpg`, `prod-twistabile.jpg`, `sede.jpg`, vedi `LEGGIMI.txt` lì dentro).

Da sostituire con le foto vere fatte in ditta. Le foto si mettono in
`Desktop\TECNOLAMBRO_2026\00_MATERIALE\02_FOTO_OGGI_30-11\` con il nome indicato e si lancia
`python scripts/foto-vere.py` (solo correzioni di luce, vedi `LEGGIMI.txt` nella cartella). Il sito usa la
foto vera appena il file c'è: nessun codice da toccare.

| Cosa | File provvisorio usato nel sito | Dove si vede | Origine | Foto vera da scattare (nome) → file che la sostituisce |
|---|---|---|---|---|
| Sede (esterno, orizzontale) | `public/foto/officina/sede-provvisoria.webp` | /azienda, «Storia di famiglia» (riquadro 16:9) | `00_MATERIALE/_HIGGSFIELD-30-11/SCELTE-30-11/sede-esterno_PROVVISORIA.png` | `sede.jpg` → `public/foto/officina/sede.webp` (ha la precedenza, `src/components/ui/PhotoSlot.tsx`) |
| Flessibile twistabile | `public/foto/studio/prod-twistabile.webp` | card in home, /prodotti, pagina famiglia | `SCELTE-30-11/prod-twistabile.png` (convertita con `scripts/studio-photos.py`) | `prod-twistabile.jpg` su fondo grigio chiaro → sovrascrive lo stesso file |
| Twist | `public/foto/studio/prod-twist.webp` | card in home, /prodotti, pagina famiglia | `SCELTE-30-11/prod-twist.png` (convertita con `scripts/studio-photos.py`) | `prod-twist.jpg` su fondo grigio chiaro → sovrascrive lo stesso file |

Collegamenti nel codice: `src/data/studio-photos.ts` (twistabile, twist), `src/components/ui/PhotoSlot.tsx` (sede).

Non usate (restano solo in `SCELTE-30-11`): `prod-transizione.png`, `prod-terminazione.png`, `prod-pressurizzatore.png`
(le tre famiglie sono spente: `src/data/famiglie-attive.ts`).
