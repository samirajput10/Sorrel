"""Render the product catalogue: python render_products.py [--out DIR] [--only a,b] [--pass default|rest|all]"""
import argparse
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
import lib as L  # noqa: E402
import products as P  # noqa: E402

VIEWS = {
    "front": {"elev": 9, "azim": -10, "fill": 0.6},
    "angle": {"elev": 32, "azim": 24, "fill": 0.66},
    "detail": {"elev": 18, "azim": -4, "fill": 2.1, "focus_frac": (0.5, 0.5, 0.78)},
}


def render_variant(slug, variant, views, out, samples, res):
    path_for = lambda v: os.path.join(out, slug, f"{variant}-{v}.png")
    todo = [v for v in views if not os.path.exists(path_for(v))]
    if not todo:
        return 0
    L.reset(samples, res)
    L.backdrop()
    builder, _ = P.PRODUCTS[slug]
    objs, opts = builder(variant)
    fr = opts.get("frame", objs)
    mn, mx = L.bounds(fr)
    size = (mx - mn)
    s = max(size.x, size.y, size.z)
    center = (mn + mx) / 2
    L.studio(s, center, **opts.get("light", {}))
    n = 0
    for v in todo:
        cfg = dict(VIEWS[v])
        cfg.update(opts.get(v, {}))
        focus = None
        if "focus_frac" in cfg:
            fx, fy, fz = cfg.pop("focus_frac")
            focus = (mn.x + size.x * fx, mn.y + size.y * fy, mn.z + size.z * fz)
        L.clear_scene_cameras()
        L.frame(fr, elev=cfg["elev"], azim=cfg["azim"], fill=cfg["fill"], focus=focus)
        t = time.time()
        L.render(path_for(v))
        print(f"  {slug}/{variant}-{v}  {time.time() - t:.1f}s", flush=True)
        n += 1
    return n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="out")
    ap.add_argument("--only", default="")
    ap.add_argument("--pass", dest="which", default="all")
    ap.add_argument("--samples", type=int, default=40)
    ap.add_argument("--res", default="880x1100")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
    res = tuple(int(x) for x in args.res.split("x"))
    only = [s for s in args.only.split(",") if s]
    for slug, (_, variants) in P.PRODUCTS.items():
        if only and slug not in only:
            continue
        for i, variant in enumerate(variants):
            if args.which == "default":
                if i:
                    continue
                views = ["front"]
            else:
                # Secondary colourways get a front shot; the primary also gets angle + detail.
                views = ["front", "angle", "detail"] if i == 0 else ["front"]
            render_variant(slug, variant, views, args.out, args.samples, res)


if __name__ == "__main__":
    main()
