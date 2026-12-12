"""Product models for the Sorrel catalogue.

Each builder receives a variant key and returns (objects, options) where
options may tweak the camera framing. Units are decimetres.
"""
import math
import os

from PIL import Image, ImageDraw, ImageFont

import lib as L


def hexlin(h):
    h = h.lstrip("#")
    return tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4))


GLAZE = {
    "chalk": hexlin("#E7E1D5"),
    "sand": hexlin("#CDB794"),
    "moss": hexlin("#7A8160"),
    "sage": hexlin("#A2AC93"),
    "charcoal": hexlin("#3A3835"),
    "terracotta": hexlin("#B0603C"),
    "clay": hexlin("#A56A4A"),
    "oat": hexlin("#DCCDB3"),
    "slate": hexlin("#5C6266"),
    "ivory": hexlin("#EEE6D4"),
}

OAK = (hexlin("#C9A67A"), hexlin("#9C7650"))
WALNUT = (hexlin("#7A5236"), hexlin("#3E2617"))
ASH = (hexlin("#D8C3A0"), hexlin("#B49A74"))
SMOKED = (hexlin("#6F5A45"), hexlin("#3B2D21"))
BRASS = hexlin("#C9A15E")
BLACK = hexlin("#1D1C1B")

LABEL_DIR = os.path.join(os.path.dirname(__file__), "labels")
FONT_SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
FONT_SANS = "/usr/share/fonts/opentype/inter/Inter-Medium.otf"


def make_label(name, title, subtitle, foot, bg="#EDE8DD", ink="#25231F", w=1400, h=600):
    os.makedirs(LABEL_DIR, exist_ok=True)
    path = os.path.join(LABEL_DIR, f"{name}.png")
    img = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(img)
    serif = ImageFont.truetype(FONT_SERIF, 120)
    sans = ImageFont.truetype(FONT_SANS, 46)
    small = ImageFont.truetype(FONT_SANS, 34)
    cx = w // 2
    d.text((cx, 120), "SORREL", font=sans, fill=ink, anchor="mm")
    d.line((cx - 60, 175, cx + 60, 175), fill=ink, width=3)
    d.text((cx, 300), title, font=serif, fill=ink, anchor="mm")
    d.text((cx, 420), subtitle, font=small, fill=ink, anchor="mm")
    d.text((cx, 510), foot, font=small, fill=ink, anchor="mm")
    img.save(path)
    return path


# ----------------------------------------------------------------- ceramics

def alma_vase(v):
    outer = [(0, 0), (0.55, 0), (0.62, 0.06), (0.86, 0.6), (0.9, 1.0), (0.72, 1.55), (0.36, 1.95), (0.29, 2.2), (0.33, 2.38)]
    ob = L.lathe("vase", L.vessel_profile(outer, 0.06))
    L.assign(ob, L.glaze(GLAZE[v], rough=0.4, ripple=0.05))
    return [ob], {}


def orbit_bud_vase(v):
    outer = [(0, 0), (0.22, 0), (0.36, 0.08), (0.47, 0.35), (0.42, 0.62), (0.2, 0.8), (0.1, 0.88), (0.095, 1.05), (0.12, 1.12)]
    ob = L.lathe("bud", L.vessel_profile(outer, 0.035))
    mat = L.matte_clay(GLAZE[v], rough=0.7, grain=0.15) if v == "terracotta" else L.glaze(GLAZE[v], rough=0.62, coat=0.05, ripple=0.04)
    L.assign(ob, mat)
    # a single dried stem
    stem = L.tube3d("stem", [(0, 0, 0.3), (0.02, 0, 1.0), (0.06, 0.01, 1.8), (0.16, 0.02, 2.45)], 0.008, L.matte_clay(hexlin("#8A7350"), 0.8, 0.05))
    heads = []
    for i, (x, z) in enumerate([(0.16, 2.45), (0.1, 2.2), (0.2, 2.25)]):
        s = L.sphere(f"seed{i}", 0.045, (x, 0.02, z), 16, 8)
        L.assign(s, L.matte_clay(hexlin("#9C8458"), 0.9, 0.4))
        heads.append(s)
    br = L.tube3d("br1", [(0.04, 0.01, 1.6), (0.08, 0.01, 1.95), (0.1, 0.02, 2.2)], 0.005, stem.data.materials[0])
    br2 = L.tube3d("br2", [(0.07, 0.01, 1.9), (0.14, 0.02, 2.1), (0.2, 0.02, 2.25)], 0.005, stem.data.materials[0])
    return [ob, stem, br, br2] + heads, {"frame": [ob, stem]}


def ridge_vase(v):
    outer = [(0, 0), (0.5, 0), (0.55, 0.05), (0.58, 0.4), (0.58, 1.6), (0.54, 1.9), (0.5, 2.0)]
    rm = lambda th, z: 1 + 0.03 * math.cos(22 * th) if z > 0.06 else 1
    ob = L.lathe("ridge", L.vessel_profile(outer, 0.05), steps=264, rmod=rm)
    L.assign(ob, L.glaze(GLAZE[v], rough=0.55, coat=0.1, ripple=0.03))
    return [ob], {}


def tide_bowl(v):
    outer = [(0, 0), (0.6, 0), (0.62, 0.08), (0.75, 0.12), (1.3, 0.35), (1.7, 0.62), (1.85, 0.76)]
    ob = L.lathe("bowl", L.vessel_profile(outer, 0.07, base=0.16))
    L.assign(ob, L.glaze(GLAZE[v], rough=0.45, ripple=0.05, speckle=0.035 if v == "oat" else 0.02,
                         speck_color=hexlin("#4A3B2C") if v == "oat" else hexlin("#C9C2B6")))
    return [ob], {"front": {"elev": 22}, "angle": {"elev": 48}}


def daily_mug(v):
    outer = [(0, 0), (0.38, 0), (0.42, 0.04), (0.43, 0.5), (0.44, 0.9), (0.45, 0.98)]
    mat = L.glaze(GLAZE[v], rough=0.4, ripple=0.04, speckle=0.02, speck_color=hexlin("#3B3026"))
    objs = []
    for i, (x, y, rz) in enumerate([(-0.35, 0.55, -2.4), (0.45, -0.25, -0.5)]):
        body = L.lathe(f"mug{i}", L.vessel_profile(outer, 0.04))
        handle = L.tube_curve(f"handle{i}", [(0.40, 0.8), (0.6, 0.82), (0.72, 0.66), (0.68, 0.38), (0.42, 0.27)], 0.042, mat)
        L.assign(body, mat)
        L.place([body, handle], (x, y, 0), rz)
        objs += [body, handle]
    return objs, {"front": {"elev": 14}}


def stack_plates(v):
    prof = [(0, 0), (0.9, 0), (0.95, 0.03), (1.25, 0.1), (1.4, 0.17)]
    mat = L.glaze(GLAZE[v], rough=0.42, ripple=0.04, speckle=0.03 if v == "oat" else 0.02,
                  speck_color=hexlin("#4A3B2C") if v == "oat" else hexlin("#C9C2B6"))
    objs = []
    for i in range(4):
        p = L.lathe(f"plate{i}", L.vessel_profile(prof, 0.045, base=0.06))
        p.location = (0.015 * (i % 2), -0.01 * i, i * 0.085)
        L.assign(p, mat)
        objs.append(p)
    return objs, {"front": {"elev": 24, "fill": 0.72}, "angle": {"elev": 55, "fill": 0.72}}


def moon_jar(v):
    outer = [(0, 0), (0.7, 0), (0.8, 0.1), (1.35, 0.8), (1.45, 1.25), (1.3, 1.8), (0.8, 2.3), (0.62, 2.4), (0.6, 2.55), (0.64, 2.6)]
    ob = L.lathe("moon", L.vessel_profile(outer, 0.08))
    ob.rotation_euler = (0.02, -0.015, 0)
    L.assign(ob, L.glaze(GLAZE["ivory"], rough=0.3, ripple=0.09, variation=0.1, speckle=0.012, speck_color=hexlin("#8E7E68")))
    return [ob], {}


# ---------------------------------------------------------------- glassware

def water():
    return L.liquid(hexlin("#F4F8F8"))


def clear_carafe(v):
    tint = (1, 1, 1) if v == "clear" else hexlin("#8E8780")
    outer = [(0, 0), (0.55, 0), (0.6, 0.05), (0.62, 0.9), (0.55, 1.3), (0.32, 1.7), (0.27, 2.05), (0.3, 2.15)]
    body = L.lathe("carafe", L.vessel_profile(outer, 0.025, base=0.08))
    L.assign(body, L.glass(tint))
    w = L.lathe("water", [(0, 0.081), (0.565, 0.081), (0.585, 0.9), (0.58, 1.05), (0, 1.05)], smooth=False)
    L.assign(w, water())
    cup_outer = [(0, 0), (0.3, 0), (0.31, 0.02), (0.34, 0.5)]
    cup = L.lathe("cup", L.vessel_profile(cup_outer, 0.02, base=0.07))
    cup.rotation_euler = (math.pi, 0, 0)
    cup.location = (0, 0, 2.15 + 0.5 - 0.06)
    L.assign(cup, L.glass(tint))
    return [body, w, cup], {"frame": [body, cup]}


def lowball_tumblers(v):
    tint = {"clear": (1, 1, 1), "amber": hexlin("#D9963F"), "smoke": hexlin("#8A847D")}[v]
    outer = [(0, 0), (0.4, 0), (0.42, 0.02), (0.44, 0.9)]
    objs = []
    for i, (x, y) in enumerate([(-0.32, 0.45), (0.38, -0.2)]):
        t = L.lathe(f"tumbler{i}", L.vessel_profile(outer, 0.03, base=0.16, smooth=False))
        L.assign(t, L.glass(tint))
        t.location = (x, y, 0)
        objs.append(t)
    wtr = L.lathe("water", [(0, 0.161), (0.395, 0.161), (0.405, 0.45), (0, 0.45)], smooth=False)
    wtr.location = (0.38, -0.2, 0)
    L.assign(wtr, water())
    return objs + [wtr], {"front": {"elev": 14}}


def stem_wine_glasses(v):
    objs = []
    gl = L.glass((1, 1, 1))
    wine = L.liquid(hexlin("#6B1420"))
    for i, (x, y) in enumerate([(-0.4, 0.5), (0.42, -0.15)]):
        stem = L.lathe(f"stem{i}", [(0, 0), (0.4, 0), (0.41, 0.012), (0.35, 0.025), (0.08, 0.05), (0.035, 0.12), (0.03, 0.9), (0.05, 0.98), (0.0, 1.0)], smooth=False)
        bowl_outer = [(0, 0), (0.28, 0.06), (0.42, 0.32), (0.44, 0.62), (0.38, 0.98)]
        bowl = L.lathe(f"bowl{i}", L.vessel_profile(bowl_outer, 0.012, base=0.03))
        bowl.location = (0, 0, 0.97)
        L.assign(stem, gl)
        L.assign(bowl, gl)
        parts = [stem, bowl]
        if i == 1:
            liq = L.lathe("wine", L.catmull([(0, 0.035), (0.26, 0.075), (0.385, 0.3), (0.405, 0.36)], 8) + [(0, 0.36)], smooth=False)
            liq.location = (0, 0, 0.97)
            L.assign(liq, wine)
            parts.append(liq)
        L.place(parts, (x, y, 0))
        objs += parts
    return objs, {"front": {"elev": 10}}


def ripple_vase(v):
    tint = (1, 1, 1) if v == "clear" else hexlin("#9CC7A2")
    outer = [(0, 0), (0.45, 0), (0.47, 0.02), (0.5, 1.6)]
    rm = lambda th, z: 1 + 0.045 * math.sin(16 * th + z * 2.0)
    ob = L.lathe("ripple", L.vessel_profile(outer, 0.05, base=0.14, smooth=False), steps=256, rmod=rm)
    L.assign(ob, L.glass(tint))
    w = L.lathe("water", [(0, 0.141), (0.43, 0.141), (0.44, 0.95), (0, 0.95)], steps=256, rmod=rm, smooth=False)
    L.assign(w, water())
    stems = []
    green = L.matte_clay(hexlin("#5E6B3C"), 0.6, 0.05)
    for i, pts in enumerate([
        [(0.05, 0.0, 0.2), (0.1, 0.02, 1.4), (0.25, 0.0, 2.3), (0.5, -0.05, 2.9)],
        [(-0.05, 0.03, 0.2), (-0.1, 0.03, 1.5), (-0.3, 0.05, 2.4), (-0.55, 0.1, 2.7)],
    ]):
        stems.append(L.tube3d(f"branch{i}", pts, 0.012, green))
    leaves = []
    leaf_mat = L.matte_clay(hexlin("#6E7F45"), 0.55, 0.05)
    import random
    rnd = random.Random(4)
    for i in range(14):
        t = 0.45 + 0.55 * rnd.random()
        side = 1 if i % 2 else -1
        base = (0.1 + 0.4 * t * side, 0.02, 1.5 + 1.3 * t)
        lf = L.sphere(f"leaf{i}", 0.09, base, 16, 8)
        lf.scale = (1.6, 0.25, 0.7)
        lf.rotation_euler = (rnd.random() * 0.6, 0, rnd.random() * 3)
        L.assign(lf, leaf_mat)
        leaves.append(lf)
    return [ob, w] + stems + leaves, {"frame": [ob] + stems}


# ------------------------------------------------------------------ kitchen

def oil_cruet(v):
    outer = [(0, 0), (0.32, 0), (0.34, 0.02), (0.35, 1.0), (0.3, 1.2), (0.12, 1.45), (0.1, 1.75), (0.11, 1.8)]
    b = L.lathe("bottle", L.vessel_profile(outer, 0.02, base=0.07))
    L.assign(b, L.glass((1, 1, 1)))
    oil = L.lathe("oil", [(0, 0.071), (0.32, 0.071), (0.325, 0.95), (0, 0.95)], smooth=False)
    L.assign(oil, L.liquid(hexlin("#B59A1E"), 1.47))
    cork = L.cylinder("cork", 0.088, 0.3, (0, 0, 1.62), r2=0.1, bevel_w=0.015)
    L.assign(cork, L.matte_clay(hexlin("#B08B5E"), 0.9, 0.5))
    return [b, oil, cork], {}


def mortar_pestle(v):
    marble = L.stone(hexlin("#EDEBE6"), hexlin("#7E7A75"), 0.45) if v == "white" else L.stone(hexlin("#3F5A4B"), hexlin("#D9E0D4"), 0.6, scale=2)
    m = L.lathe("mortar", L.vessel_profile([(0, 0), (0.55, 0), (0.62, 0.05), (0.75, 0.4), (0.8, 0.85)], 0.16, base=0.3))
    L.assign(m, marble)
    p = L.lathe("pestle", L.catmull([(0, 0), (0.14, 0.02), (0.17, 0.15), (0.1, 0.6), (0.08, 1.1), (0.09, 1.2), (0, 1.25)], 8), smooth=False)
    p.location = (0.15, 0.1, 0.38)
    p.rotation_euler = (0.25, 0.55, 0.2)
    L.assign(p, marble)
    return [m, p], {"front": {"elev": 16}}


def oak_board(v):
    light, dark = OAK if v == "oak" else WALNUT
    mat = L.wood(light, dark, 0.5, scale=2.0, axis="X", stretch=10)
    board = L.rounded_rect("board", 3.6, 2.1, 0.16, 0.25)
    L.bevel(board, 0.04, 3)
    hole = L.cylinder("hole", 0.16, 1.0, (1.45, 0, -0.4), segments=48)
    bo = board.modifiers.new("hole", "BOOLEAN")
    bo.object = hole
    bo.operation = "DIFFERENCE"
    hole.hide_render = True
    hole.hide_viewport = True
    L.assign(board, mat)
    board.rotation_euler = (0, 0, math.radians(-18))
    return [board], {"front": {"elev": 34, "fill": 0.8}, "angle": {"elev": 60, "azim": 20, "fill": 0.8}}


def stoneware_pitcher(v):
    outer = [(0, 0), (0.5, 0), (0.55, 0.05), (0.6, 0.6), (0.55, 1.2), (0.45, 1.55), (0.5, 1.75)]

    def rm(th, z):
        d = math.cos(th - math.pi)
        w = max(0.0, d) ** 8
        k = min(1.0, max(0.0, (z - 1.35) / 0.4)) ** 2
        return 1 + 0.45 * w * k

    body = L.lathe("pitcher", L.vessel_profile(outer, 0.05), steps=160, rmod=rm)
    mat = L.glaze(GLAZE[v], rough=0.45, ripple=0.05, speckle=0.02, speck_color=hexlin("#3B3026"))
    L.assign(body, mat)
    handle = L.tube_curve("handle", [(0.5, 1.5), (0.82, 1.48), (0.92, 1.1), (0.78, 0.6), (0.58, 0.45)], 0.055, mat)
    L.place([body, handle], rot_z=math.radians(-35))
    return [body, handle], {}


def salt_cellar(v):
    marble = L.stone(hexlin("#EDEBE6"), hexlin("#86817A"), 0.4)
    bowl = L.lathe("cellar", L.vessel_profile([(0, 0), (0.35, 0), (0.38, 0.03), (0.42, 0.35)], 0.05, base=0.1))
    L.assign(bowl, marble)
    lid = L.lathe("lid", L.catmull([(0, 0), (0.43, 0), (0.44, 0.06), (0.16, 0.085), (0.07, 0.13), (0.08, 0.2), (0, 0.22)], 6), smooth=False)
    lid.location = (0.18, -0.1, 0.36)
    lid.rotation_euler = (0.08, -0.12, 0)
    L.assign(lid, L.wood(*OAK, 0.45, scale=3, axis="X"))
    salt = L.lathe("salt", [(0, 0.1), (0.35, 0.1), (0.36, 0.28), (0.2, 0.3), (0, 0.31)], smooth=False)
    L.assign(salt, L.matte_clay((0.95, 0.95, 0.94), 0.6, 0.9))
    lid.location = (0.82, 0.5, 0.0)
    lid.rotation_euler = (0, 0, 0)
    return [bowl, lid, salt], {"front": {"elev": 22}}


def pour_over(v):
    mat = L.glaze(GLAZE[v], rough=0.4, ripple=0.03)
    rm = lambda th, z: 1 + (0.03 * math.cos(18 * th) if z > 0.1 else 0)
    dr = L.lathe("dripper", L.vessel_profile([(0, 0), (0.2, 0), (0.22, 0.05), (0.55, 0.6), (0.64, 0.72)], 0.05, base=0.06), steps=216, rmod=rm)
    dr.location = (0, 0, 1.28)
    L.assign(dr, mat)
    flange = L.cylinder("flange", 0.46, 0.04, (0, 0, 1.25), bevel_w=0.01)
    L.assign(flange, mat)
    carafe = L.lathe("carafe", L.vessel_profile([(0, 0), (0.5, 0), (0.55, 0.4), (0.5, 0.9), (0.3, 1.1), (0.3, 1.25)], 0.02, base=0.05))
    L.assign(carafe, L.glass((1, 1, 1)))
    coffee = L.lathe("coffee", [(0, 0.051), (0.49, 0.051), (0.53, 0.4), (0.52, 0.48), (0, 0.48)], smooth=False)
    L.assign(coffee, L.liquid(hexlin("#3A1E0E"), 1.34))
    return [dr, flange, carafe, coffee], {}


# ------------------------------------------------------------- home fragrance

def fig_cedar_candle(v):
    outer = [(0, 0), (0.45, 0), (0.47, 0.03), (0.48, 1.0)]
    jar = L.lathe("jar", L.vessel_profile(outer, 0.04, base=0.1, smooth=False))
    L.assign(jar, L.glass(hexlin("#B5722C")))
    w = L.lathe("wax", [(0, 0.1), (0.435, 0.1), (0.437, 0.78), (0.3, 0.775), (0, 0.765)], smooth=False)
    L.assign(w, L.wax(hexlin("#EFE6D3")))
    wick = L.tube3d("wick", [(0, 0, 0.75), (0.005, 0, 0.86), (0.02, 0, 0.9)], 0.012, L.painted(BLACK, 0.9))
    lbl = L.label_band("label", 0.487, 0.32, 0.38, make_label("fig", "Fig & Cedar", "SCENTED CANDLE", "200 g · 50 h"), arc_deg=120)
    return [jar, w, wick, lbl], {"detail": {"focus_frac": (0.5, 0.5, 0.55)}}


def sea_salt_candle(v):
    outer = [(0, 0), (0.48, 0), (0.52, 0.05), (0.53, 0.85), (0.52, 0.95)]
    jar = L.lathe("jar", L.vessel_profile(outer, 0.05, base=0.1))
    L.assign(jar, L.matte_clay(GLAZE["chalk"], 0.8, 0.12))
    w = L.lathe("wax", [(0, 0.1), (0.47, 0.1), (0.475, 0.82), (0.3, 0.815), (0, 0.805)], smooth=False)
    L.assign(w, L.wax(hexlin("#F1ECE2")))
    wick = L.tube3d("wick", [(0, 0, 0.79), (0.005, 0, 0.9), (0.02, 0, 0.94)], 0.012, L.painted(BLACK, 0.9))
    lbl = L.label_band("label", 0.535, 0.28, 0.36, make_label("seasalt", "Sea Salt", "& VETIVER", "320 g · 70 h", bg="#E4E6E1"), arc_deg=110)
    lid = L.lathe("lid", L.catmull([(0, 0), (0.53, 0), (0.54, 0.05), (0.5, 0.08), (0, 0.09)], 4), smooth=False)
    lid.rotation_euler = (math.radians(78), 0, math.radians(15))
    lid.location = (0.85, 0.55, 0.52)
    L.assign(lid, L.wood(*OAK, 0.5, scale=3))
    return [jar, w, wick, lbl, lid], {"frame": [jar, lid]}


def reed_diffuser(v):
    tint = hexlin("#B5722C") if v == "amber" else (1, 1, 1)
    outer = [(0, 0), (0.35, 0), (0.38, 0.03), (0.4, 0.7), (0.3, 0.95), (0.12, 1.05), (0.1, 1.2), (0.11, 1.24)]
    b = L.lathe("bottle", L.vessel_profile(outer, 0.025, base=0.08))
    L.assign(b, L.glass(tint))
    liq = L.lathe("liq", [(0, 0.081), (0.37, 0.081), (0.377, 0.55), (0, 0.55)], smooth=False)
    L.assign(liq, L.liquid(hexlin("#E9D9A6"), 1.4))
    reeds = []
    rmat = L.painted(hexlin("#2A2622"), 0.8)
    import random
    rnd = random.Random(7)
    for i in range(8):
        a = 2 * math.pi * i / 8 + rnd.random() * 0.3
        tilt = 0.12 + rnd.random() * 0.22
        top = (math.cos(a) * 3.0 * tilt, math.sin(a) * 3.0 * tilt * 0.6, 0.2 + 3.0)
        reeds.append(L.tube3d(f"reed{i}", [(math.cos(a) * 0.03, math.sin(a) * 0.03, 0.2), top], 0.016, rmat, 3))
    lbl = L.label_band("label", 0.405, 0.18, 0.3, make_label("vetiver", "Vetiver", "REED DIFFUSER", "200 ml"), arc_deg=100)
    return [b, liq, lbl] + reeds, {}


def incense_holder(v):
    mat = L.glaze(GLAZE[v], rough=0.55, ripple=0.04)
    d = L.lathe("dish", L.vessel_profile([(0, 0), (0.45, 0), (0.5, 0.04), (0.55, 0.13)], 0.04, base=0.06))
    L.assign(d, mat)
    knob = L.lathe("knob", L.catmull([(0, 0.05), (0.07, 0.05), (0.075, 0.14), (0.04, 0.18), (0, 0.18)], 4), smooth=False)
    L.assign(knob, mat)
    stick = L.tube3d("stick", [(0, 0, 0.12), (0.55, 0.1, 1.35)], 0.011, L.matte_clay(hexlin("#5A3A27"), 0.9, 0.3))
    tip = L.tube3d("tip", [(0.55, 0.1, 1.35), (0.58, 0.105, 1.42)], 0.012, L.emission((1, 0.35, 0.1), 3))
    ash = L.sphere("ash", 0.03, (0.3, -0.05, 0.075), 12, 6)
    ash.scale = (1.4, 1, 0.4)
    L.assign(ash, L.matte_clay((0.5, 0.48, 0.46), 0.95, 0.5))
    return [d, knob, stick, tip, ash], {"front": {"elev": 20}}


# ----------------------------------------------------------------- lighting

def lamp_glow(loc, energy, radius=0.12):
    import bpy
    lt = bpy.data.lights.new("bulb", "POINT")
    lt.energy = energy
    lt.shadow_soft_size = radius
    lt.color = (1.0, 0.78, 0.52)
    o = L.link(bpy.data.objects.new("bulb", lt))
    o.location = loc
    return o


def halo_lamp(v):
    base_mat = L.glaze(GLAZE[v], rough=0.35, ripple=0.04)
    base = L.lathe("base", L.catmull([(0, 0), (0.35, 0), (0.6, 0.15), (0.9, 0.7), (0.78, 1.35), (0.3, 1.72), (0.15, 1.82), (0, 1.83)], 10), smooth=False)
    L.assign(base, base_mat)
    neck = L.cylinder("neck", 0.05, 0.75, (0, 0, 1.8))
    L.assign(neck, L.metal(BRASS, 0.3))
    shade = L.lathe("shade", [(1.1, 2.2), (0.88, 3.55), (0.9, 3.55), (1.12, 2.2)], steps=160, smooth=True)
    _close_loop(shade)
    L.assign(shade, L.fabric(hexlin("#E3D7C1"), 0.55))
    bulb = L.sphere("bulbmesh", 0.16, (0, 0, 2.75), 24, 12)
    L.assign(bulb, L.emission((1, 0.85, 0.65), 6))
    glow = lamp_glow((0, 0, 2.8), 70 * 1.0, 0.18)
    return [base, neck, shade, bulb, glow], {"frame": [base, shade]}


def _close_loop(ob):
    """Bridge the first and last rings of a lathed closed profile."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    boundary = [e for e in bm.edges if e.is_boundary]
    if boundary:
        bmesh.ops.bridge_loops(bm, edges=boundary)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def dome_pendant(v):
    outer = L.vessel_profile([(0, 0), (0.25, 0.01), (0.7, 0.18), (1.05, 0.6), (1.2, 1.05)], 0.025, base=0.03)
    dome = L.lathe("dome", outer)
    dome.rotation_euler = (math.pi, 0, 0)
    dome.location = (0, 0, 3.2)
    shell = L.metal(BRASS, 0.28) if v == "brass" else L.painted(hexlin("#1E1D1C"), 0.55)
    L.assign(dome, shell)
    cap = L.cylinder("cap", 0.14, 0.22, (0, 0, 3.15), bevel_w=0.02)
    L.assign(cap, shell)
    cord = L.tube3d("cord", [(0, 0, 3.35), (0, 0, 12)], 0.022, L.painted(hexlin("#141414"), 0.6))
    bulb = L.sphere("bulb", 0.26, (0, 0, 2.55), 32, 16)
    L.assign(bulb, L.emission((1, 0.82, 0.6), 9))
    glow = lamp_glow((0, 0, 2.5), 90, 0.25)
    return [dome, cap, cord, bulb, glow], {"frame": [dome, cap, bulb], "front": {"elev": -6}, "angle": {"elev": -16, "azim": 20}}


def mushroom_lamp(v):
    col = hexlin("#F3EEE6") if v == "opal" else hexlin("#C27A2C")
    base = L.lathe("base", L.catmull([(0, 0), (0.55, 0), (0.58, 0.04), (0.55, 0.12), (0.16, 0.22), (0.12, 0.5), (0.12, 1.6), (0, 1.6)], 6), smooth=False)
    shade = L.lathe("shade", L.catmull([(0, 1.5), (0.95, 1.5), (1.02, 1.58), (0.96, 1.88), (0.72, 2.18), (0.32, 2.36), (0, 2.38)], 10), smooth=False)
    if v == "opal":
        L.assign(base, L.opal(col))
        L.assign(shade, L.opal(col, 2.2))
    else:
        m = L.glass(col)
        L.assign(base, m)
        L.assign(shade, L.opal(col, 2.0))
    glow = lamp_glow((0, 0, 1.3), 15, 0.1)
    return [base, shade, glow], {"frame": [base, shade]}


def pleat_lamp(v):
    base = L.cylinder("base", 0.55, 1.6, (0, 0, 0), r2=0.45, bevel_w=0.04)
    L.assign(base, L.wood(*OAK, 0.5, scale=2, axis="Z", stretch=6))
    stem = L.cylinder("stem", 0.05, 0.6, (0, 0, 1.6))
    L.assign(stem, L.metal(BRASS, 0.3))
    pleat = lambda th, z: 1 + 0.06 * abs(math.sin(20 * th))
    shade = L.lathe("shade", [(1.3, 2.0), (0.8, 3.3), (0.81, 3.3), (1.31, 2.0)], steps=400, rmod=pleat, smooth=False)
    _close_loop(shade)
    L.assign(shade, L.fabric(hexlin("#F1E9DA"), 0.6, 0.02))
    glow = lamp_glow((0, 0, 2.6), 80, 0.18)
    return [base, stem, shade, glow], {"frame": [base, stem, shade]}


# --------------------------------------------------------- objects/furniture

def _leg(name, top, bottom, r1, r2, mat):
    import bpy
    from mathutils import Vector
    t, b = Vector(top), Vector(bottom)
    d = t - b
    ob = L.cylinder(name, r2, d.length, (0, 0, 0), r2=r1, segments=48, bevel_w=0.01)
    ob.location = b
    ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    # cylinder origin is at its centre; shift mesh so it starts at the base
    me = ob.data
    for vtx in me.vertices:
        vtx.co.z += d.length / 2
    ob.location = b
    L.assign(ob, mat)
    return ob


def oak_stool(v):
    light, dark = OAK if v == "oak" else WALNUT
    mat = L.wood(light, dark, 0.5, scale=1.6, axis="X", stretch=10)
    seat = L.cylinder("seat", 1.55, 0.32, (0, 0, 4.2), bevel_w=0.08, bseg=5)
    L.assign(seat, mat)
    legmat = L.wood(light, dark, 0.5, scale=1.6, axis="Z", stretch=10)
    legs = []
    for i in range(3):
        a = 2 * math.pi * i / 3 + math.radians(-90)
        legs.append(_leg(f"leg{i}", (0.95 * math.cos(a), 0.95 * math.sin(a), 4.22), (1.45 * math.cos(a), 1.45 * math.sin(a), 0), 0.13, 0.1, legmat))
    return [seat] + legs, {"front": {"elev": 12}}


def travertine_table(v):
    trav = L.stone(hexlin("#DCCBB0"), hexlin("#B59D7C"), 0.3, rough=0.6, scale=0.8, pits=0.25)
    top = L.cylinder("top", 2.3, 0.32, (0, 0, 4.6), bevel_w=0.05)
    ped = L.cylinder("ped", 0.85, 4.4, (0, 0, 0.25), bevel_w=0.03)
    foot = L.cylinder("foot", 1.5, 0.25, (0, 0, 0), bevel_w=0.04)
    for o in (top, ped, foot):
        L.assign(o, trav)
    return [top, ped, foot], {"front": {"elev": 12}}


def brass_taper_holders(v):
    brass = L.metal(BRASS, 0.22)
    wx = L.wax(hexlin("#EFE7D6"))
    objs = []
    for i, (x, y, h, ch) in enumerate([(-0.45, 0.35, 1.3, 2.6), (0.5, -0.2, 0.8, 2.6)]):
        prof = [(0, 0), (0.52, 0), (0.54, 0.03), (0.46, 0.08), (0.1, 0.16), (0.07, 0.24), (0.06, h - 0.2), (0.09, h - 0.15),
                (0.2, h - 0.08), (0.2, h), (0.13, h), (0.12, h - 0.05), (0, h - 0.05)]
        hold = L.lathe(f"holder{i}", L.catmull(prof, 4), smooth=False)
        L.assign(hold, brass)
        cand = L.lathe(f"taper{i}", L.catmull([(0, h - 0.05), (0.115, h - 0.05), (0.11, h + 0.3), (0.085, h + ch - 0.1), (0.05, h + ch), (0, h + ch + 0.01)], 4), smooth=False)
        L.assign(cand, wx)
        wick = L.tube3d(f"wick{i}", [(0, 0, h + ch), (0.01, 0, h + ch + 0.1)], 0.01, L.painted(BLACK, 0.9))
        L.place([hold, cand, wick], (x, y, 0))
        objs += [hold, cand, wick]
    return objs, {}


def marble_bookends(v):
    marble = L.stone(hexlin("#EEEBE6"), hexlin("#7A756E"), 0.45, rough=0.25) if v == "white" else L.stone(hexlin("#36503F"), hexlin("#D4DCCF"), 0.6, rough=0.25, scale=2)
    a = L.box("bookendA", (0.8, 1.2, 1.9), (-1.35, 0, 0.95), bevel_w=0.03)
    b = L.box("bookendB", (0.8, 1.2, 1.9), (1.35, 0, 0.95), bevel_w=0.03)
    L.assign(a, marble)
    L.assign(b, marble)
    books = []
    cols = ["#C9BBA3", "#6E7A63", "#A2553A", "#2F3A44", "#D8D0C0"]
    x = -0.9
    for i, (w, h) in enumerate([(0.32, 2.4), (0.22, 2.1), (0.4, 2.55), (0.26, 2.2), (0.3, 2.3)]):
        bk = L.box(f"book{i}", (w, 1.55, h), (x + w / 2, 0.1, h / 2), bevel_w=0.015)
        L.assign(bk, L.matte_clay(hexlin(cols[i]), 0.8, 0.08))
        books.append(bk)
        x += w + 0.01
    return [a, b] + books, {"front": {"elev": 10}}


def serving_tray(v):
    light, dark = ASH if v == "ash" else SMOKED
    t = L.lathe("tray", L.vessel_profile([(0, 0), (2.3, 0), (2.38, 0.03), (2.44, 0.22), (2.48, 0.3)], 0.07, base=0.07))
    t.scale = (1, 0.62, 1)
    t.rotation_euler = (0, 0, math.radians(-10))
    L.assign(t, L.wood(light, dark, 0.45, scale=1.4, axis="X", stretch=10))
    return [t], {"front": {"elev": 30, "fill": 0.82}, "angle": {"elev": 58, "fill": 0.8}}


def terracotta_planter(v):
    mat = L.matte_clay(GLAZE["terracotta"], 0.88, 0.3) if v == "terracotta" else L.glaze(GLAZE["chalk"], 0.65, 0.05, 0.05)
    pot = L.lathe("pot", L.vessel_profile([(0, 0), (0.7, 0), (0.75, 0.05), (0.95, 1.3), (1.05, 1.34), (1.06, 1.46)], 0.07, base=0.1))
    L.assign(pot, mat)
    saucer = L.lathe("saucer", L.vessel_profile([(0, 0), (0.85, 0), (0.95, 0.04), (1.0, 0.14)], 0.05, base=0.04))
    saucer.location = (0, 0, -0.0)
    pot.location = (0, 0, 0.05)
    L.assign(saucer, mat)
    soil = L.cylinder("soil", 0.88, 0.05, (0, 0, 1.2))
    L.assign(soil, L.matte_clay(hexlin("#3A2C22"), 1.0, 1.0))
    ribs = lambda th, z: 1 + 0.08 * math.cos(10 * th)
    cactus = L.lathe("cactus", L.catmull([(0, 1.2), (0.38, 1.25), (0.45, 1.8), (0.42, 2.7), (0.3, 3.05), (0.12, 3.18), (0, 3.2)], 8), steps=200, rmod=ribs, smooth=False)
    cactus.location = (0.05, 0, 0)
    L.assign(cactus, L.matte_clay(hexlin("#56704A"), 0.55, 0.08))
    arm = L.lathe("arm", L.catmull([(0, 0), (0.2, 0.03), (0.24, 0.5), (0.18, 0.8), (0, 0.85)], 6), steps=160, rmod=ribs, smooth=False)
    arm.location = (0.45, 0.05, 1.9)
    arm.rotation_euler = (0, math.radians(18), 0)
    L.assign(arm, cactus.data.materials[0])
    return [pot, saucer, soil, cactus, arm], {}


def round_mirror(v):
    light, dark = OAK if v == "oak" else (hexlin("#262422"), hexlin("#121110"))
    frame_mat = L.wood(light, dark, 0.45, scale=1.5, axis="X", stretch=10) if v == "oak" else L.painted(hexlin("#1E1D1C"), 0.5)
    ring = L.lathe("frame", [(2.65, -0.12), (3.0, -0.12), (3.05, 0.0), (3.0, 0.12), (2.65, 0.12), (2.62, 0.0)], steps=192, smooth=True)
    _close_loop(ring)
    glassm = L.lathe("mirror", [(0, 0), (2.66, 0), (2.66, 0.03), (0, 0.03)], steps=192, smooth=False)
    import bpy
    mm = bpy.data.materials.new("mirror")
    mm.use_nodes = True
    bb = mm.node_tree.nodes["Principled BSDF"]
    bb.inputs["Base Color"].default_value = (0.9, 0.9, 0.88, 1)
    bb.inputs["Metallic"].default_value = 1.0
    bb.inputs["Roughness"].default_value = 0.02
    L.assign(glassm, mm)
    L.assign(ring, frame_mat)
    grp = L.place([ring, glassm], (0, 0.4, 3.02))
    grp.rotation_euler = (math.radians(90 - 9), 0, 0)
    return [ring, glassm], {"front": {"elev": 6}, "angle": {"elev": 20, "azim": 32}}


PRODUCTS = {
    "alma-vase": (alma_vase, ["chalk", "sand", "moss"]),
    "orbit-bud-vase": (orbit_bud_vase, ["chalk", "charcoal", "terracotta"]),
    "ridge-vase": (ridge_vase, ["chalk", "sage"]),
    "tide-serving-bowl": (tide_bowl, ["oat", "slate"]),
    "daily-mug-set": (daily_mug, ["chalk", "moss", "charcoal", "clay"]),
    "stack-dinner-plates": (stack_plates, ["oat", "slate"]),
    "moon-jar": (moon_jar, ["ivory"]),
    "clear-carafe": (clear_carafe, ["clear", "smoke"]),
    "lowball-tumblers": (lowball_tumblers, ["clear", "amber", "smoke"]),
    "stem-wine-glasses": (stem_wine_glasses, ["clear"]),
    "ripple-glass-vase": (ripple_vase, ["clear", "green"]),
    "olive-oil-cruet": (oil_cruet, ["clear"]),
    "marble-mortar-pestle": (mortar_pestle, ["white", "green"]),
    "oak-cutting-board": (oak_board, ["oak", "walnut"]),
    "stoneware-pitcher": (stoneware_pitcher, ["chalk", "moss"]),
    "marble-salt-cellar": (salt_cellar, ["white"]),
    "pour-over-set": (pour_over, ["chalk", "charcoal"]),
    "fig-cedar-candle": (fig_cedar_candle, ["amber"]),
    "sea-salt-candle": (sea_salt_candle, ["chalk"]),
    "vetiver-reed-diffuser": (reed_diffuser, ["amber", "clear"]),
    "incense-holder": (incense_holder, ["chalk", "charcoal"]),
    "halo-table-lamp": (halo_lamp, ["chalk", "charcoal"]),
    "dome-pendant": (dome_pendant, ["brass", "black"]),
    "mushroom-lamp": (mushroom_lamp, ["opal", "amber"]),
    "pleat-table-lamp": (pleat_lamp, ["ivory"]),
    "oak-stool": (oak_stool, ["oak", "walnut"]),
    "travertine-side-table": (travertine_table, ["travertine"]),
    "brass-taper-holders": (brass_taper_holders, ["brass"]),
    "marble-bookends": (marble_bookends, ["white", "green"]),
    "serving-tray": (serving_tray, ["ash", "smoked"]),
    "terracotta-planter": (terracotta_planter, ["terracotta", "chalk"]),
    "round-wall-mirror": (round_mirror, ["oak", "black"]),
}
