"""
Foto VERE scattate in ditta -> WebP per il sito. SOLO correzioni di luce e geometria:
esposizione, bilanciamento del bianco, contrasto, ombre/alte luci, nitidezza leggera, raddrizzare, ritagliare.
Mai aggiungere, togliere o inventare oggetti (nessuna IA generativa, nessun ritocco locale).

Uso (dalla cartella del sito):
    python scripts/foto-vere.py --prova          solo foglio prima/dopo, non scrive nel sito
    python scripts/foto-vere.py                  scrive i WebP nel sito
    python scripts/foto-vere.py --ruota sede=-1.5   raddrizza (gradi, antiorario positivo)
    python scripts/foto-vere.py --cartella "C:/.../altra-cartella"

Nella cartella (predefinita: 00_MATERIALE/02_FOTO_OGGI_30-11) metti le foto con questi NOMI
(jpg, jpeg, png, tif, webp):
    sede.*               esterno della sede, ORIZZONTALE con tutto l'edificio -> public/foto/officina/sede.webp (16:9)
    cnc.*                lavorazione CNC            -> public/foto/officina/cnc.webp            (4:3)
    collaudo.*           banco di collaudo          -> public/foto/officina/collaudo.webp       (4:3)
    montaggio-flange.*   montaggio delle flange     -> public/foto/officina/montaggio-flange.webp (4:3)
    prod-twistabile.*    flessibile twistabile      -> public/foto/studio/prod-twistabile.webp  (4:3)
    prod-twist.*         twist                      -> public/foto/studio/prod-twist.webp       (4:3)
Le foto prodotto (prod-*) vanno scattate su fondo grigio chiaro: dopo la correzione di luce passano da
scripts/studio-photos.py (stesso fondo e taglio 4:3 delle altre card, pezzo al ~74% del riquadro).

Esporta la versione desktop (2048 px la sede, 1600 px le altre) e telefono (<nome>_m.webp, 960 px) e un foglio
prima/dopo in <cartella>/_confronto.jpg. Il sito usa i file appena ci sono (PhotoSlot e src/data/studio-photos.ts):
basta fare commit e push. Next/Image genera comunque le misure giuste per telefono e desktop.
"""
import argparse
import glob
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARTELLA = os.path.join(os.path.dirname(SITO), "00_MATERIALE", "02_FOTO_OGGI_30-11")

# nome -> (cartella nel sito, rapporto larghezza/altezza, larghezza desktop)
SLOT = {
    "sede": ("public/foto/officina", 16 / 9, 2048),
    "cnc": ("public/foto/officina", 4 / 3, 1600),
    "collaudo": ("public/foto/officina", 4 / 3, 1600),
    "montaggio-flange": ("public/foto/officina", 4 / 3, 1600),
    "magazzino": ("public/foto/officina", 4 / 3, 1600),
    "prod-twistabile": ("public/foto/studio", 4 / 3, 1600),
    "prod-twist": ("public/foto/studio", 4 / 3, 1600),
}
MOBILE_W = 960
EXT = (".jpg", ".jpeg", ".png", ".tif", ".tiff", ".webp")


def bilancia_bianco(a):
    """Grey world moderato: porta la media dei toni medi verso il neutro (correzione massima ±12%)."""
    lum = a.mean(axis=2)
    m = (lum > 40) & (lum < 220)
    if m.sum() < 1000:
        return a
    medie = a[m].mean(axis=0)
    g = np.clip(medie.mean() / np.maximum(medie, 1), 0.88, 1.12)
    return np.clip(a * g, 0, 255)


def livelli(a):
    """Esposizione e contrasto (percentili 0,5-99,5), poi ombre più aperte e alte luci trattenute."""
    lum = a.mean(axis=2)
    lo, hi = np.percentile(lum, 0.5), np.percentile(lum, 99.5)
    if hi - lo < 30:
        return a
    a = np.clip((a - lo) * (251.0 / (hi - lo)) + 2, 0, 255) / 255.0
    med = float(np.median(a.mean(axis=2)))
    gamma = np.clip(np.log(0.46) / np.log(min(max(med, 0.05), 0.95)), 0.75, 1.35)
    a = a**gamma
    a = a + 0.08 * a * (1 - a) * (1 - a) - 0.05 * a * a * (1 - a)
    return np.clip(a * 255, 0, 255)


def taglia(im, ratio):
    W, H = im.size
    if W / H > ratio:
        nw = int(H * ratio)
        l = (W - nw) // 2
        return im.crop((l, 0, l + nw, H))
    nh = int(W / ratio)
    t = (H - nh) // 2
    return im.crop((0, t, W, t + nh))


def correggi(path, ruota=0.0):
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    if ruota:
        W, H = im.size
        im = im.rotate(ruota, resample=Image.BICUBIC, expand=False)
        k = abs(np.sin(np.radians(ruota)))
        dx, dy = int(H * k) + 2, int(W * k) + 2
        im = im.crop((dx, dy, W - dx, H - dy))
    a = livelli(bilancia_bianco(np.asarray(im).astype(np.float32)))
    out = Image.fromarray(a.astype(np.uint8))
    out = ImageEnhance.Color(out).enhance(1.04)
    out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=45, threshold=3))
    return im, out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cartella", default=CARTELLA)
    ap.add_argument("--ruota", action="append", default=[], help="nome=gradi, es. sede=-1.5")
    ap.add_argument("--prova", action="store_true", help="solo foglio di confronto")
    o = ap.parse_args()
    ruote = {k: float(v) for k, v in (r.split("=") for r in o.ruota)}
    studio_tmp = os.path.join(o.cartella, "_studio")
    coppie = []
    for f in sorted(glob.glob(os.path.join(o.cartella, "*"))):
        nome, ext = os.path.splitext(os.path.basename(f))
        nome = nome.lower()
        if nome not in SLOT or ext.lower() not in EXT:
            continue
        cart, ratio, w = SLOT[nome]
        prima, dopo = correggi(f, ruote.get(nome, 0.0))
        dopo_t = taglia(dopo, ratio)
        if not o.prova:
            dest = os.path.join(SITO, cart)
            os.makedirs(dest, exist_ok=True)
            if nome.startswith("prod-"):
                os.makedirs(studio_tmp, exist_ok=True)
                dopo.save(os.path.join(studio_tmp, nome + ".png"))
            else:
                dopo_t.resize((w, round(w / ratio)), Image.LANCZOS).save(os.path.join(dest, nome + ".webp"), "WEBP", quality=80, method=6)
                dopo_t.resize((MOBILE_W, round(MOBILE_W / ratio)), Image.LANCZOS).save(os.path.join(dest, nome + "_m.webp"), "WEBP", quality=78, method=6)
                print(f"{nome}: {cart}/{nome}.webp ({w} px) + {nome}_m.webp ({MOBILE_W} px)")
        coppie.append((nome, taglia(prima, ratio), dopo_t))
    if not coppie:
        print("Nessuna foto con i nomi previsti in", o.cartella)
        print("Nomi:", ", ".join(SLOT))
        return
    if not o.prova and glob.glob(os.path.join(studio_tmp, "*.png")):
        subprocess.run(
            [sys.executable, os.path.join(SITO, "scripts", "studio-photos.py"), studio_tmp, os.path.join(SITO, "public", "foto", "studio"), os.path.join(o.cartella, "_studio-anteprima.jpg")],
            check=True,
        )
    tw = 640
    righe = []
    for _, p, d in coppie:
        th = int(tw * p.size[1] / p.size[0])
        r = Image.new("RGB", (tw * 2 + 30, th + 10), (255, 255, 255))
        r.paste(p.resize((tw, th)), (5, 5))
        r.paste(d.resize((tw, th)), (tw + 25, 5))
        righe.append(r)
    foglio = Image.new("RGB", (tw * 2 + 30, sum(r.size[1] for r in righe)), (255, 255, 255))
    y = 0
    for r in righe:
        foglio.paste(r, (0, y))
        y += r.size[1]
    out = os.path.join(o.cartella, "_confronto.jpg")
    foglio.save(out, quality=85)
    print("Confronto prima (sinistra) / dopo (destra):", out)


if __name__ == "__main__":
    main()
