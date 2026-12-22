"""
Foto vere per la home «wow» del 22/12/2026 (sezione «Dentro l'officina» e fascia fotografica) e, dalla sera,
per le pagine interne (/azienda, /prodotti, famiglie flessibili, /flange).
Solo camera oscura: ritaglio, curve, viraggio leggero uguale per tutte, vignettatura. Niente AI, niente ritocchi
al contenuto. Sorgenti in ..\\00_MATERIALE (non modificate). Uscita: public/foto/wow/*.webp (max ~300 KB).
Uso: python scripts/foto-wow-22-12.py
"""
import os
import numpy as np
from PIL import Image, ImageOps

M = os.path.join(os.path.dirname(__file__), "..", "..", "00_MATERIALE")
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "foto", "wow")
os.makedirs(OUT, exist_ok=True)

# nome uscita: (sorgente, proporzione L/A, larghezza, centro x, centro y, zoom, esposizione)
FOTO = {
    "pellicola": ("01_FOTO_ARCHIVIO_PAPA/Foto sito 2/Nuova cartella/IMG_1862.JPG", 16 / 9, 2400, 0.5, 0.36, 1.0, 0.92),
    "pellicola-m": ("01_FOTO_ARCHIVIO_PAPA/Foto sito 2/Nuova cartella/IMG_1862.JPG", 4 / 5, 1200, 0.34, 0.36, 1.0, 0.92),
    "officina-1-materiale": ("FOTO-NUOVE-18-12/guide-ottone.jpg", 4 / 5, 1200, 0.5, 0.56, 1.0, 1.0),
    "officina-2-fresatura": ("01_FOTO_ARCHIVIO_PAPA/ULTIME 2022/20211118_170604.jpg", 4 / 5, 1200, 0.5, 0.42, 1.0, 0.95),
    "officina-3-formatura": ("02_FOTO_OGGI_21-11/reparti_macchine/IMG_8191_macchine_tecnoflex.jpg", 4 / 5, 1200, 0.5, 0.62, 1.0, 1.0),
    "officina-4-saldatura": ("FOTO-NUOVE-18-12/saldatura-banchi-1.jpg", 4 / 5, 1200, 0.5, 0.55, 1.0, 1.06),
    "officina-5-collaudo": ("FOTO-NUOVE-18-12/collaudo-banco-largo.jpg", 4 / 5, 1200, 0.5, 0.5, 1.0, 0.97),
    "dettaglio-flessibili": ("01_FOTO_ARCHIVIO_PAPA/ULTIME 2022/20221117_083707.jpg", 4 / 5, 1200, 0.5, 0.42, 1.0, 1.0),
    "officina-6-imballo": ("FOTO-NUOVE-18-12/pezzi-carrello.jpg", 4 / 5, 1200, 0.5, 0.6, 1.0, 1.0),
    # 22/12 sera: pagine interne (/azienda, /prodotti, famiglie flessibili, /flange). Stesso sviluppo.
    "azienda-sede": ("FOTO-NUOVE-18-12/sede-frontale.jpg", 16 / 9, 2400, 0.5, 0.42, 1.0, 0.9),
    "azienda-sede-m": ("FOTO-NUOVE-18-12/sede-frontale.jpg", 4 / 5, 1200, 0.42, 0.5, 1.0, 0.9),
    "prodotti-rigidi": ("01_FOTO_ARCHIVIO_PAPA/Foto sito 2/IMG_2084.JPG", 16 / 9, 2400, 0.5, 0.5, 1.0, 1.0),
    "prodotti-rigidi-m": ("01_FOTO_ARCHIVIO_PAPA/Foto sito 2/IMG_2084.JPG", 4 / 5, 1200, 0.48, 0.5, 1.0, 1.0),
    "famiglia-twistabile": ("01_FOTO_ARCHIVIO_PAPA/Foto sito 2/IMG_2060.JPG", 4 / 3, 1600, 0.5, 0.5, 1.0, 0.86),
    "famiglia-seamless": ("01_FOTO_ARCHIVIO_PAPA/Foto sito 2/Nuova cartella/IMG_1850.JPG", 4 / 3, 1600, 0.5, 0.55, 1.15, 0.95),
    "flange-ottone": ("01_FOTO_ARCHIVIO_PAPA/Foto sito 2/IMG_1943.JPG", 4 / 3, 1600, 0.56, 0.5, 1.0, 1.0),
}


def ritaglia(im, prop, cx, cy, zoom):
    w, h = im.size
    cw, ch = (w, w / prop) if w / h < prop else (h * prop, h)
    cw, ch = cw / zoom, ch / zoom
    x0 = min(max(cx * w - cw / 2, 0), w - cw)
    y0 = min(max(cy * h - ch / 2, 0), h - ch)
    return im.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch)))


def sviluppa(im, esposizione):
    a = np.asarray(im).astype(np.float32) / 255.0
    # livelli: 0,5° e 99,5° percentile (uguale sui tre canali: non cambia i colori)
    lo, hi = np.percentile(a, 0.5), np.percentile(a, 99.5)
    a = np.clip((a - lo) / max(hi - lo, 1e-3), 0, 1) * esposizione
    a = np.clip(a, 0, 1)
    # curva a S leggera (sempre crescente)
    a = a + 0.22 * (a - 0.5) * a * (1 - a) * 4 * 0.5
    lum = (a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722)[..., None]
    # saturazione 0,88: le foto vengono da tre macchine diverse, così stanno insieme
    a = lum + (a - lum) * 0.88
    # viraggio: ombre verso il blu notte del sito, luci appena calde (rame)
    ombre = np.array([0.90, 0.98, 1.10], dtype=np.float32)
    luci = np.array([1.035, 1.0, 0.95], dtype=np.float32)
    a = a * (ombre * (1 - lum) ** 2 + luci * lum**2 + (1 - (1 - lum) ** 2 - lum**2))
    # vignettatura leggera
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    r = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2) / np.sqrt(2)
    a = a * (1 - 0.30 * np.clip(r, 0, 1) ** 2.2)[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))


for nome, (src, prop, larg, cx, cy, zoom, esp) in FOTO.items():
    im = ImageOps.exif_transpose(Image.open(os.path.join(M, src))).convert("RGB")
    im = ritaglia(im, prop, cx, cy, zoom)
    im = im.resize((larg, round(larg / prop)), Image.LANCZOS)
    im = sviluppa(im, esp)
    dest = os.path.join(OUT, nome + ".webp")
    q = 80
    while True:
        im.save(dest, "WEBP", quality=q, method=6)
        if os.path.getsize(dest) <= 300_000 or q <= 60:
            break
        q -= 4
    print(f"{nome}.webp {im.size[0]}x{im.size[1]} q{q} {os.path.getsize(dest) // 1024} KB")
