"""
FOTO PRODOTTO, passo 2 di 3: studio fotografico in Blender (Cycles) per i modelli esportati dal sito.
Uso (Blender 5.3, senza finestra):
  blender -b --factory-startup -P scripts/foto-prodotti/studio.py -- [--solo curva-e,UBR-100] [--rifai] [--larghezza 1280] [--campioni 64] [--thread 6] [--smusso 4]
Legge  test-output/foto-prodotti/modelli/<id>.obj + elenco.json   (passo 1: scripts/foto-prodotti/esporta.mjs)
Scrive test-output/foto-prodotti/master/<id>.png + <id>.json      (passo 3: scripts/foto-prodotti/converti.mjs)

Lo studio: piano scuro appena riflettente (blu notte del sito), softbox grande dietro-alto (controluce freddo),
due strip laterali, due cartoncini bassi di schiarita e una luce dall'alto per l'ombra di contatto.
Nessuna immagine esterna: luci e ambiente sono costruiti qui. Il pezzo NON viene modificato: stessa
geometria del 3D del sito; lo smusso che dà il filo di luce sugli spigoli è solo nello shader (nodo Bevel).
La camera guarda il pezzo dalla stessa direzione della vista «3D» del sito (src/3d/motore.ts), stesso angolo
di campo: la foto e il 3D della card combaciano.
"""
import bpy
import json
import math
import os
import sys
import time
from mathutils import Vector, Matrix

try:
    import numpy as np
except Exception:  # numpy è sempre dentro Blender
    np = None

ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(nome, pred=None):
    if nome in ARGV:
        i = ARGV.index(nome)
        return ARGV[i + 1] if i + 1 < len(ARGV) else pred
    return pred


ROOT = os.getcwd()
# percorsi sempre assoluti: Blender, con un percorso relativo, salverebbe nella radice del disco
MODELLI = os.path.abspath(arg("--modelli", os.path.join(ROOT, "test-output", "foto-prodotti", "modelli")))
OUT = os.path.abspath(arg("--out", os.path.join(ROOT, "test-output", "foto-prodotti", "master")))
SOLO = [s.strip() for s in (arg("--solo", "") or "").split(",") if s.strip()]
RIFAI = "--rifai" in ARGV
LARGHEZZA = int(arg("--larghezza", "1280"))  # la taglia più grande pubblicata è 1280: di più non serve
ALTEZZA = LARGHEZZA * 3 // 4
CAMPIONI = int(arg("--campioni", "64"))
THREAD = int(arg("--thread", "6"))
SOGLIA = float(arg("--soglia", "0.03"))
SMUSSO = int(arg("--smusso", "4"))  # campioni del nodo Bevel (0 = senza smusso: più veloce, spigoli senza filo di luce)
ESPOSIZIONE = float(arg("--esposizione", "0"))
# forza delle luci (radianza dei pannelli; il faretto del piano è in watt per un pezzo di 10 cm di raggio)
F_FONDO = float(arg("--f-fondo", "2.7"))
F_ALTO = float(arg("--f-alto", "1.5"))
F_STRIP = float(arg("--f-strip", "5.0"))
F_FACCIA = float(arg("--f-faccia", "1.25"))
F_FIANCO = float(arg("--f-fianco", "0.45"))
F_LAMA = float(arg("--f-lama", "1.5"))  # lama di luce sulle facce piane, rispetto alla schiarita della faccia
F_PIANO = float(arg("--f-piano", "1.0"))
SALVA_BLEND = arg("--blend")  # per aprire lo studio a mano e ritoccarlo

# stessa vista «3D» del sito (src/3d/motore.ts: DIREZIONI.iso e FOV), nelle coordinate del visore (Y in alto)
DIR_SITO = Vector((0.74, 0.5, 0.9)).normalized()
FOV_V = math.radians(22)
RIEMPIMENTO = 0.80  # il pezzo occupa l'80% del lato più stretto del fotogramma
MM = 0.001

# colori del sito (PIANO-PREMIUM.md): blu notte / grafite
FONDO_SCURO = "#060b11"
FONDO_CHIARO = "#111c28"
# Taratura (AgX + «Medium High Contrast»): valori lineari di scena che A SCHERMO danno esattamente quei due colori.
# Il fondo lontano emette FONDO_SCURO_LIN; il faretto del piano aggiunge quel che manca per arrivare a
# FONDO_CHIARO_LIN al centro dell'alone. Così il fondo resta dentro la palette del sito, mai nero puro.
FONDO_SCURO_LIN = (0.00741, 0.01008, 0.01512)
FONDO_CHIARO_LIN = (0.01556, 0.02355, 0.03886)
K_PIANO = 0.0795  # radianza di un piano bianco al centro dell'alone con F_PIANO = 1 (misurata)


def lineare(hexa):
    h = hexa.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def da_sito(v):
    """visore (x, y in alto, z) in mm -> Blender (x, -z, y) in metri"""
    return Vector((v[0] * MM, -v[2] * MM, v[1] * MM))


def a_sito(v):
    """Blender (m) -> coordinate del visore (mm)"""
    return [round(v.x / MM, 3), round(v.z / MM, 3), round(-v.y / MM, 3)]


# ------------------------------------------------------------------ scena

def pulisci():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"
    c.samples = CAMPIONI
    c.use_adaptive_sampling = True
    c.adaptive_threshold = SOGLIA
    c.adaptive_min_samples = 16
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    c.max_bounces = 6
    c.diffuse_bounces = 2
    c.glossy_bounces = 5
    c.transmission_bounces = 0
    c.volume_bounces = 0
    c.transparent_max_bounces = 2
    c.caustics_reflective = False
    c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    c.filter_width = 1.5
    s.render.threads_mode = "FIXED"
    s.render.threads = THREAD
    s.render.resolution_x = LARGHEZZA
    s.render.resolution_y = ALTEZZA
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGB"
    s.render.image_settings.color_depth = "16"
    s.render.image_settings.compression = 30
    s.render.dither_intensity = 1.0
    s.render.use_persistent_data = False
    s.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast", "None"):
        try:
            s.view_settings.look = look
            break
        except Exception:
            continue
    s.view_settings.exposure = ESPOSIZIONE
    s.view_settings.gamma = 1
    # mondo: buio quasi totale, appena un velo blu (il resto lo fanno i pannelli)
    w = bpy.data.worlds.new("Studio")
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (*FONDO_SCURO_LIN, 1)
    bg.inputs[1].default_value = 1.0
    s.world = w
    return s


def collezione(nome):
    col = bpy.data.collections.new(nome)
    bpy.context.scene.collection.children.link(col)
    return col


def materiale_metallo(nome, zona, raggio_smusso):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes.get("Principled BSDF")
    col = lineare(zona["colore"])
    p.inputs["Base Color"].default_value = (*col, 1)
    metallo = float(zona.get("metallo", 1))
    p.inputs["Metallic"].default_value = metallo
    # nel visore le superfici sono più opache (luce d'ambiente sfocata): in foto il metallo lavorato è più lucido
    ruvido = float(zona.get("ruvido", 0.35))
    p.inputs["Roughness"].default_value = max(0.14, ruvido * 0.72) if metallo > 0.5 else ruvido
    # finissima variazione di lucidatura: toglie l'aspetto «plastica perfetta»
    if metallo > 0.5:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        rumore = nt.nodes.new("ShaderNodeTexNoise")
        rumore.inputs["Scale"].default_value = 180
        rumore.inputs["Detail"].default_value = 3
        scala = nt.nodes.new("ShaderNodeMapRange")
        scala.inputs["From Min"].default_value = 0.3
        scala.inputs["From Max"].default_value = 0.7
        base = p.inputs["Roughness"].default_value
        scala.inputs["To Min"].default_value = base - 0.02
        scala.inputs["To Max"].default_value = base + 0.02
        nt.links.new(tc.outputs["Object"], rumore.inputs["Vector"])
        nt.links.new(rumore.outputs[0], scala.inputs["Value"])
        nt.links.new(scala.outputs[0], p.inputs["Roughness"])
    # smusso solo nello shader: filo di luce sugli spigoli, geometria invariata
    if SMUSSO > 0:
        bev = nt.nodes.new("ShaderNodeBevel")
        bev.samples = SMUSSO
        bev.inputs["Radius"].default_value = raggio_smusso
        nt.links.new(bev.outputs["Normal"], p.inputs["Normal"])
    return m


def leggi_obj(percorso):
    """OBJ scritto da esporta.mjs: triangoli non indicizzati, una normale per vertice, materiali = zone."""
    vs, ns, facce, mat = [], [], [], []
    zone = []
    corrente = 0
    with open(percorso, "r", encoding="utf8") as f:
        for riga in f:
            t = riga[:2]
            if t == "v ":
                a = riga.split()
                vs.append((float(a[1]), float(a[2]), float(a[3])))
            elif t == "vn":
                a = riga.split()
                ns.append((float(a[1]), float(a[2]), float(a[3])))
            elif t == "f ":
                a = riga.split()
                facce.append((int(a[1].split("/")[0]) - 1, int(a[2].split("/")[0]) - 1, int(a[3].split("/")[0]) - 1))
                mat.append(corrente)
            elif t == "us":
                nome = riga.split()[1]
                if nome not in zone:
                    zone.append(nome)
                corrente = zone.index(nome)
    return vs, ns, facce, mat, zone


def crea_pezzo(voce, col):
    vs, ns, facce, mat, zone = leggi_obj(os.path.join(MODELLI, voce["file"] + ".obj"))
    co = np.array(vs, dtype=np.float64)
    no = np.array(ns, dtype=np.float64)
    # visore (x, y, z) mm -> Blender (x, -z, y) m
    P = np.stack([co[:, 0], -co[:, 2], co[:, 1]], axis=1) * MM
    N = np.stack([no[:, 0], -no[:, 2], no[:, 1]], axis=1)
    F = np.array(facce, dtype=np.int32)
    me = bpy.data.meshes.new(voce["file"])
    me.vertices.add(len(P))
    me.vertices.foreach_set("co", P.ravel())
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, 3, dtype=np.int32))
    me.polygons.foreach_set("material_index", np.array(mat, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(F), dtype=bool))
    me.update(calc_edges=True)
    me.normals_split_custom_set([tuple(x) for x in N[F.ravel()]])
    ingombro = P.max(axis=0) - P.min(axis=0)
    # smusso proporzionato al pezzo: 0,25 mm sulle flange piccole, fino a 0,6 mm sui pezzi grandi
    raggio = min(0.0006, max(0.00025, float(np.linalg.norm(ingombro)) * 0.004))
    for z in zone:
        me.materials.append(materiale_metallo(f"{voce['file']}-{z}", voce["zone"].get(z, voce["zone"]["esterno"]), raggio))
    ob = bpy.data.objects.new("Pezzo", me)
    col.objects.link(ob)
    return ob, P


def pannello(nome, centro, verso, larghezza, altezza, colore, forza, col, morbido=0.55, ricevitori=None):
    """Softbox: piano che emette, più luminoso al centro (bordi sfumati), invisibile alla camera."""
    me = bpy.data.meshes.new(nome)
    w, h = larghezza / 2, altezza / 2
    me.from_pydata([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name="UV")
    for i, uv in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        me.uv_layers[0].data[i].uv = uv
    ob = bpy.data.objects.new(nome, me)
    col.objects.link(ob)
    z = (Vector(verso) - Vector(centro)).normalized()
    su = Vector((0, 0, 1)) if abs(z.z) < 0.95 else Vector((0, 1, 0))
    x = su.cross(z).normalized()
    y = z.cross(x).normalized()
    ob.matrix_world = Matrix(((x.x, y.x, z.x, centro[0]), (x.y, y.y, z.y, centro[1]), (x.z, y.z, z.z, centro[2]), (0, 0, 0, 1)))
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*lineare(colore), 1)
    uv = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(uv.outputs["UV"], sep.inputs[0])

    def bordo(uscita):
        # 0 al bordo, 1 nella fascia centrale: 4u(1-u) elevato a `morbido`
        uno = nt.nodes.new("ShaderNodeMath")
        uno.operation = "SUBTRACT"
        uno.inputs[0].default_value = 1
        nt.links.new(uscita, uno.inputs[1])
        per = nt.nodes.new("ShaderNodeMath")
        per.operation = "MULTIPLY"
        nt.links.new(uscita, per.inputs[0])
        nt.links.new(uno.outputs[0], per.inputs[1])
        q = nt.nodes.new("ShaderNodeMath")
        q.operation = "MULTIPLY"
        q.inputs[1].default_value = 4
        nt.links.new(per.outputs[0], q.inputs[0])
        e = nt.nodes.new("ShaderNodeMath")
        e.operation = "POWER"
        e.inputs[1].default_value = morbido
        nt.links.new(q.outputs[0], e.inputs[0])
        return e.outputs[0]

    xy = nt.nodes.new("ShaderNodeMath")
    xy.operation = "MULTIPLY"
    nt.links.new(bordo(sep.outputs[0]), xy.inputs[0])
    nt.links.new(bordo(sep.outputs[1]), xy.inputs[1])
    f = nt.nodes.new("ShaderNodeMath")
    f.operation = "MULTIPLY"
    f.inputs[1].default_value = forza
    nt.links.new(xy.outputs[0], f.inputs[0])
    nt.links.new(f.outputs[0], em.inputs["Strength"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    me.materials.append(m)
    ob.visible_camera = False
    ob.visible_shadow = False
    if ricevitori is not None:
        try:
            ob.light_linking.receiver_collection = ricevitori
        except Exception:
            pass
    return ob


def crea_piano(z, centro, raggio, col):
    me = bpy.data.meshes.new("Piano")
    L = 60.0
    me.from_pydata([(-L, -L, 0), (L, -L, 0), (L, L, 0), (-L, L, 0)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new("Piano", me)
    ob.location = (centro.x, centro.y, z)
    col.objects.link(ob)
    m = bpy.data.materials.new("Piano")
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*[min(1.0, (a - b) / (K_PIANO * F_PIANO)) for a, b in zip(FONDO_CHIARO_LIN, FONDO_SCURO_LIN)], 1)
    p.inputs["Metallic"].default_value = 0
    p.inputs["Roughness"].default_value = 0.26
    p.inputs["IOR"].default_value = 1.5
    try:
        p.inputs["Specular IOR Level"].default_value = 0.4  # riflesso del pezzo appena accennato
    except Exception:
        pass
    # fondo mai nero puro: emissione minima del colore più scuro della palette
    try:
        p.inputs["Emission Color"].default_value = (*FONDO_SCURO_LIN, 1)
        p.inputs["Emission Strength"].default_value = 1.0
    except Exception:
        pass
    me.materials.append(m)
    # il metallo non «vede» il piano nei riflessi né ne è coperto: sotto ci sono i cartoncini di schiarita
    ob.visible_glossy = False
    ob.visible_shadow = False
    ob.visible_diffuse = False
    return ob


def inquadra(cam, P):
    """Camera nella direzione della vista 3D del sito; distanza e centro tali che il pezzo riempia il fotogramma."""
    c = Vector((DIR_SITO.x, -DIR_SITO.z, DIR_SITO.y)).normalized()
    f = -c
    r = f.cross(Vector((0, 0, 1))).normalized()
    u = r.cross(f).normalized()
    tan_v = math.tan(FOV_V / 2)
    tan_h = tan_v * LARGHEZZA / ALTEZZA
    mn, mx = P.min(axis=0), P.max(axis=0)
    T = Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2))
    d = float(np.linalg.norm(mx - mn)) * 3
    rn, un, fn = np.array(r), np.array(u), np.array(f)
    for _ in range(12):
        pos = np.array(T + c * d)
        rel = P - pos
        zc = rel @ fn
        x = (rel @ rn) / zc / tan_h
        y = (rel @ un) / zc / tan_v
        xm, ym = (x.max() + x.min()) / 2, (y.max() + y.min()) / 2
        xr, yr = (x.max() - x.min()) / 2, (y.max() - y.min()) / 2
        zmed = float(zc.mean())
        T = T + r * (xm * zmed * tan_h) + u * (ym * zmed * tan_v)
        d *= max(xr, yr) / RIEMPIMENTO
    # il pezzo sta appena sopra il centro: sotto resta posto per riflesso e ombra
    T = T - u * (0.035 * d * tan_v)
    cam.location = T + c * d
    cam.rotation_euler = (T - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.sensor_height = 24
    cam.data.lens = 12 / tan_v
    cam.data.clip_start = max(0.001, d / 200)
    cam.data.clip_end = d * 40
    return T, d, c


def studio(voce):
    s = pulisci()
    col_pezzo = collezione("Pezzo")
    col_piano = collezione("Fondo")
    col_luci = collezione("Luci")
    ob, P = crea_pezzo(voce, col_pezzo)
    mn, mx = P.min(axis=0), P.max(axis=0)
    C = Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2))
    R = float(np.linalg.norm(mx - mn)) / 2
    crea_piano(float(mn[2]), C, R, col_piano)

    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    s.collection.objects.link(cam)
    s.camera = cam
    T, d, c = inquadra(cam, P)

    # assi dello studio visti dalla camera: destra, profondità (via dalla camera), alto
    dx = Vector((-c.y, c.x, 0)).normalized()  # destra della camera, in piano
    av = Vector((-c.x, -c.y, 0)).normalized()  # verso il fondo
    su = Vector((0, 0, 1))

    def punto(destra, fondo, alto):
        return C + dx * (destra * R) + av * (fondo * R) + su * (alto * R)

    solo_pezzo = col_pezzo
    # Il metallo è uno specchio: ogni faccia piana mostra ciò che sta nella sua direzione di riflesso.
    # Tre toni, come in una foto da catalogo: sopra chiaro (softbox di fondo), faccia della flangia media
    # (cartoncino basso davanti), fianco in penombra (cartoncino basso dietro). Le strip danno i fili di luce.
    # 1) softbox grande dietro-alto: controluce freddo, accende i piani in alto
    pannello("Softbox fondo", punto(-0.5, 3.2, 1.5), C + su * (0.2 * R), 5.6 * R, 4.6 * R, "#eaf2ff", F_FONDO, col_luci, 0.9, solo_pezzo)
    # 2) softbox dall'alto: curve, ondulazioni e smussi
    pannello("Softbox alto", punto(-0.3, -0.4, 3.4), C, 3.4 * R, 2.8 * R, "#ffffff", F_ALTO, col_luci, 0.7, solo_pezzo)
    # 3) e 4) strip laterali strette: fili di luce sugli spigoli
    pannello("Strip sinistra", punto(-3.0, 0.2, 1.0), C + su * (0.2 * R), 0.5 * R, 3.6 * R, "#ffffff", F_STRIP, col_luci, 0.5, solo_pezzo)
    pannello("Strip destra", punto(3.0, 1.4, 0.9), C + su * (0.2 * R), 0.45 * R, 3.4 * R, "#fff1dc", F_STRIP * 0.6, col_luci, 0.5, solo_pezzo)
    # 5) e 6) cartoncini bassi di schiarita (sotto il livello del piano, che per il metallo non esiste),
    #    spostati rispetto al riflesso esatto: così sulle facce piane resta una sfumatura, non una tinta piatta
    riflesso_faccia = Vector((-c.x, c.y, -c.z))  # dove «guarda» la faccia della flangia A (normale -Y in Blender)
    riflesso_fianco = Vector((c.x, -c.y, -c.z))  # dove «guarda» il fianco destro (normale +X)
    pannello("Schiarita faccia", C + riflesso_faccia * (3.0 * R) + dx * (-0.9 * R) + su * (-0.2 * R), C, 5.6 * R, 4.8 * R, "#fff4e6", F_FACCIA, col_luci, 1.1, solo_pezzo)
    #    più una lama stretta davanti al cartoncino: la striscia chiara e morbida che fa «leggere» il metallo sulle facce piane
    pannello("Lama faccia", C + riflesso_faccia * (2.9 * R) + dx * (0.45 * R) + su * (0.5 * R), C, 0.8 * R, 5.0 * R, "#ffffff", F_FACCIA * F_LAMA, col_luci, 0.8, solo_pezzo)
    pannello("Schiarita fianco", C + riflesso_fianco * (3.0 * R) + su * (0.5 * R), C, 4.4 * R, 3.6 * R, "#dce8ff", F_FIANCO, col_luci, 1.0, solo_pezzo)

    # 7) faretto dall'alto solo per il piano: alone blu notte attorno al pezzo e ombra morbida di contatto
    ld = bpy.data.lights.new("Luce piano", "SPOT")
    ld.spot_size = math.radians(60)
    ld.spot_blend = 1.0
    ld.shadow_soft_size = 0.55 * R
    ld.energy = F_PIANO * (R / 0.1) ** 2
    ld.color = (1, 1, 1)  # il colore dell'alone sta nel materiale del piano (tarato)
    luce = bpy.data.objects.new("Luce piano", ld)
    bersaglio = Vector((C.x, C.y, float(mn[2]))) + av * (0.9 * R)
    luce.location = bersaglio + dx * (-0.45 * R) + av * (0.1 * R) + su * (5.6 * R)
    luce.rotation_euler = (bersaglio - luce.location).to_track_quat("-Z", "Y").to_euler()
    col_luci.objects.link(luce)
    try:
        luce.light_linking.receiver_collection = col_piano
        luce.light_linking.blocker_collection = col_pezzo
    except Exception:
        pass
    return s, cam, T, d, c, R, C


# ------------------------------------------------------------------ giro

def main():
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(MODELLI, "elenco.json"), "r", encoding="utf8") as f:
        elenco = json.load(f)
    if SOLO:
        elenco = [v for v in elenco if v["id"] in SOLO or v["file"] in SOLO]
    fatti, saltati, tempi = 0, 0, []
    for i, voce in enumerate(elenco):
        png = os.path.join(OUT, voce["file"] + ".png")
        if os.path.exists(png) and not RIFAI:
            saltati += 1
            continue
        t0 = time.time()
        try:
            s, cam, T, d, c, R, C = studio(voce)
            s.render.filepath = png
            t1 = time.time()
            if SALVA_BLEND:
                bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(SALVA_BLEND))
            bpy.ops.render.render(write_still=True)
            with open(os.path.join(OUT, voce["file"] + ".json"), "w", encoding="utf8") as f:
                json.dump({
                    "id": voce["id"], "file": voce["file"], "tipo": voce["tipo"], "famiglia": voce["famiglia"],
                    # camera nelle coordinate del visore 3D del sito (mm, Y in alto)
                    "camera": {"posizione": a_sito(cam.location), "bersaglio": a_sito(T), "fovVerticale": 22, "distanza": round(d / MM, 3)},
                    "larghezza": LARGHEZZA, "altezza": ALTEZZA, "secondi": round(time.time() - t0, 1),
                }, f)
            fatti += 1
            tempi.append(time.time() - t0)
            print(f"FOTO {i + 1}/{len(elenco)} {voce['file']} {time.time() - t0:.1f}s (scena {t1 - t0:.1f}s)", flush=True)
        except Exception as e:  # una voce che non riesce non ferma le altre
            print(f"ERRORE {voce['file']}: {e}", flush=True)
    media = sum(tempi) / len(tempi) if tempi else 0
    print(f"foto-prodotti · studio: {fatti} fatte, {saltati} già presenti, media {media:.1f} s l'una ({THREAD} thread, CPU)", flush=True)


main()
