"""Estrae il logo Tecnolambro ORIGINALE (vettoriale) dal datasheet aziendale TFTG-R100-WR90-WG16.pdf.
Copia esatta dei tracciati e dei colori del PDF: nessun ridisegno, solo la rotazione di 90° (nel PDF è in verticale)."""
import fitz, sys
SRC, OUT = sys.argv[1], sys.argv[2]
p = fitz.open(SRC)[0]
box = fitz.Rect()
items = []
for dr in p.get_drawings():
    b = dr["rect"]
    if b.x1 < 100 and b.y0 > 500 and b.y1 < 770:
        box |= b; items.append(dr)
pad = 0.6
box = box + (-pad, -pad, pad, pad)
def col(c):
    return "none" if c is None else "#%02x%02x%02x" % tuple(round(v * 255) for v in c[:3])
f = lambda v: ("%.3f" % v).rstrip("0").rstrip(".")
paths = []
for dr in items:
    d = []
    cur = None
    for it in dr["items"]:
        k = it[0]
        if k == "l":
            a, b = it[1], it[2]
            if cur is None or (abs(cur.x - a.x) > 1e-3 or abs(cur.y - a.y) > 1e-3): d.append(f"M{f(a.x)} {f(a.y)}")
            d.append(f"L{f(b.x)} {f(b.y)}"); cur = b
        elif k == "c":
            a, c1, c2, b = it[1:5]
            if cur is None or (abs(cur.x - a.x) > 1e-3 or abs(cur.y - a.y) > 1e-3): d.append(f"M{f(a.x)} {f(a.y)}")
            d.append(f"C{f(c1.x)} {f(c1.y)} {f(c2.x)} {f(c2.y)} {f(b.x)} {f(b.y)}"); cur = b
        elif k == "re":
            r = it[1]; d.append(f"M{f(r.x0)} {f(r.y0)}H{f(r.x1)}V{f(r.y1)}H{f(r.x0)}Z"); cur = None
        elif k == "qu":
            q = it[1]; d.append(f"M{f(q.ul.x)} {f(q.ul.y)}L{f(q.ur.x)} {f(q.ur.y)}L{f(q.lr.x)} {f(q.lr.y)}L{f(q.ll.x)} {f(q.ll.y)}Z"); cur = None
    if dr.get("closePath"): d.append("Z")
    attrs = [f'd="{"".join(d)}"', f'fill="{col(dr.get("fill"))}"']
    if dr.get("fill") is not None and dr.get("even_odd"): attrs.append('fill-rule="evenodd"')
    if dr.get("fill_opacity") not in (None, 1): attrs.append(f'fill-opacity="{f(dr["fill_opacity"])}"')
    if dr.get("color") is not None and dr["type"] in ("s", "fs"):
        attrs += [f'stroke="{col(dr["color"])}"', f'stroke-width="{f(dr.get("width") or 1)}"']
        lj = dr.get("lineJoin"); lc = dr.get("lineCap")
        if lj is not None: attrs.append('stroke-linejoin="%s"' % ["miter", "round", "bevel"][int(lj)])
        if lc: attrs.append('stroke-linecap="%s"' % ["butt", "round", "square"][int(max(lc) if isinstance(lc,(list,tuple)) else lc)])
        if dr.get("stroke_opacity") not in (None, 1): attrs.append(f'stroke-opacity="{f(dr["stroke_opacity"])}"')
    paths.append("<path " + " ".join(attrs) + "/>")
W, H = box.height, box.width  # ruotato di 90°
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(W)} {f(H)}" width="{f(W*4)}" height="{f(H*4)}">'
       f'<title>Tecnolambro</title>'
       f'<!-- Logo originale Tecnolambro, tracciati copiati 1:1 dal datasheet aziendale TFTG-R100-WR90-WG16.pdf (ruotato di 90°). Non modificare. -->'
       f'<g transform="matrix(0 1 -1 0 {f(box.y1)} {f(-box.x0)})">'.replace("matrix(0 1 -1 0", "matrix(0 1 -1 0")
       + "".join(paths) + "</g></svg>")
open(OUT, "w", encoding="utf-8").write(svg)
print(len(items), "tracciati", f(W), "x", f(H), "pt", len(svg), "byte")
