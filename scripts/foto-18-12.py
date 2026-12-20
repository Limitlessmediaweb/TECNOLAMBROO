"""
FOTO VERE DEL 18/12/2026 -> SITO. Solo correzioni "da camera oscura": raddrizza (EXIF), livelli/luce,
ritaglio centrato al formato dello spazio, ridimensiona e salva in WebP. Niente AI, niente ritocchi.

Uso (dalla cartella del sito):
    python scripts/foto-18-12.py            # PROVA: mostra cosa farebbe e crea il provino, non scrive nel sito
    python scripts/foto-18-12.py --scrivi   # converte e mette le foto nei posti giusti
    (oppure scripts/foto-18-12.ps1, che fa lo stesso e a richiesta pubblica l'anteprima)

Cartella di partenza: ../00_MATERIALE/FOTO-NUOVE-18-12/ (JPG, PNG, WebP; le HEIC vanno esportate in JPG).
Si può cambiare con la variabile FOTO_SORGENTE. La foto va al posto giusto dal NOME del file
(parola chiave all'inizio). Mappa completa in FOTO-18-12.md.

    sede*                   -> public/foto/officina/sede.webp           (/azienda, riquadro della sede, 16:9)
    collaudo*               -> public/foto/officina/collaudo.webp       (collaudo: home + /azienda#qualita, 4:3)
    flangia*                -> public/foto/officina/montaggio-flange.webp (home + /azienda, 4:3)
    pezzi* / carrello*      -> public/foto/officina/magazzino.webp      (/azienda, oggi riquadro vuoto, 4:3)
    macchine* / saldatura* / officina* / reparto*
                            -> public/foto/officina-nuove/officina-1..3.webp (le 3 foto verticali de «L'officina»,
                               al posto di quelle ritoccate); dalla quarta in poi -> galleria public/foto-nuove/
    prodotto-<famiglia>-<pezzo>
                            -> public/foto-prodotti/<famiglia>/<pezzo>.webp (card del prodotto; es.
                               prodotto-bends-curva-e.jpg; famiglie e nomi in public/foto-prodotti/LEGGIMI.txt)
    flangia-<sigla>         -> public/foto-prodotti/flange/<SIGLA>.webp (card della flangia; es. flangia-UBR-100.jpg)
    tutte le altre (guide-ottone, pezzo-alluminio, ...)
                            -> galleria public/foto-nuove/lavorazione-N.webp (/azienda#officina)
    scarta* / persone* / _* -> ignorate

Uno spazio singolo (sede, collaudo, flange, magazzino) prende la prima foto in ordine alfabetico; le altre
con lo stesso nome vanno in galleria. Per scegliere quale, mettere «-1» nel nome di quella giusta.

Le foto con persone, bottiglie o calendari NON vanno nel sito: lo script non le riconosce da solo.
Si scartano rinominandole «scarta-...» prima di lanciarlo. Il provino (screenshots/19-12/provino-foto-18-12.jpg)
serve a controllarle tutte in un colpo d'occhio.

I file del sito che vengono sostituiti si salvano prima in ../00_MATERIALE/FOTO-NUOVE-18-12/_sostituite/.
"""
from __future__ import annotations

import os
import re
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageOps, ImageStat

SITO = Path(__file__).resolve().parent.parent
SORGENTE = Path(os.environ.get("FOTO_SORGENTE") or SITO.parent / "00_MATERIALE" / "FOTO-NUOVE-18-12")
PUB = SITO / "public"
BACKUP = SORGENTE / "_sostituite"
PROVINO = SITO / "screenshots" / "19-12" / "provino-foto-18-12.jpg"
FAMIGLIE = {"straight", "bends", "twists", "offsets", "twistable", "seamless", "transitions", "terminations", "pressurizers", "spacers"}
IMMAGINE = re.compile(r"\.(jpe?g|png|webp|tiff?)$", re.I)
SIGLA_FLANGIA = re.compile(r"flangia-((?:ubr|pbr|cbr|udr|pdr|cdr|uer|per|uar|par|cpr|ug)-?\d+[a-z]*)$")

# formato (larghezza, altezza) per destinazione
F_43 = (1600, 1200)
F_169 = (2048, 1152)
F_34 = (1125, 1500)
MAX_BYTE = 300 * 1024
VERSIONE = "v1812"  # da cambiare (es. v0501) quando si rimettono foto nuove negli stessi spazi

Piano = list[tuple[Path, Path, tuple[int, int], str]]


def correggi(img: Image.Image) -> Image.Image:
    """Solo luce: orientamento EXIF, livelli (taglio 0,5% ai due estremi) e luminosità media verso il centro."""
    img = ImageOps.exif_transpose(img).convert("RGB")
    img = ImageOps.autocontrast(img, cutoff=0.5, preserve_tone=True)
    luce = ImageStat.Stat(img.convert("L")).mean[0] / 255
    if luce < 0.40:  # foto scura (capannone): schiarisce al massimo del 30%
        img = ImageEnhance.Brightness(img).enhance(min(1.30, 0.46 / max(luce, 0.05)))
    elif luce > 0.70:  # foto troppo chiara: scurisce un poco
        img = ImageEnhance.Brightness(img).enhance(max(0.85, 0.62 / luce))
    return img


# Punto di ritaglio (x, y da 0 a 1) per le foto verticali messe in uno spazio orizzontale: dove il centro
# taglierebbe il soggetto. Controllato sul provino del 20/12 (screenshots/20-12/provino-ritagli.jpg).
CENTRO = {
    "pezzi-carrello": (0.5, 0.64),  # al centro si perdeva la base dei pezzi sul carrello
    "sede-frontale": (0.5, 0.44),   # un po' più edificio e meno pavimento del cortile
}


def apri_ombre(img: Image.Image, forza: float = 0.6) -> Image.Image:
    """Curva per le foto in controluce: y = x + forza·x·(1−x)². Alza le ombre (x=0,2 -> 0,28), lascia quasi
    ferme le luci (x=0,8 -> 0,82) ed è sempre crescente: niente inversioni di tono, niente aloni."""
    lut = [min(255, round(255 * (x + forza * x * (1 - x) ** 2))) for x in (i / 255 for i in range(256))]
    return img.point(lut * 3)


def ritaglia(img: Image.Image, formato: tuple[int, int], centro: tuple[float, float] = (0.5, 0.5)) -> Image.Image:
    """Ritaglio al rapporto del formato attorno a «centro», poi ridimensiona (mai ingrandire oltre l'originale)."""
    w, h = formato
    if img.width >= w and img.height >= h:
        return ImageOps.fit(img, (w, h), method=Image.Resampling.LANCZOS, centering=centro)
    r = min(img.width / w, img.height / h)
    return ImageOps.fit(img, (int(w * r), int(h * r)), method=Image.Resampling.LANCZOS, centering=centro)


def elabora(src: Path, formato: tuple[int, int]) -> Image.Image:
    img = correggi(Image.open(src))
    if formato == F_34:  # le 3 foto verticali dell'officina sono in controluce
        img = apri_ombre(img)
    return ritaglia(img, formato, CENTRO.get(src.stem.lower(), (0.5, 0.5)))


def destinazioni(files: list[Path]) -> Piano:
    """(sorgente, destinazione, formato, dove nel sito) per ogni foto, dal nome del file."""
    piano: Piano = []
    officina = 0
    galleria = 0
    usati: set[Path] = set()

    def in_galleria(f: Path) -> None:
        nonlocal galleria
        galleria += 1
        piano.append((f, PUB / "foto-nuove" / f"lavorazione-{galleria}.webp", F_43, "galleria foto in /azienda#officina"))

    def una(f: Path, dest: Path, formato: tuple[int, int], dove: str) -> None:
        if dest in usati:
            in_galleria(f)
        else:
            usati.add(dest)
            piano.append((f, dest, formato, dove))

    for f in files:
        n = f.stem.lower()
        if n.startswith(("scarta", "persone", "_")):
            continue
        prodotto = re.match(r"prodotto-([a-z]+)-(.+)$", n)
        flangia = SIGLA_FLANGIA.match(n)
        if prodotto and prodotto.group(1) in FAMIGLIE:
            una(f, PUB / "foto-prodotti" / prodotto.group(1) / f"{prodotto.group(2)}.webp", F_43, f"card prodotto «{prodotto.group(1)}»")
        elif flangia:
            una(f, PUB / "foto-prodotti" / "flange" / f"{flangia.group(1).upper()}.webp", F_43, "card della flangia")
        elif n.startswith("sede"):
            una(f, PUB / "foto" / "officina" / "sede.webp", F_169, "/azienda, riquadro della sede («Storia di famiglia»)")
        elif n.startswith("collaudo"):
            una(f, PUB / "foto" / "officina" / "collaudo.webp", F_43, "collaudo: home e /azienda#qualita")
        elif n.startswith("flangia"):
            una(f, PUB / "foto" / "officina" / "montaggio-flange.webp", F_43, "flange: home e /azienda (lavorazioni)")
        elif n.startswith(("pezzi", "carrello")):
            una(f, PUB / "foto" / "officina" / "magazzino.webp", F_43, "magazzino: /azienda (lavorazioni)")
        elif n.startswith(("macchine", "saldatura", "officina", "reparto")) and officina < 3:
            officina += 1
            piano.append((f, PUB / "foto" / "officina-nuove" / f"officina-{officina}.webp", F_34, f"«L'officina» in /azienda, foto {officina} di 3"))
        else:
            in_galleria(f)
    return piano


def provino(files: list[Path]) -> None:
    """Tutte le foto in miniatura con il nome: per scartare a colpo d'occhio persone, bottiglie, calendari."""
    lato, col = 320, 6
    righe = (len(files) + col - 1) // col
    foglio = Image.new("RGB", (col * lato, righe * (lato + 24)), "white")
    d = ImageDraw.Draw(foglio)
    for i, f in enumerate(files):
        try:
            im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
        except OSError:
            continue
        im.thumbnail((lato - 8, lato - 8))
        x, y = (i % col) * lato, (i // col) * (lato + 24)
        foglio.paste(im, (x + 4, y + 4))
        d.text((x + 6, y + lato + 4), f.name[:44], fill="black")
    PROVINO.parent.mkdir(parents=True, exist_ok=True)
    foglio.save(PROVINO, quality=82)
    print(f"\nProvino: {PROVINO.relative_to(SITO).as_posix()}")


def main() -> int:
    scrivi = "--scrivi" in sys.argv
    if not SORGENTE.is_dir():
        print(f"Manca la cartella {SORGENTE}: copiare lì le foto e rilanciare.")
        return 1
    files = sorted((p for p in SORGENTE.iterdir() if p.is_file() and IMMAGINE.search(p.name)), key=lambda p: p.name.lower())
    if not files:
        print(f"Nessuna foto in {SORGENTE}.")
        return 1
    piano = destinazioni(files)
    print(f"{len(files)} foto trovate, {len(piano)} da mettere nel sito ({'SCRIVO' if scrivi else 'PROVA: non scrivo nulla, aggiungere --scrivi'}).\n")
    for src, dest, formato, dove in piano:
        print(f"  {src.name:<40} -> {dest.relative_to(SITO).as_posix():<52} {formato[0]}x{formato[1]}  ({dove})")
    messe = {p[0] for p in piano}
    saltate = [f.name for f in files if f not in messe]
    if saltate:
        print("\nIgnorate (scarta/persone/_):", ", ".join(saltate))
    provino(files)
    if not scrivi:
        return 0
    BACKUP.mkdir(parents=True, exist_ok=True)
    for src, base, formato, _ in piano:
        base.parent.mkdir(parents=True, exist_ok=True)
        # Nome con versione (collaudo.v1812.webp): l'ottimizzatore di immagini tiene in cache per indirizzo, con
        # lo stesso nome il sito mostrerebbe ancora la foto vecchia. Il codice prende la versione più alta
        # (src/lib/public-files.ts, publicVersioned). Le versioni precedenti si salvano e si tolgono dal sito.
        dest = base.with_name(f"{base.stem}.{VERSIONE}{base.suffix}") if PUB / "foto" in base.parents else base
        for vecchia in base.parent.glob(f"{base.stem}.*"):
            if vecchia == dest or not re.fullmatch(rf"{re.escape(base.stem)}(\.v\d+)?\.(webp|jpe?g|png)", vecchia.name, re.I):
                continue
            copia = BACKUP / f"{vecchia.parent.name}__{vecchia.name}"
            if not copia.exists():  # si tiene la PRIMA versione sostituita, anche rilanciando
                shutil.copy2(vecchia, copia)
            vecchia.unlink()
        img = elabora(src, formato)
        # nessun file pubblico sopra i 300 KB: si scende di qualità (mai sotto 60) e poi, se serve, di misura
        qualita = 80
        img.save(dest, "WEBP", quality=qualita, method=6)
        while dest.stat().st_size > MAX_BYTE:
            if qualita > 60:
                qualita -= 5
            else:
                img = img.resize((int(img.width * 0.9), int(img.height * 0.9)), Image.Resampling.LANCZOS)
            img.save(dest, "WEBP", quality=qualita, method=6)
        print(f"  ok {dest.relative_to(SITO).as_posix()} ({dest.stat().st_size // 1024} KB)")
    print("\nFatto. Controllare il provino, poi build e anteprima (scripts/foto-18-12.ps1 -Pubblica).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
