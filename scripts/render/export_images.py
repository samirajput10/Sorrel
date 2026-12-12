"""Convert rendered PNGs into web-ready JPEGs under public/images.

python export_images.py RENDER_DIR SCENES_DIR PUBLIC_IMAGES_DIR
"""
import os
import sys

from PIL import Image


def save(src, dst, quality=86, size=None, crop=None):
    if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
        return False
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im = Image.open(src).convert("RGB")
    if crop:
        im = im.crop(crop)
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(dst, "JPEG", quality=quality, optimize=True, progressive=True)
    return True


def main(renders, scenes, public):
    n = 0
    for slug in sorted(os.listdir(renders)):
        d = os.path.join(renders, slug)
        for f in sorted(os.listdir(d)):
            if f.endswith(".png"):
                n += save(os.path.join(d, f), os.path.join(public, "products", slug, f[:-4] + ".jpg"))
    if os.path.isdir(scenes):
        for f in sorted(os.listdir(scenes)):
            if f.endswith(".png"):
                n += save(os.path.join(scenes, f), os.path.join(public, "scenes", f[:-4] + ".jpg"), quality=84)
        hero = os.path.join(scenes, "hero.png")
        if os.path.exists(hero):
            w, h = Image.open(hero).size
            ch = int(w * 630 / 1200)
            top = (h - ch) // 2
            n += save(hero, os.path.join(public, "og.jpg"), quality=82, size=(1200, 630), crop=(0, top, w, top + ch))
    print(f"exported {n} images")


if __name__ == "__main__":
    main(*sys.argv[1:4])
