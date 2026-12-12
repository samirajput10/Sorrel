"""Lifestyle scenes (hero, banners, category tiles) composed from product models.

python render_scenes.py --out DIR [--only hero,lighting] [--samples 64]
"""
import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import lib as L  # noqa: E402
import products as P  # noqa: E402


def put(slug, variant, loc=(0, 0, 0), rot=0.0, scale=1.0):
    """Build a product and move the whole thing (incl. its lights) to loc."""
    objs, _ = P.PRODUCTS[slug][0](variant)
    roots = []
    for o in objs:
        r = o
        while r.parent is not None:
            r = r.parent
        if r not in roots:
            roots.append(r)
    grp = L.place(roots, loc, rot, scale)
    if scale != 1.0:
        for o in objs:
            if o.type == "LIGHT":
                o.data.energy *= scale ** 2
    return grp, objs


def plinth(name, size, loc, mat=None, bevel=0.03):
    b = L.box(name, size, (loc[0], loc[1], loc[2] + size[2] / 2), bevel_w=bevel)
    L.assign(b, mat or L.matte_clay(P.hexlin("#DCCFBC"), 0.9, 0.12))
    return b


def window_gobo(sun_dir, center, dist=40, opening=(9, 12), bar=0.5):
    """Window frame between the sun and the scene: casts mullion shadows."""
    d = Vector(sun_dir).normalized()
    c = Vector(center) + d * dist
    parts = []
    W, H = opening
    big = 60
    # wall surrounding the opening
    parts.append(L.box("wl", (big, 0.5, big), (-(W / 2 + big / 2), 0, 0)))
    parts.append(L.box("wr", (big, 0.5, big), ((W / 2 + big / 2), 0, 0)))
    parts.append(L.box("wt", (W, 0.5, big), (0, 0, H / 2 + big / 2)))
    parts.append(L.box("wb", (W, 0.5, big), (0, 0, -(H / 2 + big / 2))))
    # mullions: one vertical, two horizontal
    parts.append(L.box("mv", (bar, 0.5, H), (0, 0, 0)))
    parts.append(L.box("mh1", (W, 0.5, bar), (0, 0, H / 6)))
    parts.append(L.box("mh2", (W, 0.5, bar), (0, 0, -H / 4)))
    m = L.painted((0.1, 0.1, 0.1), 0.9)
    for p in parts:
        L.assign(p, m)
        p.visible_camera = False
        p.visible_glossy = False
    e = L.place(parts)
    e.location = c
    e.rotation_euler = (-d).to_track_quat("Y", "Z").to_euler()
    return e


def sun(direction, energy=3.5, color=(1.0, 0.88, 0.74), angle=1.5):
    s = bpy.data.lights.new("sun", "SUN")
    s.energy = energy
    s.angle = math.radians(angle)
    s.color = color
    o = L.link(bpy.data.objects.new("sun", s))
    o.rotation_euler = Vector(direction).normalized().to_track_quat("Z", "Y").to_euler()
    return o


def cam(target, dist, elev, azim=0.0, lens=50):
    return L.camera(target, dist, elev, azim, lens)


PREVIEW = float(os.environ.get("PREVIEW", "1"))


def setup(res, samples, color, world=0.18, exposure=-0.2):
    res = (int(res[0] * PREVIEW), int(res[1] * PREVIEW))
    sc = L.reset(samples, res)
    sc.view_settings.exposure = exposure
    sc.world.node_tree.nodes["Background"].inputs["Strength"].default_value = world
    L.backdrop(color, wall_y=8.0, radius=6.0, width=120, height=50, depth=60)
    return sc


# ------------------------------------------------------------------- scenes

def hero(out, samples):
    setup((1800, 1200), samples, (0.74, 0.65, 0.54, 1), world=0.2)
    plinth("p1", (6.5, 3.2, 1.1), (0.6, 0.6, 0))
    plinth("p2", (2.6, 2.6, 2.6), (-3.6, 1.0, 0))
    put("alma-vase", "sand", (-3.6, 1.0, 2.6), 0.3, 1.25)
    put("ridge-vase", "chalk", (-0.2, 1.1, 1.1), 0.0, 1.0)
    put("orbit-bud-vase", "charcoal", (1.6, 0.2, 1.1), 0.0, 1.0)
    put("brass-taper-holders", "brass", (3.0, 0.9, 1.1), 0.4, 0.9)
    put("moon-jar", "ivory", (5.6, 1.4, 0), 0.0, 1.1)
    d = (-0.8, -0.35, 0.55)
    sun(d, 4.2)
    window_gobo(d, (0, 2, 2))
    L.area_light("fill", (6, -14, 6), (0, 0, 2), 12, 900, color=(0.9, 0.94, 1.0))
    cam((0.9, 0.6, 2.2), 20.5, 5, -4, 45)
    L.render(os.path.join(out, "hero.png"))


def lighting(out, samples):
    setup((1600, 1000), samples, (0.16, 0.13, 0.11, 1), world=0.04, exposure=0.0)
    plinth("p1", (3.2, 3.0, 1.0), (-2.4, 0.4, 0))
    put("halo-table-lamp", "charcoal", (-2.4, 0.4, 1.0), 0.0, 1.0)
    put("mushroom-lamp", "opal", (2.2, -0.2, 0), 0.0, 1.0)
    put("orbit-bud-vase", "chalk", (0.2, -0.8, 0), 0.0, 1.0)
    put("dome-pendant", "brass", (1.2, 1.2, 2.6), 0.0, 0.9)
    L.area_light("key", (-8, -10, 9), (0, 0, 1.5), 6, 220)
    cam((0, 0, 2.2), 14.5, 6, 0, 45)
    L.render(os.path.join(out, "lighting.png"))


def table(out, samples):
    setup((1600, 1000), samples, (0.70, 0.66, 0.60, 1), world=0.2)
    top = L.box("table", (30, 16, 0.6), (0, 0.5, -0.3))
    L.assign(top, L.wood(P.OAK[0], P.OAK[1], 0.5, scale=0.6, axis="X", stretch=12))
    put("serving-tray", "ash", (-0.6, 0.3, 0), 0.0, 1.0)
    put("clear-carafe", "clear", (-1.6, 0.6, 0.07), 0.0, 0.85)
    put("lowball-tumblers", "amber", (0.3, 0.2, 0.07), 0.6, 0.8)
    put("tide-serving-bowl", "oat", (3.6, -0.6, 0), 0.0, 0.9)
    put("stoneware-pitcher", "moss", (-4.6, 1.6, 0), 0.4, 1.0)
    put("stack-dinner-plates", "slate", (4.2, 2.6, 0), 0.0, 0.9)
    d = (-0.6, 0.2, 0.75)
    sun(d, 3.6)
    window_gobo(d, (0, 0, 0), opening=(14, 10))
    L.area_light("fill", (0, -12, 10), (0, 0, 0), 14, 700, color=(0.92, 0.95, 1.0))
    cam((-0.4, 0.8, 0.6), 14.5, 28, 0, 45)
    L.render(os.path.join(out, "table.png"))


TILES = {
    "ceramics": ((0.76, 0.68, 0.58, 1), [("alma-vase", "chalk", (-1.1, 0.6, 0), 0, 1.0), ("ridge-vase", "sage", (0.9, 1.0, 0), 0, 0.9), ("tide-serving-bowl", "oat", (0.2, -1.2, 0), 0, 0.7)], (0, 0, 1.2), 14, 8),
    "glassware": ((0.55, 0.60, 0.53, 1), [("clear-carafe", "clear", (-0.8, 0.6, 0), 0, 1.0), ("ripple-glass-vase", "green", (0.9, 0.9, 0), 0, 0.85), ("lowball-tumblers", "amber", (0.4, -0.9, 0), 0, 0.7)], (0, 0, 1.3), 14, 8),
    "lighting": ((0.20, 0.17, 0.15, 1), [("halo-table-lamp", "chalk", (-0.9, 0.6, 0), 0, 1.0), ("mushroom-lamp", "amber", (1.1, -0.2, 0), 0, 0.8)], (0, 0, 1.8), 15, 6),
    "kitchen": ((0.72, 0.61, 0.50, 1), [("oak-cutting-board", "oak", (0.0, 1.4, 0), 0.2, 0.8), ("stoneware-pitcher", "chalk", (-0.9, 1.2, 0.13), 0, 0.9), ("marble-mortar-pestle", "white", (0.8, -0.4, 0), 0, 0.8), ("olive-oil-cruet", "clear", (1.6, 0.9, 0.13), 0, 0.9)], (0.2, 0.4, 0.9), 12, 10),
    "home-fragrance": ((0.70, 0.57, 0.51, 1), [("fig-cedar-candle", "amber", (-0.9, -0.2, 0), 0, 1.0), ("sea-salt-candle", "chalk", (0.6, 0.7, 0), 0, 1.0), ("vetiver-reed-diffuser", "amber", (1.4, -0.6, 0), 0, 0.8)], (0.2, 0, 1.3), 13, 8),
    "furniture-objects": ((0.62, 0.63, 0.58, 1), [("oak-stool", "walnut", (-1.2, 0.6, 0), 0.3, 1.0), ("terracotta-planter", "terracotta", (2.4, 0.0, 0), 0, 1.0)], (0.5, 0, 2.4), 26, 8),
}


def tile(name, out, samples):
    color, items, target, dist, elev = TILES[name]
    dark = name == "lighting"
    setup((800, 1000), samples, color, world=0.05 if dark else 0.2, exposure=0.0 if dark else -0.2)
    for slug, variant, loc, rot, sc in items:
        put(slug, variant, loc, rot, sc)
    s = dist / 6
    if dark:
        L.area_light("key", (-8, -10, 9), target, 6, 160)
    else:
        L.studio(s * 1.6, target)
    cam(target, dist, elev, -6, 55)
    L.render(os.path.join(out, f"category-{name}.png"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="scenes")
    ap.add_argument("--only", default="")
    ap.add_argument("--samples", type=int, default=64)
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
    only = [s for s in args.only.split(",") if s]
    jobs = {"hero": hero, "lighting": lighting, "table": table}
    for k in TILES:
        jobs[f"category-{k}"] = (lambda name: (lambda out, samples: tile(name, out, samples)))(k)
    for name, fn in jobs.items():
        if only and name not in only:
            continue
        target = os.path.join(args.out, f"{name}.png")
        if os.path.exists(target):
            continue
        fn(args.out, args.samples)
        print("scene", name, flush=True)


if __name__ == "__main__":
    main()
