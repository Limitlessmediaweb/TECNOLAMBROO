"""Contact sheet delle schermate a pagina intera (22/12 sera): ogni pagina tagliata in colonne affiancate.
Uso: python scripts/contact-sheet-wow2.py <prefisso> <desktop|mobile> <uscita.jpg> pagina [pagina…]"""
import sys
from PIL import Image, ImageDraw

pref, vista, out, *pagine = sys.argv[1:]
D = "screenshots/22-12-sera"
COL_H = 2600 if vista == "desktop" else 2400
W = 520 if vista == "desktop" else 300
cols = []
for p in pagine:
    im = Image.open(f"{D}/{pref}-{p}-{vista}.jpg").convert("RGB")
    im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    for i, y in enumerate(range(0, im.height, COL_H)):
        cols.append((p if i == 0 else "", im.crop((0, y, W, min(y + COL_H, im.height)))))
G = 14
sheet = Image.new("RGB", (len(cols) * (W + G) + G, COL_H + 60), (20, 24, 30))
d = ImageDraw.Draw(sheet)
for i, (nome, c) in enumerate(cols):
    x = G + i * (W + G)
    sheet.paste(c, (x, 46))
    if nome:
        d.text((x, 14), f"{nome} · {vista} · {pref}", fill=(240, 163, 104))
sheet.save(out, quality=82)
print(out, sheet.size)
