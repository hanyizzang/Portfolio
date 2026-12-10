"""Derives the bezel relief from the reference photo (assets-src/watch/reference-open.webp).

    blender -b --factory-startup --python scripts/blender/ref_bezel.py

The ornamented front of the case is unwrapped between two circles fitted to the photo
(inner polished flange edge, outer case edge) into a strip: x = angle clockwise from 12,
y = u from the inner edge (0) to the outer edge (1). Outputs in assets-src/ornament/:
  bezel-height.png  — relief height (white = raised), lighting gradient removed
  bezel-cavity.png  — recess darkening (photo's own crevice shading), 1 = open surface
"""
import os

import bpy
import numpy as np

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(
    globals().get("__file__", r"C:/Users/qqq73/OneDrive/Desktop/포트폴리오/scripts/blender/ref_bezel.py")))))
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
    h, w = a.shape
    rgba = np.concatenate([np.repeat(np.clip(a[::-1], 0, 1)[..., None], 3, 2), np.ones((h, w, 1), np.float32)], 2)
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.astype(np.float32).ravel())
    img.filepath_raw = os.path.join(OUT, name + ".png")
    img.file_format = "PNG"
    img.save()
    print("saved", img.filepath_raw)


def main():
    lum = load(SRC).mean(axis=2)
    t = np.linspace(0, 2 * np.pi, NA, endpoint=False)
    u = np.linspace(0, 1, NU)
    T, U = np.meshgrid(t, u)
    xi, yi = INNER[0] + INNER[2] * np.sin(T), INNER[1] - INNER[2] * np.cos(T)
    xo, yo = OUTER[0] + OUTER[2] * np.sin(T), OUTER[1] - OUTER[2] * np.cos(T)
    L = bilinear(lum, xi + (xo - xi) * U, yi + (yo - yi) * U)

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


main()
