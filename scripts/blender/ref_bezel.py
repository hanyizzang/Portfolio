"""Derives the bezel relief from the reference photo (assets-src/watch/reference-open.webp).

    blender -b --factory-startup --python scripts/blender/ref_bezel.py

The ornamented front of the case is unwrapped between two circles fitted to the photo
(inner polished flange edge, outer case edge) into a strip: x = angle clockwise from 12,
y = u from the inner edge (0) to the outer edge (1). Outputs in assets-src/ornament/:
  bezel-height.png  — relief height (white = raised), lighting gradient removed
  bezel-cavity.png  — recess darkening (photo's own crevice shading), 1 = open surface

    ... --python scripts/blender/ref_bezel.py -- --tiles     writes gen/in-0.png, gen/in-1.png (photo band,
                                                           two quarters each) for the image model
    ... --python scripts/blender/ref_bezel.py -- --from-gen  rebuilds bezel-height.png from gen/out-*.png
"""
import os
import sys

import bpy
import numpy as np

# 저장소 위치는 이 파일 경로에서 구함. Blender 안에서 exec로 돌릴 때는 __file__을 넘겨야 함:
#   p = r"<repo>/scripts/blender/ref_bezel.py"; exec(open(p, encoding="utf-8").read(), {"__file__": p})
if "__file__" not in globals():
    raise RuntimeError('exec(open(p, encoding="utf-8").read(), {"__file__": p}) 형태로 실행하세요')
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(REPO, "assets-src", "watch", "reference-open.webp")
OUT = os.path.join(REPO, "assets-src", "ornament")

# circles fitted to the photo (px): (cx, cy, r)
INNER = (767.5, 545.4, 236.0)
OUTER = (764.8, 552.5, 325.8)
NA, NU = 4096, 320


def load(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    return np.array(img.pixels[:], np.float32).reshape(h, w, img.channels)[::-1, :, :3]


def bilinear(img, x, y):
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    h, w = img.shape
    g = lambda yy, xx: img[np.clip(yy, 0, h - 1), np.clip(xx, 0, w - 1)]
    return (g(y0, x0) * (1 - fx) * (1 - fy) + g(y0, x0 + 1) * fx * (1 - fy)
            + g(y0 + 1, x0) * (1 - fx) * fy + g(y0 + 1, x0 + 1) * fx * fy)


def blur(a, sx, sy):
    """Separable gaussian; wraps around in x (angle), clamps in y."""
    def k(s):
        r = max(1, int(s * 3))
        t = np.arange(-r, r + 1)
        g = np.exp(-t * t / (2 * s * s))
        return t, g / g.sum()
    if sx > 0:
        t, g = k(sx)
        a = sum(np.roll(a, -o, axis=1) * w for o, w in zip(t, g))
    if sy > 0:
        t, g = k(sy)
        pad = np.pad(a, ((len(t) // 2, len(t) // 2), (0, 0)), mode="edge")
        a = sum(pad[i:i + a.shape[0]] * w for i, w in enumerate(g))
    return a


def save(a, name):
    if a.ndim == 2:
        a = np.repeat(a[..., None], 3, 2)
    h, w = a.shape[:2]
    rgba = np.concatenate([np.clip(a[::-1], 0, 1), np.ones((h, w, 1), np.float32)], 2)
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.astype(np.float32).ravel())
    img.filepath_raw = os.path.join(OUT, name + ".png")
    img.file_format = "PNG"
    img.save()
    print("saved", img.filepath_raw)


def unwrap(img):
    t = np.linspace(0, 2 * np.pi, NA, endpoint=False)
    u = np.linspace(0, 1, NU)
    T, U = np.meshgrid(t, u)
    xi, yi = INNER[0] + INNER[2] * np.sin(T), INNER[1] - INNER[2] * np.cos(T)
    xo, yo = OUTER[0] + OUTER[2] * np.sin(T), OUTER[1] - OUTER[2] * np.cos(T)
    return bilinear(img, xi + (xo - xi) * U, yi + (yo - yi) * U), U


def resize(a, w, h):
    ys = (np.arange(h) + 0.5) * a.shape[0] / h - 0.5
    xs = (np.arange(w) + 0.5) * a.shape[1] / w - 0.5
    X, Y = np.meshgrid(xs, ys)
    return bilinear(a, X, Y)


# Image-model tiles: quarter strips centred on the 12/3/6/9 rosettes, with overlap for cross-fading.
Q, OV = NA // 4, 64                 # quarter width, overlap each side (strip px)
ROWS = (19, 275)                    # u 0.06..0.86: the ornament band
TILE_W, TILE_H = 1536, 1024
QW = Q + 2 * OV                     # 1152
SC = TILE_W / QW                    # 1.333
QH = round((ROWS[1] - ROWS[0]) * SC)
SLOTS = (85, 597)                   # two quarters per tile, stacked
GEN = os.path.join(OUT, "gen")


def quarter_cols(k):
    start = k * Q - Q // 2 - OV     # centre of quarter k is at angle k * 90 deg
    return (np.arange(QW) + start) % NA


def write_tiles():
    os.makedirs(GEN, exist_ok=True)
    rgb = load(SRC)
    band = np.stack([unwrap(rgb[..., c])[0] for c in range(3)], axis=2)[ROWS[0]:ROWS[1]]
    for tile in range(2):
        canvas = np.zeros((TILE_H, TILE_W, 3), np.float32)
        for slot, k in enumerate((2 * tile, 2 * tile + 1)):
            q = band[:, quarter_cols(k)]
            q = np.stack([resize(q[..., c], TILE_W, QH) for c in range(3)], axis=2)
            canvas[SLOTS[slot]:SLOTS[slot] + QH] = q
        save(canvas, f"gen/in-{tile}")


def register(gen, ref, r=24):
    """Integer (dy, dx) that best lines gen up with ref (edge correlation), searched within ±r px."""
    def edges(a):
        a = blur(a, 2, 2)
        gy, gx = np.gradient(a)
        e = np.hypot(gx, gy)
        return (e - e.mean()) / (e.std() + 1e-6)
    eg, er = edges(gen), edges(ref)
    best, arg = -1e9, (0, 0)
    for dy in range(-r, r + 1, 2):
        for dx in range(-r, r + 1, 2):
            sc = (np.roll(np.roll(eg, dy, 0), dx, 1)[r:-r, r:-r] * er[r:-r, r:-r]).mean()
            if sc > best:
                best, arg = sc, (dy, dx)
    return arg


def from_gen(prefix):
    acc = np.zeros((ROWS[1] - ROWS[0], NA), np.float32)
    wsum = np.zeros(NA, np.float32)
    ramp = np.ones(QW, np.float32)
    ramp[:2 * OV] = np.linspace(0, 1, 2 * OV)
    ramp[-2 * OV:] = np.linspace(1, 0, 2 * OV)
    for tile in range(2):
        g = resize(load(os.path.join(GEN, f"{prefix}-{tile}.png")).mean(axis=2), TILE_W, TILE_H)
        ref = resize(load(os.path.join(GEN, f"in-{tile}.png")).mean(axis=2), TILE_W, TILE_H)
        for slot, k in enumerate((2 * tile, 2 * tile + 1)):
            band = slice(SLOTS[slot], SLOTS[slot] + QH)
            dy, dx = register(g[band], ref[band])  # the model drifts a little: re-align to the photo
            g_al = np.roll(np.roll(g, dy, 0), dx, 1)
            print(f"tile {tile} slot {slot}: shift dy={dy} dx={dx}")
            q = resize(g_al[band], QW, ROWS[1] - ROWS[0])
            cols = quarter_cols(k)
            np.add.at(acc, (slice(None), cols), q * ramp)
            np.add.at(wsum, cols, ramp)
    h = np.zeros((NU, NA), np.float32)
    h[ROWS[0]:ROWS[1]] = acc / np.maximum(wsum, 1e-6)
    lo, hi = np.percentile(h[ROWS[0]:ROWS[1]], (1, 99.7))
    h = np.clip((h - lo) / (hi - lo), 0, 1)
    U = np.linspace(0, 1, NU)[:, None]
    m = np.clip((U - 0.08) / 0.04, 0, 1) * np.clip((0.84 - U) / 0.04, 0, 1)
    save(h * m, "bezel-height")


def main():
    L, U = unwrap(load(SRC).mean(axis=2))

    # Bright = raised for front-lit repoussé; strip the studio light's slow gradient first.
    base = blur(L, 60, 40)
    flat = L / np.maximum(base, 1e-3)
    # Chased forms stand on a darker hatched ground: lift the bright shapes as rounded plateaus,
    # keep their inner modelling from the photo, and leave the ground low.
    f1 = blur(flat, 1.4, 0.9)
    lo, hi = np.percentile(f1, (4, 97))
    f1 = np.clip((f1 - lo) / (hi - lo), 0, 1)
    body = blur(f1, 5.0, 3.4)  # wide enough that a form's shadowed flank still counts as raised
    t = np.clip((body - 0.16) / 0.40, 0, 1)
    plateau = blur(t * t * (3 - 2 * t), 2.2, 1.5)
    h = 0.55 * plateau + 0.45 * blur(f1, 1.0, 0.7) * (0.4 + 0.6 * plateau)
    h = h / np.percentile(h, 99.5)
    # Ornament lives in u 0.09..0.83; the polished rings either side come from the mesh profile.
    m = np.clip((U - 0.08) / 0.04, 0, 1) * np.clip((0.84 - U) / 0.04, 0, 1)
    save(h * m, "bezel-height")

    # The photo's own chasing, crevices and highlights, as reflectance on the silver: what makes
    # the relief read crisp from the front, which a luminance-derived height alone cannot.
    det = blur(flat, 0.6, 0.45)
    lo, hi = np.percentile(det, (2, 99))
    cav = np.clip((det - lo) / (hi - lo), 0, 1) ** 0.85
    save(cav * m + (1 - m), "bezel-cavity")


argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
if "--tiles" in argv:
    write_tiles()
elif "--from-gen" in argv:
    from_gen(argv[argv.index("--from-gen") + 1] if len(argv) > argv.index("--from-gen") + 1 else "depth")
else:
    main()
