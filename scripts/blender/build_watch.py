"""Builds the pocket-watch model from an empty scene (spec §9), matched to the reference photo
assets-src/watch/reference-open.webp (proportions measured from it, bezel relief derived from it
by scripts/blender/ref_bezel.py).

Run headless:
    blender -b --factory-startup --python scripts/blender/build_watch.py -- --export
or inside Blender (via Blender MCP):
    exec(open(r"<repo>/scripts/blender/build_watch.py", encoding="utf-8").read())

Units are metres. The dial faces -Y (Blender Front view), 12 o'clock is +Z.
Every part is parented to the `PendulumPivot` empty at the top end of the chain.
Once the user has hand-edited the .blend, do NOT re-run this script on it.
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

# ---------------------------------------------------------------- constants
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(
    globals().get("__file__", r"C:/Users/qqq73/OneDrive/Desktop/포트폴리오/scripts/blender/build_watch.py")))))
OUT_DIR = os.path.join(REPO, "assets-src", "watch")
ORN_DIR = os.path.join(REPO, "assets-src", "ornament")
DIAL_TEX_SIZE = 4096
SEG = 96          # small lathe parts
CASE_SEG = 1280   # case front carries the displaced relief

R = 0.025                      # case radius
H = 0.007                      # half thickness
PX = R / 326.0                 # one reference-photo pixel in metres (case radius = 326 px)
DIAL_R = 215 * PX              # flat printed dial (0.01649)
FLANGE_R = 236 * PX            # polished rehaut ends, ornamented front begins (u = 0)
ORN_U = (0.09, 0.83)           # ornament band in u (rest: polished bead and outer rim)
DISP = 0.00045                 # relief depth (forms only; the chasing comes from the photo map)
CHAIN_LENGTH = 0.40
WIN_R = 0.0110                 # lid window
LID_CHAPTER = (0.0112, 0.0199)
LID_ACANTHUS = (0.0199, 0.0242)
BEZ = 0.0026                   # lid seat in front of the case front plane (clears the relief)
DIAL_Y = -H * 0.72             # dial plane, deep behind the rehaut
HAND_Y = (DIAL_Y - 0.0004, DIAL_Y - 0.0008, DIAL_Y - 0.0012)  # hour, minute, second
HINGE_POS = Vector((0.0, -H - BEZ - 0.0010, -R - 0.0008))   # lid pivot only; no hinge geometry

# pendant, measured from the photo
BC = 0.0300                    # barrel centre z
BARREL_R, BARREL_HH = 0.0056, 0.0019
KNOB_X, KNOB_R = 0.0071, 0.0013
CROWN_BASE = BC + BARREL_HH - 0.0002
CROWN_TOP = 0.0366
BOW_R, BOW_WIRE = 0.0105, 0.00078
LINK_A, LINK_STRAIGHT, LINK_R = 0.0019, 0.0030, 0.00062
LINK_PITCH = 2 * LINK_A + LINK_STRAIGHT - 2 * LINK_R - 0.0002


# ---------------------------------------------------------------- helpers
def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.curves):
        for d in list(coll):
            if d.users == 0:
                coll.remove(d)


def new_object(name, bm, location=(0, 0, 0), smooth_angle=None, material=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth_angle is not None:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(smooth_angle))
    ob = bpy.data.objects.new(name, me)
    ob.location = location
    bpy.context.scene.collection.objects.link(ob)
    if material:
        me.materials.append(material)
    return ob


def lathe(bm, profile, segments=SEG, closed=True):
    """Revolve a (radius, y) profile around the Y axis."""
    rings = []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        c, s = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((r * c, h, r * s)) for r, h in profile])
    n = len(profile)
    for i in range(segments):
        a, b = rings[i], rings[(i + 1) % segments]
        for j in range(n if closed else n - 1):
            k = (j + 1) % n
            bm.faces.new((a[j], b[j], b[k], a[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def cylinder(bm, radius, z0, z1, segments=32, matrix=None):
    pts = [(radius * math.cos(2 * math.pi * i / segments), radius * math.sin(2 * math.pi * i / segments))
           for i in range(segments)]
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    for i in range(segments):
        j = (i + 1) % segments
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    if matrix is not None:
        bmesh.ops.transform(bm, matrix=matrix, verts=lo + hi)


def lathe_z(bm, profile, segments=48, modulate=None):
    """Capped solid of revolution around Z from a (radius, z) profile listed bottom to top.
    modulate(theta, z) scales the radius (flutes)."""
    rings = []
    for r, z in profile:
        ring = []
        for i in range(segments):
            a = 2 * math.pi * i / segments
            k = modulate(a, z) if modulate else 1.0
            ring.append(bm.verts.new((r * k * math.cos(a), r * k * math.sin(a), z)))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def ellipsoid(bm, centre, radii, u_seg=32, v_seg=16):
    m = Matrix.Translation(centre) @ Matrix.Diagonal((*radii, 1.0))
    bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0, matrix=m)


def torus_along(bm, path, tube_r, tube_seg=8, matrix=None, closed=True):
    """Sweep a circle along a polyline lying in the XZ plane (list of Vector)."""
    n = len(path)
    rings = []
    ref = Vector((0, 1, 0))
    for i in range(n):
        p = path[i]
        if closed:
            t = (path[(i + 1) % n] - path[i - 1]).normalized()
        else:
            t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        u = t.cross(ref).normalized()
        v = t.cross(u).normalized()
        ring = []
        for k in range(tube_seg):
            a = 2 * math.pi * k / tube_seg
            q = p + (u * math.cos(a) + v * math.sin(a)) * tube_r
            if matrix is not None:
                q = matrix @ q
            ring.append(bm.verts.new(q))
        rings.append(ring)
    for i in range(n if closed else n - 1):
        a, b = rings[i], rings[(i + 1) % n]
        for k in range(tube_seg):
            m = (k + 1) % tube_seg
            bm.faces.new((a[k], b[k], b[m], a[m]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])


def stadium_path(a, straight, steps=8):
    pts = []
    for i in range(steps + 1):
        t = math.pi * i / steps
        pts.append(Vector((a * math.cos(t), 0, straight / 2 + a * math.sin(t))))
    for i in range(steps + 1):
        t = math.pi + math.pi * i / steps
        pts.append(Vector((a * math.cos(t), 0, -straight / 2 + a * math.sin(t))))
    return pts


def material(name, color, metallic, roughness, image=None, transmission=0.0, normal_image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if transmission:
        for key in ("Transmission Weight", "Transmission"):
            if key in bsdf.inputs:
                bsdf.inputs[key].default_value = transmission
        bsdf.inputs["IOR"].default_value = 1.5
    if image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if normal_image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = normal_image
        normal_image.colorspace_settings.name = "Non-Color"
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tex.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def planar_uv(ob, radius, centre=(0.0, 0.0)):
    me = ob.data
    uv = me.uv_layers.new(name="UVMap")
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (0.5 + (co.x - centre[0]) / (2 * radius),
                                  0.5 + (co.z - centre[1]) / (2 * radius))


def save_image(rgb, name, colorspace="sRGB"):
    """rgb: (h, w, 3) float array, row 0 = image TOP."""
    h, w = rgb.shape[:2]
    rgba = np.concatenate([np.clip(rgb[::-1], 0, 1), np.ones((h, w, 1), np.float32)], axis=2).astype(np.float32)
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(rgba.ravel())
    os.makedirs(os.path.join(OUT_DIR, "textures"), exist_ok=True)
    img.filepath_raw = os.path.join(OUT_DIR, "textures", name + ".png")
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


def load_gray(path):
    """Grey image as array, row 0 = image TOP."""
    img = bpy.data.images.load(path, check_existing=True)
    w, h = img.size
    a = np.array(img.pixels[:], np.float32).reshape(h, w, img.channels)[..., :3].mean(axis=2)
    return a[::-1].copy()


def blur(a, sx, sy, wrap_x=True):
    def k(s):
        r = max(1, int(s * 3))
        t = np.arange(-r, r + 1)
        g = np.exp(-t * t / (2 * s * s))
        return t, g / g.sum()
    if sx > 0:
        t, g = k(sx)
        if wrap_x:
            a = sum(np.roll(a, -o, axis=1) * w for o, w in zip(t, g))
        else:
            pad = np.pad(a, ((0, 0), (len(t) // 2, len(t) // 2)), mode="edge")
            a = sum(pad[:, i:i + a.shape[1]] * w for i, w in enumerate(g))
    if sy > 0:
        t, g = k(sy)
        pad = np.pad(a, ((len(t) // 2, len(t) // 2), (0, 0)), mode="edge")
        a = sum(pad[i:i + a.shape[0]] * w for i, w in enumerate(g))
    return a


def normal_map(height, name, strength):
    """Tangent-space normal map; height row 0 = image TOP (white = raised)."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5
    dy = -(np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5  # +v points up the image
    n = np.stack([-dx * strength, -dy * strength, np.ones_like(height)], axis=2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return save_image(n * 0.5 + 0.5, name, "Non-Color")


# ---------------------------------------------------------------- dial texture
def _fill_quad(canvas, quad):
    """Rasterise a convex polygon (pixel coords) into canvas (max-combine)."""
    q = np.array(quad, dtype=np.float64)
    x0, y0 = np.floor(q.min(0)).astype(int)
    x1, y1 = np.ceil(q.max(0)).astype(int)
    h, w = canvas.shape
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w - 1), min(y1, h - 1)
    if x1 < x0 or y1 < y0:
        return
    ys, xs = np.mgrid[y0:y1 + 1, x0:x1 + 1] + 0.5
    inside = np.ones(xs.shape, bool)
    area = sum(q[i, 0] * q[(i + 1) % len(q), 1] - q[(i + 1) % len(q), 0] * q[i, 1] for i in range(len(q)))
    sign = 1 if area > 0 else -1
    for i in range(len(q)):
        ax, ay = q[i]
        bx, by = q[(i + 1) % len(q)]
        inside &= sign * ((bx - ax) * (ys - ay) - (by - ay) * (xs - ax)) >= 0
    sub = canvas[y0:y1 + 1, x0:x1 + 1]
    np.maximum(sub, inside.astype(np.float32), out=sub)


def _stroke(p0, p1, width):
    d = (p1[0] - p0[0], p1[1] - p0[1])
    ln = math.hypot(*d)
    nx, ny = -d[1] / ln * width / 2, d[0] / ln * width / 2
    return [(p0[0] + nx, p0[1] + ny), (p0[0] - nx, p0[1] - ny), (p1[0] - nx, p1[1] - ny), (p1[0] + nx, p1[1] + ny)]


def _rect(cx, cy, w, h):
    return [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]


# Didone numerals as on the reference: heavy stems, hairline diagonals and flat hairline serifs.
THICK, THIN, SERIF_H = 0.105, 0.030, 0.026
GLYPH_W = {"I": 0.30, "V": 0.62, "X": 0.62}


def glyph_quads(ch, x):
    """Strokes of one numeral, glyph height 1, left edge at x (y up)."""
    w = GLYPH_W[ch]
    c = x + w / 2
    top, bot = 1 - SERIF_H / 2, SERIF_H / 2
    if ch == "I":
        return [_rect(c, 0.5, THICK, 1.0), _rect(c, top, 0.30, SERIF_H), _rect(c, bot, 0.30, SERIF_H)]
    if ch == "V":
        return [_stroke((c - 0.25, 1.0), (c + 0.01, 0.0), THICK), _stroke((c + 0.26, 1.0), (c, 0.0), THIN),
                _rect(c - 0.25, top, 0.22, SERIF_H), _rect(c + 0.26, top, 0.18, SERIF_H)]
    if ch == "X":
        return [_stroke((c - 0.24, 1.0), (c + 0.24, 0.0), THICK), _stroke((c + 0.23, 1.0), (c - 0.23, 0.0), THIN),
                _rect(c - 0.24, top, 0.22, SERIF_H), _rect(c + 0.23, top, 0.18, SERIF_H),
                _rect(c - 0.23, bot, 0.18, SERIF_H), _rect(c + 0.24, bot, 0.22, SERIF_H)]
    raise ValueError(ch)


ROMAN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]  # watchmaker's IIII


def draw_numerals(ink, c, r_base, glyph_h, gap=0.045):
    """Radial numerals, glyph tops pointing outward all round (reference), pixel units.
    Pixel y grows downward: 12 o'clock is at smaller y."""
    for hour, text in enumerate(ROMAN):
        th = 2 * math.pi * hour / 12
        rx, ry = math.sin(th), -math.cos(th)    # radial (glyph up), pixel coords
        tx, ty = math.cos(th), math.sin(th)     # tangential (glyph right)
        total = sum(GLYPH_W[ch] for ch in text) + gap * (len(text) - 1)
        x = -total / 2
        for ch in text:
            for quad in glyph_quads(ch, x):
                _fill_quad(ink, [(c + rx * (r_base + gy * glyph_h) + tx * gx * glyph_h,
                                  c + ry * (r_base + gy * glyph_h) + ty * gx * glyph_h) for gx, gy in quad])
            x += GLYPH_W[ch] + gap


def _rings(ink, c, rad, rings, chunk=512):
    """Anti-aliased concentric lines: rings = [(radius, width)] in dial units."""
    n = ink.shape[0]
    xs = np.arange(n, dtype=np.float32) + 0.5 - c
    for y0 in range(0, n, chunk):
        ys = np.arange(y0, min(y0 + chunk, n), dtype=np.float32)[:, None] + 0.5 - c
        d = np.sqrt(xs[None, :] ** 2 + ys ** 2) / rad
        for r0, w in rings:
            v = np.clip((w / 2 - np.abs(d - r0)) * rad + 0.5, 0, 1)
            np.maximum(ink[y0:y0 + chunk], v, out=ink[y0:y0 + chunk])


def build_dial_image(size=DIAL_TEX_SIZE, ss=2):
    """Silver sunburst dial, railway minute track, Didone Roman numerals (reference proportions)."""
    n = size * ss
    c, rad = n / 2, n / 2
    ink = np.zeros((n, n), np.float32)
    tr0, tr1 = 0.916, 0.953
    _rings(ink, c, rad, [(tr0, 0.0042), (tr1, 0.0042)])
    for m in range(60):
        th = 2 * math.pi * m / 60
        w = 0.011 if m % 5 == 0 else 0.0042
        st, ct = math.sin(th), -math.cos(th)
        tx, ty = math.cos(th), math.sin(th)
        p0 = (c + st * tr0 * rad, c + ct * tr0 * rad)
        p1 = (c + st * tr1 * rad, c + ct * tr1 * rad)
        hw = w * rad / 2
        _fill_quad(ink, [(p0[0] - tx * hw, p0[1] - ty * hw), (p1[0] - tx * hw, p1[1] - ty * hw),
                         (p1[0] + tx * hw, p1[1] + ty * hw), (p0[0] + tx * hw, p0[1] + ty * hw)])
    draw_numerals(ink, c, 0.660 * rad, 0.225 * rad)
    ink = ink.reshape(size, ss, size, ss).mean(axis=(1, 3))

    # sunburst: fine radial brushing (angle-only noise) + a faint inner disc, as on the reference
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) + 0.5
    dx, dy = xx - size / 2, yy - size / 2
    dist = np.sqrt(dx * dx + dy * dy) / (size / 2)
    theta = np.arctan2(dx, -dy)
    rng = np.random.default_rng(7)
    bins = 9000
    rays = rng.normal(0, 1, bins).astype(np.float32)
    rays = (rays + 0.6 * np.roll(rays, 1) + 0.6 * np.roll(rays, -1)) / 2.2
    idx = ((theta / (2 * math.pi)) % 1.0 * bins).astype(np.int32) % bins
    radial_var = 0.75 + 0.25 * np.sin(dist * 37.0 + 1.3) * np.sin(dist * 11.0)
    shade = 0.022 * rays[idx] * radial_var + 0.018 * np.cos(2 * (theta - 0.5))
    shade += 0.012 * np.clip((0.55 - dist) / 0.01, 0, 1)
    bg = np.array([0.835, 0.840, 0.852], np.float32)[None, None, :] + shade[..., None]
    fg = np.array([0.055, 0.055, 0.06], np.float32)
    rgb = bg * (1 - ink[..., None]) + fg[None, None, :] * ink[..., None]
    return save_image(rgb, "dial")


def build_lid_chapter_images(size=2048, ss=2):
    """Lid front: engraved numerals + beaded rings. Returns (base colour, normal) spanning the lid (2R)."""
    n = size * ss
    c, rad = n / 2, n / 2
    yy, xx = np.mgrid[0:n, 0:n] + 0.5
    dist = np.hypot(xx - c, yy - c) / rad * R
    theta = np.arctan2(xx - c, yy - c)
    ink = np.zeros((n, n), np.float32)
    mid = (LID_CHAPTER[0] + 0.0006 + LID_CHAPTER[1] - 0.0008) / 2
    glyph_h = 0.0031 / R * rad
    draw_numerals(ink, c, mid / R * rad - glyph_h / 2, glyph_h, gap=0.08)
    beads = np.zeros((n, n), np.float32)
    for r_b, count in ((LID_CHAPTER[0] + 0.0004, 96), (LID_CHAPTER[1] - 0.0004, 160)):
        pitch = 2 * math.pi / count
        dth = (theta + math.pi) % pitch - pitch / 2
        d = np.hypot(dist - r_b, dth * r_b) / 0.00026
        np.maximum(beads, np.clip(1 - d * d, 0, 1) ** 0.5, out=beads)
    ink = ink.reshape(size, ss, size, ss).mean(axis=(1, 3))
    beads = beads.reshape(size, ss, size, ss).mean(axis=(1, 3))
    th = theta.reshape(size, ss, size, ss)[:, 0, :, 0]
    shade = 0.03 * np.cos(th * 2) + 0.01 * np.cos(th * 360)
    base = np.array([0.80, 0.81, 0.84], np.float32)[None, None, :] + shade[..., None]
    col = save_image(base * (1 - 0.6 * ink[..., None]), "lid-chapter")
    nrm = normal_map(beads * 1.2 - ink * 0.8, "lid-chapter-normal", 6.0)
    return col, nrm


# ---------------------------------------------------------------- bezel relief (from the photo)
class Relief:
    """Bezel height/cavity strips: x = angle clockwise from 12 (0..1), y = u inner->outer (row 0 = u 0)."""

    def __init__(self):
        self.h = load_gray(os.path.join(ORN_DIR, "bezel-height.png"))
        self.cav = load_gray(os.path.join(ORN_DIR, "bezel-cavity.png"))
        self.geo = blur(self.h, 2.6, 1.7)  # what the mesh can hold; the rest goes to the normal map

    def sample(self, a, u):
        hh, ww = self.geo.shape
        x = (a % 1.0) * ww
        y = min(max(u, 0.0), 1.0) * (hh - 1)
        x0, y0 = int(math.floor(x)), int(math.floor(y))
        fx, fy = x - x0, y - y0
        g = lambda yy, xx: self.geo[min(yy, hh - 1), xx % ww]
        return ((g(y0, x0) * (1 - fx) + g(y0, x0 + 1) * fx) * (1 - fy)
                + (g(y0 + 1, x0) * (1 - fx) + g(y0 + 1, x0 + 1) * fx) * fy)

    def material(self):
        detail = blur(self.h, 0.7, 0.5) - blur(self.h, 3.0, 2.0)
        nrm = normal_map(detail, "bezel-normal", 4.0)
        # the photo's tones as they were shot (sRGB), slightly cool like the rest of the silver
        col = save_image((0.10 + 0.90 * self.cav)[..., None] * np.array([0.96, 0.97, 1.0], np.float32), "bezel-color")
        return material("SilverOrnament", (1, 1, 1), 1.0, 0.24, image=col, normal_image=nrm)


def case_front_profile():
    """(r, y, u) from the dial edge over the rehaut, bead, ornament dome and outer rim; u None = no relief."""
    f = -H
    prof = [(DIAL_R - 0.0002, DIAL_Y + 0.0004, None), (DIAL_R, DIAL_Y - 0.00005, None)]
    for i in range(1, 9):  # rehaut: polished slope up to the bead
        t = i / 8
        prof.append((DIAL_R + (FLANGE_R - DIAL_R) * t,
                     DIAL_Y + (f - 0.0006 - DIAL_Y) * math.sin(t * math.pi / 2), None))
    n = 100
    for i in range(1, n + 1):
        u = i / n
        if u <= ORN_U[0]:      # polished bead
            y = f - 0.0006 - 0.00035 * math.sin(math.pi * u / ORN_U[0])
        elif u <= ORN_U[1]:    # ornament dome
            y = f - 0.0006 - 0.0006 * math.sin(math.pi * (u - ORN_U[0]) / (ORN_U[1] - ORN_U[0]))
        else:                  # outer rim rolls over to the side
            t = (u - ORN_U[1]) / (1 - ORN_U[1])
            y = f - 0.0006 - 0.0005 * math.sin(0.6 * math.pi * t) + 0.0021 * t ** 3
        prof.append((FLANGE_R + (R + 0.0004 - FLANGE_R) * u, y, u))
    return prof


def build_case(silver, ornament, relief):
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    front = case_front_profile()
    rest = [(R + 0.0006, -H * 0.3, None), (R + 0.0006, H * 0.3, None), (R + 0.0004, H - 0.0012, None),
            (R - 0.0006, H - 0.0003, None), (R - 0.0022, H + 0.0002, None), (R - 0.0035, H + 0.0002, None),
            (R - 0.0035, H - 0.0012, None), (DIAL_R, H - 0.0012, None)]
    prof = front + rest
    n = len(prof)
    rings = []
    for i in range(CASE_SEG):
        a = i / CASE_SEG
        s, c = math.sin(2 * math.pi * a), math.cos(2 * math.pi * a)
        ring = []
        for r, y, u in prof:
            if u is not None and ORN_U[0] - 0.02 < u < ORN_U[1] + 0.02:
                y -= DISP * relief.sample(a, u)
            ring.append(bm.verts.new((r * s, y, r * c)))
        rings.append(ring)
    for i in range(CASE_SEG):
        a, b = rings[i], rings[(i + 1) % CASE_SEG]
        ua, ub = i / CASE_SEG, (i + 1) / CASE_SEG
        for j in range(n - 1):
            f = bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))  # normal faces the viewer on the front
            uj, uk = prof[j][2], prof[j + 1][2]
            if uj is not None and uk is not None:
                f.material_index = 1
                for loop, (uu, vv) in zip(f.loops, ((ua, uj), (ub, uj), (ub, uk), (ua, uk))):
                    loop[uv_layer].uv = (uu, 1 - vv)
    bm.normal_update()
    ob = new_object("Case", bm, smooth_angle=70, material=silver)
    ob.data.materials.append(ornament)
    return ob


def build_pendant(mat):
    """Stepped neck, oblate barrel with side knobs (part of the case on the reference)."""
    bm = bmesh.new()
    lathe_z(bm, [
        (0.0021, R - 0.0008), (0.0021, R + 0.0003), (0.0027, R + 0.0005), (0.0027, R + 0.0012),
        (0.0019, R + 0.0014), (0.0017, R + 0.0019), (0.0022, R + 0.0022), (0.0022, R + 0.0027),
        (0.0018, R + 0.0029), (0.0018, BC - BARREL_HH + 0.0002),
    ], 48)
    prof = [(BARREL_R * math.sin(math.pi * k / 16) + 1e-5, BC - BARREL_HH * math.cos(math.pi * k / 16))
            for k in range(17)]
    lathe_z(bm, prof, 64)
    for side in (-1, 1):
        cylinder(bm, 0.0007, 0, KNOB_X - BARREL_R + 0.0004, 16,
                 matrix=Matrix.Translation((side * (BARREL_R - 0.0004), 0, BC)) @
                 Matrix.Rotation(side * math.pi / 2, 4, "Y"))
        ellipsoid(bm, (side * KNOB_X, 0, BC), (KNOB_R, KNOB_R, KNOB_R), 24, 12)
    return bm


def build_case_with_pendant(silver, ornament, relief):
    case = build_case(silver, ornament, relief)
    pend = bpy.data.meshes.new("pendant")
    bm = build_pendant(silver)
    bm.to_mesh(pend)
    bm.free()
    for p in pend.polygons:
        p.use_smooth = True
    pend.set_sharp_from_angle(angle=math.radians(40))
    bmc = bmesh.new()
    bmc.from_mesh(case.data)
    bmc.from_mesh(pend)  # material index 0 (Silver)
    bmc.to_mesh(case.data)
    bmc.free()
    bpy.data.meshes.remove(pend)
    return case


def build_back(mat):
    bm = bmesh.new()
    lathe(bm, [(0.0, H + 0.0003), (R - 0.0036, H + 0.0003), (R - 0.0036, H - 0.0013), (0.0, H - 0.0013)])
    ob = new_object("Back", bm, smooth_angle=30, material=mat)
    planar_uv(ob, R - 0.0036)
    return ob


def build_lid(mat, glass_mat, chapter_mat, ornament):
    """Half-hunter lid: domed crystal window, engraved Roman chapter ring, relief band, polished rim.
    The pivot sits on the 6 o'clock hinge line; the hinge itself is not modelled."""
    bm = bmesh.new()
    f = -H - BEZ
    c0, c1 = LID_CHAPTER
    a0, a1 = LID_ACANTHUS
    outer = [(R + 0.0005, f + 0.0010), (R + 0.0006, f - 0.0008), (R - 0.0004, f - 0.0016),
             (a1, f - 0.0018), ((a0 + a1) / 2, f - 0.0026), (a0 + 0.0002, f - 0.0023),
             (a0, f - 0.0022), (c1, f - 0.0023), (c0, f - 0.0028),
             (c0 - 0.0001, f - 0.0029), (WIN_R + 0.0004, f - 0.0031), (WIN_R, f - 0.0028)]
    inner = [(WIN_R, f - 0.0020), (WIN_R + 0.0012, f - 0.0018), (0.020, f - 0.0014),
             (R - 0.0016, f - 0.0010), (R - 0.0001, f - 0.0004), (R - 0.0001, f + 0.0010)]
    # band needs density for the relief texture to sit on a smooth dome
    lathe(bm, outer + inner, segments=192)
    cylinder(bm, 0.0011, R - 0.0002, R + 0.0014, 16, matrix=Matrix.Translation((0, f - 0.0008, 0)))  # thumb catch
    before = set(bm.faces)
    dome = [(0.0, f - 0.0052)]  # high crystal: a curved highlight has to slide over it
    for k in range(1, 13):
        t = k / 12
        dome.append((WIN_R * 1.02 * math.sin(t * math.pi / 2), f - 0.0028 - 0.0024 * math.cos(t * math.pi / 2)))
    dome += [(WIN_R * 1.02, f - 0.0024), (0.0, f - 0.0024)]
    lathe(bm, dome, segments=96)
    for face in bm.faces:
        if face not in before:
            face.material_index = 1
    bmesh.ops.translate(bm, verts=bm.verts, vec=-HINGE_POS)
    ob = new_object("Lid", bm, location=HINGE_POS, smooth_angle=35, material=mat)
    ob.data.materials.append(glass_mat)
    ob.data.materials.append(chapter_mat)
    ob.data.materials.append(ornament)
    uv = ob.data.uv_layers.new(name="UVMap")
    me = ob.data
    for poly in me.polygons:
        cc = poly.center + HINGE_POS
        r = math.hypot(cc.x, cc.z)
        front = poly.normal.y < -0.3
        if poly.material_index == 0 and front and WIN_R < r < LID_CHAPTER[1]:
            poly.material_index = 2
        elif poly.material_index == 0 and front and a0 < r < a1:
            poly.material_index = 3
        cos = [me.vertices[me.loops[li].vertex_index].co + HINGE_POS for li in poly.loop_indices]
        if poly.material_index == 3:
            angs = [(math.atan2(co.x, co.z) / (2 * math.pi)) % 1.0 for co in cos]
            if max(angs) - min(angs) > 0.5:
                angs = [x + 1.0 if x < 0.5 else x for x in angs]
            for li, co, ang in zip(poly.loop_indices, cos, angs):
                u = ORN_U[0] + (ORN_U[1] - ORN_U[0]) * (math.hypot(co.x, co.z) - a0) / (a1 - a0)
                uv.data[li].uv = (ang, 1 - u)
        else:
            for li, co in zip(poly.loop_indices, cos):
                uv.data[li].uv = (0.5 + co.x / (2 * R), 0.5 + co.z / (2 * R))
    return ob


def build_crown(mat):
    """Melon-fluted bulb with a cylindrical button on top (reference)."""
    bm = bmesh.new()
    z0, z1 = CROWN_BASE, CROWN_TOP - 0.0017
    prof = [(0.0014, z0), (0.0016, z0 + 0.0002)]
    for k in range(1, 12):
        t = k / 12
        prof.append((0.0016 + 0.0024 * math.sin(math.pi * t) ** 0.8, z0 + 0.0002 + (z1 - z0 - 0.0002) * t))
    prof += [(0.0017, z1), (0.0019, z1 + 0.0002), (0.0019, CROWN_TOP - 0.0004), (0.0017, CROWN_TOP - 0.0001),
             (0.0012, CROWN_TOP)]
    ribs = 26

    def flutes(a, z):
        if z0 + 0.0003 < z < z1 - 0.0001:
            return 1.0 - 0.07 * (1 - abs(math.cos(a * ribs / 2))) ** 1.5
        return 1.0
    lathe_z(bm, prof, ribs * 8, modulate=flutes)
    return new_object("Crown", bm, smooth_angle=70, material=mat)


def build_bow(mat):
    """Big round bow over the crown; its ends turn in to the knobs on the barrel."""
    bm = bmesh.new()
    path = []
    a0 = math.radians(-6)
    steps = 96
    for i in range(steps + 1):
        a = a0 + (math.pi - 2 * a0) * i / steps
        path.append(Vector((BOW_R * math.cos(a), 0, BC + BOW_R * math.sin(a))))
    end_in = lambda s: [Vector((s * (BOW_R - 0.0008), 0, BC - 0.0011)), Vector((s * (KNOB_X + 0.0007), 0, BC - 0.0002))]
    path = list(reversed(end_in(1))) + path + end_in(-1)
    torus_along(bm, path, BOW_WIRE, 16, closed=False)
    return new_object("Bow", bm, smooth_angle=60, material=mat)


def build_chain(mat):
    bm = bmesh.new()
    link = stadium_path(LINK_A, LINK_STRAIGHT, 8)
    half = LINK_A + LINK_STRAIGHT / 2
    bow_top = BC + BOW_R
    first = bow_top - (BOW_WIRE + LINK_R) + half
    count = round(CHAIN_LENGTH / LINK_PITCH)
    for i in range(count):
        m = Matrix.Translation((0, 0, first + i * LINK_PITCH))
        if i % 2 == 0:
            m = m @ Matrix.Rotation(math.pi / 2, 4, "Z")
        torus_along(bm, link, LINK_R, 8, matrix=m)
    top = first + (count - 1) * LINK_PITCH + half
    return new_object("Chain", bm, smooth_angle=70, material=mat), top


def build_dial(mat, silver):
    bm = bmesh.new()
    rim = [bm.verts.new((DIAL_R * math.cos(2 * math.pi * i / SEG), 0, DIAL_R * math.sin(2 * math.pi * i / SEG)))
           for i in range(SEG)]
    centre = bm.verts.new((0, 0, 0))
    for i in range(SEG):
        bm.faces.new((centre, rim[i], rim[(i + 1) % SEG]))
    # centre cap over the hand stack (static, rotationally symmetric)
    before = set(bm.faces)
    top = HAND_Y[1] - DIAL_Y - 0.0007
    cap = [(0.0, top)] + [(0.00085 * math.sin(math.pi / 2 * k / 6), top + 0.0005 * (1 - math.cos(math.pi / 2 * k / 6)))
                          for k in range(1, 7)] + [(0.00085, 0.0), (0.0, 0.0)]
    lathe(bm, cap, segments=48)
    for face in bm.faces:
        if face not in before:
            face.material_index = 1
    ob = new_object("Dial", bm, location=(0, DIAL_Y, 0), material=mat)
    ob.data.materials.append(silver)
    for p in ob.data.polygons:
        p.use_smooth = p.material_index == 1
    planar_uv(ob, DIAL_R)
    return ob


# ---------------------------------------------------------------- hands (raster -> contour -> mesh)
HAND_PX = 0.0007  # raster cell in dial radii


def hand_mask(length, c, s, needle_w):
    """Louis XV hand like the reference: collar, tapered stem, pierced loop with curls and spurs,
    a small lozenge, then a long needle. Units: dial radii, +z = 12 o'clock."""
    x0, z0 = -0.16, -0.08
    xs = x0 + HAND_PX * (np.arange(int(0.32 / HAND_PX)) + 0.5)
    zs = z0 + HAND_PX * (np.arange(int((length + 0.12) / HAND_PX)) + 0.5)
    X, Z = np.meshgrid(xs, zs)
    F = np.zeros(X.shape, np.float32)
    aa = lambda d: np.clip(d / HAND_PX + 0.5, 0, 1)

    def add(v):
        np.maximum(F, v, out=F)

    def disk(cx, cz, r):
        add(aa(r - np.hypot(X - cx, Z - cz)))

    def ring(cx, cz, ro, ri):
        d = np.hypot(X - cx, Z - cz)
        add(np.minimum(aa(ro - d), aa(d - ri)))

    def taper(za, zb, wa, wb):
        t = np.clip((Z - za) / (zb - za), 0, 1)
        w = wa + (wb - wa) * t
        add(np.minimum(aa(w / 2 - np.abs(X)), np.minimum(aa(Z - za), aa(zb - Z))))

    def poly(pts):
        m = np.ones(X.shape, np.float32)
        area = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1]
                   for i in range(len(pts)))
        sg = 1 if area > 0 else -1
        for i in range(len(pts)):
            (ax, az), (bx, bz) = pts[i], pts[(i + 1) % len(pts)]
            ln = math.hypot(bx - ax, bz - az)
            m = np.minimum(m, aa(sg * ((bx - ax) * (Z - az) - (bz - az) * (X - ax)) / ln))
        add(m)

    disk(0, 0, 0.065)                                   # collar
    taper(0, c - 0.03 * s, 0.034 * s, 0.022 * s)       # stem
    ring(0, c, 0.050 * s, 0.031 * s)                   # pierced loop
    for sd in (-1, 1):
        ring(sd * 0.052 * s, c + 0.028 * s, 0.025 * s, 0.012 * s)   # curls
        poly([(sd * 0.030 * s, c - 0.036 * s), (sd * 0.078 * s, c - 0.060 * s), (sd * 0.044 * s, c - 0.008 * s)])
        poly([(sd * 0.060 * s, c + 0.046 * s), (sd * 0.088 * s, c + 0.070 * s), (sd * 0.068 * s, c + 0.024 * s)])
    poly([(0, c + 0.040 * s), (0.026 * s, c + 0.078 * s), (0, c + 0.118 * s), (-0.026 * s, c + 0.078 * s)])  # lozenge
    taper(c + 0.10 * s, length - 0.035, needle_w, needle_w * 0.45)
    poly([(-needle_w * 0.225, length - 0.036), (needle_w * 0.225, length - 0.036), (0, length)])
    return F, x0, z0


def contours(F, iso=0.5):
    """Marching squares -> closed loops in (row, col) grid coordinates."""
    F = np.pad(F, 1)
    b = (F > iso).astype(np.uint8)
    idx = b[:-1, :-1] | (b[:-1, 1:] << 1) | (b[1:, 1:] << 2) | (b[1:, :-1] << 3)
    T = lambda i, j: ("h", i, j)
    Rr = lambda i, j: ("v", i, j + 1)
    B = lambda i, j: ("h", i + 1, j)
    L = lambda i, j: ("v", i, j)
    table = {1: [(T, L)], 2: [(T, Rr)], 3: [(L, Rr)], 4: [(Rr, B)], 5: [(T, L), (Rr, B)], 6: [(T, B)],
             7: [(L, B)], 8: [(L, B)], 9: [(T, B)], 10: [(T, Rr), (L, B)], 11: [(Rr, B)], 12: [(L, Rr)],
             13: [(T, Rr)], 14: [(T, L)]}
    adj = {}
    for i, j in zip(*np.nonzero((idx > 0) & (idx < 15))):
        for e0, e1 in table[int(idx[i, j])]:
            k0, k1 = e0(i, j), e1(i, j)
            adj.setdefault(k0, []).append(k1)
            adj.setdefault(k1, []).append(k0)

    def point(k):
        kind, i, j = k
        if kind == "h":
            a, c = F[i, j], F[i, j + 1]
            return (i, j + (iso - a) / (c - a))
        a, c = F[i, j], F[i + 1, j]
        return (i + (iso - a) / (c - a), j)

    loops, seen = [], set()
    for start in adj:
        if start in seen:
            continue
        loop, prev, cur = [], None, start
        while cur not in seen:
            seen.add(cur)
            loop.append(point(cur))
            nxt = [k for k in adj[cur] if k != prev and k not in seen]
            if not nxt:
                break
            prev, cur = cur, nxt[0]
        if len(loop) > 4:
            loops.append(loop)
    return loops


def build_hand(name, y, length, c, s, needle_w, mat):
    F, x0, z0 = hand_mask(length, c, s, needle_w)
    cu = bpy.data.curves.new(name + "Outline", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = 0.000125
    for loop in contours(F):
        pts, last = [], None
        for row, col in loop:  # (row, col) in padded grid
            p = ((x0 + (col - 0.5) * HAND_PX) * DIAL_R, (z0 + (row - 0.5) * HAND_PX) * DIAL_R)
            if last is None or math.hypot(p[0] - last[0], p[1] - last[1]) > 0.0035 * DIAL_R:
                pts.append(p)
                last = p
        if len(pts) < 4:
            continue
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for k, (px_, pz) in enumerate(pts):
            sp.points[k].co = (px_, pz, 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new(name + "Tmp", cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    bpy.data.curves.remove(cu)
    me.transform(Matrix.Rotation(math.pi / 2, 4, "X"))  # curve plane XY -> dial plane XZ
    me.name = name
    ob = bpy.data.objects.new(name, me)
    ob.location = (0, y, 0)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    return ob


def build_hands(mat):
    hour = build_hand("HourHand", HAND_Y[0], 0.82, 0.31, 1.5, 0.026, mat)
    minute = build_hand("MinuteHand", HAND_Y[1], 0.90, 0.42, 1.5, 0.020, mat)
    # The reference has no seconds hand; the node stays for the rig contract (spec §9).
    second = bpy.data.objects.new("SecondHand", None)
    second.location = (0, HAND_Y[2], 0)
    bpy.context.scene.collection.objects.link(second)
    return hour, minute, second


def build_glass(mat):
    bm = bmesh.new()
    prof = []
    for i in range(9):
        t = i / 8
        r = (FLANGE_R - 0.0002) * (1 - t)
        prof.append((r, -H - 0.0002 - 0.0012 * math.sin(t * math.pi / 2)))
    inner = [(r, y + 0.0003) for r, y in reversed(prof)]
    lathe(bm, prof + inner, segments=96)
    return new_object("Glass", bm, smooth_angle=80, material=mat)


# ---------------------------------------------------------------- main
def build():
    reset_scene()
    silver_rgb = (0.80, 0.81, 0.84)
    silver = material("Silver", silver_rgb, 1.0, 0.18)
    dial_mat = material("DialSilver", (1, 1, 1), 0.55, 0.35, image=build_dial_image())
    black = material("HandBlack", (0.012, 0.012, 0.014), 0.4, 0.3)
    glass = material("Glass", (1, 1, 1), 0.0, 0.02, transmission=1.0)
    relief = Relief()
    ornament = relief.material()

    case = build_case_with_pendant(silver, ornament, relief)
    back = build_back(silver)
    chap_col, chap_nrm = build_lid_chapter_images()
    chapter = material("LidChapter", (1, 1, 1), 1.0, 0.34, image=chap_col, normal_image=chap_nrm)
    lid = build_lid(silver, glass, chapter, ornament)
    crown = build_crown(silver)
    bow = build_bow(silver)
    chain, top = build_chain(silver)
    dial = build_dial(dial_mat, silver)
    hands = build_hands(black)
    glass_ob = build_glass(glass)

    pivot = bpy.data.objects.new("PendulumPivot", None)
    pivot.empty_display_type = "PLAIN_AXES"
    pivot.empty_display_size = 0.01
    pivot.location = (0, 0, top)
    bpy.context.scene.collection.objects.link(pivot)
    bpy.context.view_layer.update()
    for ob in (case, back, lid, crown, bow, chain, dial, *hands, glass_ob):
        ob.parent = pivot
        ob.matrix_parent_inverse = pivot.matrix_world.inverted()
    bpy.context.view_layer.update()
    print("built watch; pivot z =", round(top, 4))
    return pivot


def export(path=os.path.join(OUT_DIR, "watch-raw.glb")):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=True)
    print("exported", path)


if globals().get("BUILD_WATCH_AUTORUN", True):
    build()
    if "--export" in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT_DIR, "watch.blend"))
        export()
