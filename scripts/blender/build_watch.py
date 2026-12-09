"""Builds the base pocket-watch model from an empty scene (spec §9).

Run inside Blender (via Blender MCP):
    exec(open(r"<repo>/scripts/blender/build_watch.py", encoding="utf-8").read())

Units are metres. The dial faces -Y (Blender Front view), 12 o'clock is +Z.
Every part is parented to the `PendulumPivot` empty at the top end of the chain.
Once the user has hand-edited the .blend, do NOT re-run this script on it.
"""
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

# ---------------------------------------------------------------- constants
CASE_DIAMETER = 0.050
CASE_THICKNESS = 0.014
CHAIN_LENGTH = 0.40
HINGE = "6"  # lid hinge at 6 o'clock, lid opens downward

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(
    globals().get("__file__", r"C:/Users/qqq73/OneDrive/Desktop/포트폴리오/scripts/blender/build_watch.py")))))
OUT_DIR = os.path.join(REPO, "assets-src", "watch")
ORNAMENT = os.path.join(REPO, "assets-src", "ornament", "acanthus-height.png")
DIAL_TEX_SIZE = 2048
SEG = 96  # lathe segments

R = CASE_DIAMETER / 2          # 0.025
H = CASE_THICKNESS / 2         # 0.007
DIAL_R = R * 0.74              # 0.0185 — leaves a wide engraved bezel (reference image)
BEZEL_IN = DIAL_R + 0.0009     # inner edge of the ornamented bezel band
BEZ = 0.0014                   # how far the bezel crown stands proud of the case front
DIAL_Y = -H * 0.57             # dial plane, recessed behind the glass
HAND_Y = (DIAL_Y - 0.0004, DIAL_Y - 0.0008, DIAL_Y - 0.0012)  # hour, minute, second
HAND_SCALE = DIAL_R / 0.0205   # hand outlines below are drawn for a 20.5 mm dial
HINGE_POS = Vector((0.0, -H - BEZ - 0.0010, -R - 0.0008))
BULB_C = R + 0.0034            # pendant bulb centre (z)
PENDANT_TOP = R + 0.0062
CROWN_TOP = PENDANT_TOP + 0.0052
BOW_C = Vector((0.0, 0.0, BULB_C + 0.0004))
BOW_MAJOR, BOW_MINOR = 0.0090, 0.0012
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


def lathe(bm, profile, segments=SEG, closed=True, axis="Y"):
    """Revolve a (radius, height) profile around the Y (or Z) axis."""
    rings = []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        c, s = math.cos(a), math.sin(a)
        if axis == "Y":
            rings.append([bm.verts.new((r * c, h, r * s)) for r, h in profile])
        else:
            rings.append([bm.verts.new((r * c, r * s, h)) for r, h in profile])
    n = len(profile)
    for i in range(segments):
        a, b = rings[i], rings[(i + 1) % segments]
        for j in range(n if closed else n - 1):
            k = (j + 1) % n
            bm.faces.new((a[j], b[j], b[k], a[k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def cylinder(bm, radius, z0, z1, segments=32, radii=None, matrix=None):
    """Capped cylinder along Z; optional per-vertex radii for fluting."""
    radii = radii or [radius] * segments
    pts = [(radii[i] * math.cos(2 * math.pi * i / segments),
            radii[i] * math.sin(2 * math.pi * i / segments)) for i in range(segments)]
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
    modulate(theta) scales the radius per angle (e.g. melon ribs)."""
    rings = []
    for r, z in profile:
        ring = []
        for i in range(segments):
            a = 2 * math.pi * i / segments
            k = modulate(a) if modulate else 1.0
            ring.append(bm.verts.new((r * k * math.cos(a), r * k * math.sin(a), z)))
        rings.append(ring)
    for lo, hi in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def ball(bm, centre, radius, segments=16):
    prof = [(radius * math.sin(math.pi * k / 8) + 1e-6, -radius * math.cos(math.pi * k / 8)) for k in range(9)]
    start = len(bm.verts)
    lathe_z(bm, prof, segments)
    bm.verts.ensure_lookup_table()
    bmesh.ops.translate(bm, verts=bm.verts[start:], vec=centre)


def torus_along(bm, path, tube_r, tube_seg=8, matrix=None, closed=True):
    """Sweep a circle along a polyline lying in the XZ plane (list of Vector)."""
    n = len(path)
    rings = []
    ref = Vector((0, 1, 0))  # plane normal: a fixed reference keeps the tube from twisting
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
    if not closed:  # end caps (hidden under the bow's ball ends)
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])


def stadium_path(a, straight, steps=8):
    """Closed stadium centreline in the XZ plane, long axis along Z."""
    pts = []
    for i in range(steps + 1):  # top semicircle
        t = math.pi * i / steps
        pts.append(Vector((a * math.cos(t), 0, straight / 2 + a * math.sin(t))))
    for i in range(steps + 1):  # bottom semicircle
        t = math.pi + math.pi * i / steps
        pts.append(Vector((a * math.cos(t), 0, -straight / 2 + a * math.sin(t))))
    return pts


def extruded_poly(bm, pts, y0, thickness):
    """Extrude a convex 2D polygon given in (x, z) along -Y from y0."""
    front = [bm.verts.new((x, y0 - thickness, z)) for x, z in pts]
    back = [bm.verts.new((x, y0, z)) for x, z in pts]
    n = len(pts)
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[j], front[i], back[i], back[j]))


def circle_pts(cx, cz, r, n=24):
    return [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def lozenge_pts(z0, z1, width, n=12, power=0.8):
    left, right = [], []
    for i in range(n + 1):
        s = i / n
        w = width / 2 * math.sin(math.pi * s) ** power
        z = z0 + (z1 - z0) * s
        right.append((w, z))
        left.append((-w, z))
    return right + list(reversed(left[1:-1]))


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


# ---------------------------------------------------------------- dial texture
def _fill_quad(canvas, quad):
    """Rasterise a convex quad (pixel coords, counter-clockwise) into canvas (max-combine)."""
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
    """Quad for a straight stroke from p0 to p1 (glyph units)."""
    d = (p1[0] - p0[0], p1[1] - p0[1])
    ln = math.hypot(*d)
    nx, ny = -d[1] / ln * width / 2, d[0] / ln * width / 2
    return [(p0[0] + nx, p0[1] + ny), (p0[0] - nx, p0[1] - ny), (p1[0] - nx, p1[1] - ny), (p1[0] + nx, p1[1] + ny)]


def _rect(cx, cy, w, h):
    return [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]


THICK, THIN, SERIF_W, SERIF_H = 0.15, 0.06, 0.40, 0.055
GLYPH_W = {"I": 0.40, "V": 0.74, "X": 0.74}


def glyph_quads(ch, x):
    """Serif Roman numeral strokes, glyph height 1, left edge at x."""
    w = GLYPH_W[ch]
    c = x + w / 2
    if ch == "I":
        return [_rect(c, 0.5, THICK, 1.0), _rect(c, 1 - SERIF_H / 2, SERIF_W, SERIF_H), _rect(c, SERIF_H / 2, SERIF_W, SERIF_H)]
    if ch == "V":
        return [_stroke((c - 0.30, 1.0), (c, 0.0), THICK), _stroke((c + 0.30, 1.0), (c, 0.0), THIN),
                _rect(c - 0.30, 1 - SERIF_H / 2, 0.30, SERIF_H), _rect(c + 0.30, 1 - SERIF_H / 2, 0.24, SERIF_H)]
    if ch == "X":
        return [_stroke((c - 0.28, 1.0), (c + 0.28, 0.0), THICK), _stroke((c + 0.28, 1.0), (c - 0.28, 0.0), THIN),
                _rect(c - 0.28, 1 - SERIF_H / 2, 0.28, SERIF_H), _rect(c + 0.28, 1 - SERIF_H / 2, 0.24, SERIF_H),
                _rect(c - 0.28, SERIF_H / 2, 0.24, SERIF_H), _rect(c + 0.28, SERIF_H / 2, 0.28, SERIF_H)]
    raise ValueError(ch)


ROMAN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]  # watchmaker's IIII


def build_dial_image(size=DIAL_TEX_SIZE, ss=2):
    n = size * ss
    ink = np.zeros((n, n), np.float32)
    c = n / 2
    rad = n / 2  # dial radius in pixels (texture spans the dial)
    yy, xx = np.mgrid[0:n, 0:n] + 0.5
    dist = np.hypot(xx - c, yy - c) / rad
    theta = np.arctan2(xx - c, yy - c)

    def ring(r0, r1):
        np.maximum(ink, ((dist >= r0) & (dist <= r1)).astype(np.float32), out=ink)

    ring(0.958, 0.964)   # minute track outer line
    ring(0.900, 0.904)   # minute track inner line
    ring(0.548, 0.552)   # border of the guilloche centre
    for m in range(60):
        th = 2 * math.pi * m / 60
        r0, r1, w = (0.880, 0.964, 0.011) if m % 5 == 0 else (0.904, 0.958, 0.0045)
        st, ct = math.sin(th), math.cos(th)
        tx, ty = ct, -st
        p0 = (c + st * r0 * rad, c + ct * r0 * rad)
        p1 = (c + st * r1 * rad, c + ct * r1 * rad)
        hw = w * rad / 2
        _fill_quad(ink, [(p0[0] - tx * hw, p0[1] - ty * hw), (p1[0] - tx * hw, p1[1] - ty * hw),
                         (p1[0] + tx * hw, p1[1] + ty * hw), (p0[0] + tx * hw, p0[1] + ty * hw)])
    glyph_h = 0.165 * rad
    r_base = 0.665 * rad
    for hour, text in enumerate(ROMAN):
        th = 2 * math.pi * hour / 12
        rx, ry = math.sin(th), math.cos(th)     # radial (glyph up)
        tx, ty = math.cos(th), -math.sin(th)    # tangential (glyph right)
        gap = 0.05
        total = sum(GLYPH_W[ch] for ch in text) + gap * (len(text) - 1)
        x = -total / 2
        for ch in text:
            for quad in glyph_quads(ch, x):
                pts = []
                for gx, gy in quad:
                    px = c + rx * (r_base + gy * glyph_h) + tx * gx * glyph_h
                    py = c + ry * (r_base + gy * glyph_h) + ty * gx * glyph_h
                    pts.append((px, py))
                _fill_quad(ink, pts)
            x += GLYPH_W[ch] + gap
    # guilloche centre: fine sunburst rays crossed by a wavy "barleycorn" weave
    rays = 0.5 + 0.5 * np.cos(theta * 144)
    weave = 0.5 + 0.5 * np.cos(dist * 150 + 5 * np.cos(theta * 24))
    guil = (0.55 * rays + 0.45 * weave) * (dist < 0.548)
    # brushed sunray sheen on the chapter ring
    sheen = (0.5 + 0.5 * np.cos(theta * 2)) * (dist >= 0.552)
    shade = guil * -0.13 + sheen * 0.025
    ink = ink.reshape(size, ss, size, ss).mean(axis=(1, 3))
    shade = shade.reshape(size, ss, size, ss).mean(axis=(1, 3))
    bg = np.array([0.90, 0.905, 0.915], np.float32)[None, None, :] + shade[..., None]
    fg = np.array([0x11 / 255] * 3, np.float32)
    rgb = bg * (1 - ink[..., None]) + fg[None, None, :] * ink[..., None]
    rgba = np.concatenate([np.clip(rgb, 0, 1), np.ones((size, size, 1))], axis=2).astype(np.float32)
    img = bpy.data.images.new("DialTex", size, size, alpha=False)
    img.colorspace_settings.name = "sRGB"
    img.pixels.foreach_set(rgba.ravel())
    os.makedirs(os.path.join(OUT_DIR, "textures"), exist_ok=True)
    img.filepath_raw = os.path.join(OUT_DIR, "textures", "dial.png")
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


# ---------------------------------------------------------------- parts
def build_case(mat):
    bm = bmesh.new()
    f = -H  # case front plane; the bezel rises BEZ in front of it
    lathe(bm, [
        (DIAL_R, -H + 0.0012), (DIAL_R + 0.0002, f - 0.0002), (DIAL_R + 0.0005, f - 0.0006),  # inner bead
        (BEZEL_IN, f - 0.0007),
        (BEZEL_IN + 0.0012, f - BEZ * 0.9), (R - 0.0030, f - BEZ), (R - 0.0012, f - BEZ * 0.75),
        (R - 0.0002, f - BEZ * 0.25), (R + 0.0004, f + 0.0012),
        (R + 0.0006, -H * 0.3), (R + 0.0006, H * 0.3), (R + 0.0004, H - 0.0012),
        (R - 0.0006, H - 0.0003), (R - 0.0022, H + 0.0002), (R - 0.0035, H + 0.0002),
        (R - 0.0035, H - 0.0012), (DIAL_R, H - 0.0012),
    ], segments=128)
    # pendant: neck, bulb (ornamented in the reference), collar and crown stem — all around Z
    lathe_z(bm, [
        (0.0026, R - 0.0006), (0.0026, R + 0.0004), (0.0034, R + 0.0010), (0.0044, BULB_C - 0.0008),
        (0.0046, BULB_C), (0.0044, BULB_C + 0.0008), (0.0034, PENDANT_TOP - 0.0018),
        (0.0024, PENDANT_TOP - 0.0012), (0.0028, PENDANT_TOP - 0.0008), (0.0028, PENDANT_TOP - 0.0003),
        (0.0013, PENDANT_TOP), (0.0013, PENDANT_TOP + 0.0008),
    ], 48)
    # hinge knuckles at 6 o'clock (axis X)
    rot = Matrix.Rotation(math.pi / 2, 4, "Y")
    for x in (-0.0040, 0.0040):
        cylinder(bm, 0.0011, -0.0014, 0.0014, 16,
                 matrix=Matrix.Translation(HINGE_POS + Vector((x, 0, 0))) @ rot)
    return new_object("Case", bm, smooth_angle=35, material=mat)


def build_back(mat):
    bm = bmesh.new()
    lathe(bm, [(0.0, H + 0.0003), (R - 0.0036, H + 0.0003), (R - 0.0036, H - 0.0013), (0.0, H - 0.0013)])
    ob = new_object("Back", bm, smooth_angle=30, material=mat)
    planar_uv(ob, R - 0.0036)
    return ob


def build_lid(mat):
    bm = bmesh.new()
    f = -H - BEZ  # the lid closes over the raised bezel
    outer = [(R + 0.0005, f + 0.0010), (R + 0.0006, f - 0.0010), (R - 0.0010, f - 0.0030),
             (R - 0.0050, f - 0.0045), (R - 0.0100, f - 0.0053), (R - 0.0170, f - 0.0058), (0.0, f - 0.0060)]
    inner = [(0.0, f - 0.0052), (R - 0.0170, f - 0.0050), (R - 0.0100, f - 0.0045), (R - 0.0055, f - 0.0037),
             (R - 0.0016, f - 0.0024), (R - 0.0001, f - 0.0006), (R - 0.0001, f + 0.0010)]
    lathe(bm, outer + inner, segments=128)
    # hinge knuckle on the lid (between the case knuckles)
    rot = Matrix.Rotation(math.pi / 2, 4, "Y")
    cylinder(bm, 0.0011, -0.0024, 0.0024, 16, matrix=Matrix.Translation(HINGE_POS) @ rot)
    # thumb catch at 12 o'clock
    cylinder(bm, 0.0011, R - 0.0002, R + 0.0014, 16, matrix=Matrix.Translation((0, f - 0.0008, 0)))
    bmesh.ops.translate(bm, verts=bm.verts, vec=-HINGE_POS)
    ob = new_object("Lid", bm, location=HINGE_POS, smooth_angle=35, material=mat)
    me = ob.data
    uv = me.uv_layers.new(name="UVMap")
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co + HINGE_POS
        uv.data[loop.index].uv = (0.5 + co.x / (2 * R), 0.5 + co.z / (2 * R))
    return ob


def build_crown(mat):
    """Melon-shaped, deeply ribbed crown like the reference."""
    bm = bmesh.new()
    z0 = PENDANT_TOP + 0.0006
    hgt = CROWN_TOP - z0
    prof = [(0.0016, z0), (0.0026, z0 + hgt * 0.12)]
    for k in range(1, 8):
        t = k / 8
        prof.append((0.0026 + 0.0012 * math.sin(math.pi * t), z0 + hgt * (0.12 + 0.70 * t)))
    prof += [(0.0022, z0 + hgt * 0.90), (0.0012, z0 + hgt * 0.97), (0.0004, CROWN_TOP)]
    lathe_z(bm, prof, 96, modulate=lambda a: 1.0 - 0.10 * abs(math.cos(a * 12)))
    return new_object("Crown", bm, smooth_angle=60, material=mat)


def build_bow(mat):
    """Horseshoe bow over the crown, ending in two balls pinned to the pendant bulb."""
    bm = bmesh.new()
    a0, a1, steps = math.radians(-12), math.radians(192), 48
    path = [BOW_C + Vector((BOW_MAJOR * math.cos(a0 + (a1 - a0) * i / steps), 0,
                            BOW_MAJOR * math.sin(a0 + (a1 - a0) * i / steps))) for i in range(steps + 1)]
    torus_along(bm, path, BOW_MINOR, 12, closed=False)
    for end in (path[0], path[-1]):
        ball(bm, end, 0.0019)
        side = 1 if end.x > 0 else -1  # pin from the ball into the bulb (axis X)
        cylinder(bm, 0.0007, 0.0, abs(end.x) - 0.0035, 12,
                 matrix=Matrix.Translation((side * 0.0035, 0, end.z)) @ Matrix.Rotation(side * math.pi / 2, 4, "Y"))
    return new_object("Bow", bm, smooth_angle=60, material=mat)


def build_chain(mat):
    """Interlocking oval links running straight up from the bow; returns (chain, top_z)."""
    bm = bmesh.new()
    link = stadium_path(LINK_A, LINK_STRAIGHT, 8)
    half = LINK_A + LINK_STRAIGHT / 2  # centre -> wire centreline at the end
    bow_top = BOW_C.z + BOW_MAJOR
    first = bow_top - (BOW_MINOR + LINK_R) + half
    count = round(CHAIN_LENGTH / LINK_PITCH)
    for i in range(count):
        m = Matrix.Translation((0, 0, first + i * LINK_PITCH))
        if i % 2 == 0:  # first link perpendicular to the bow plane (XZ)
            m = m @ Matrix.Rotation(math.pi / 2, 4, "Z")
        torus_along(bm, link, LINK_R, 6, matrix=m)
    top = first + (count - 1) * LINK_PITCH + half
    return new_object("Chain", bm, smooth_angle=70, material=mat), top


def build_dial(mat):
    bm = bmesh.new()
    rim = [bm.verts.new((DIAL_R * math.cos(2 * math.pi * i / SEG), DIAL_Y, DIAL_R * math.sin(2 * math.pi * i / SEG)))
           for i in range(SEG)]
    centre = bm.verts.new((0, DIAL_Y, 0))
    for i in range(SEG):
        j = (i + 1) % SEG
        bm.faces.new((centre, rim[i], rim[j]))  # winding -> normal -Y
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, -DIAL_Y, 0))
    ob = new_object("Dial", bm, location=(0, DIAL_Y, 0), material=mat)
    for p in ob.data.polygons:
        p.use_smooth = False
    planar_uv(ob, DIAL_R)
    return ob


def ring_pts(cx, cz, r_out, r_in, n=20):
    """Annulus as convex quads (a pierced loop in a hand)."""
    quads = []
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        quads.append([(cx + r_in * math.cos(a), cz + r_in * math.sin(a)),
                      (cx + r_out * math.cos(a), cz + r_out * math.sin(a)),
                      (cx + r_out * math.cos(b), cz + r_out * math.sin(b)),
                      (cx + r_in * math.cos(b), cz + r_in * math.sin(b))])
    return quads


def build_hand(name, y, parts, mat):
    bm = bmesh.new()
    s = HAND_SCALE
    for pts in parts:
        extruded_poly(bm, [(x * s, z * s) for x, z in pts], 0.0, 0.00025)
    return new_object(name, bm, location=(0, y, 0), material=mat)


def build_hands(mat):
    """Louis XV style hands: pierced loops near the boss, scrolled spade near the tip."""
    hour = build_hand("HourHand", HAND_Y[0], [
        circle_pts(0, 0, 0.0013),
        [(-0.00040, -0.0020), (0.00040, -0.0020), (0.00040, 0.0080), (-0.00040, 0.0080)],
        *ring_pts(0, 0.0046, 0.0013, 0.0007),
        *ring_pts(-0.0011, 0.0060, 0.0007, 0.0003, 14), *ring_pts(0.0011, 0.0060, 0.0007, 0.0003, 14),
        lozenge_pts(0.0068, 0.0102, 0.0024),
        [(-0.00028, 0.0100), (0.00028, 0.0100), (0.0, 0.0116)],
    ], mat)
    minute = build_hand("MinuteHand", HAND_Y[1], [
        circle_pts(0, 0, 0.0011),
        [(-0.00030, -0.0026), (0.00030, -0.0026), (0.00030, 0.0130), (-0.00030, 0.0130)],
        *ring_pts(0, 0.0058, 0.0011, 0.0006),
        *ring_pts(-0.0009, 0.0072, 0.0006, 0.00025, 14), *ring_pts(0.0009, 0.0072, 0.0006, 0.00025, 14),
        lozenge_pts(0.0125, 0.0152, 0.0016),
        [(-0.00020, 0.0150), (0.00020, 0.0150), (0.0, 0.0172)],
    ], mat)
    second = build_hand("SecondHand", HAND_Y[2], [
        circle_pts(0, 0, 0.0008, 16),
        circle_pts(0, -0.0036, 0.0007, 16),
        [(-0.00012, -0.0042), (0.00012, -0.0042), (0.00012, 0.0185), (-0.00012, 0.0185)],
        [(-0.00012, 0.0185), (0.00012, 0.0185), (0.0, 0.0192)],
    ], mat)
    return hour, minute, second


def build_glass(mat):
    bm = bmesh.new()
    prof = []
    for i in range(9):
        t = i / 8
        r = (DIAL_R + 0.0006) * (1 - t)
        prof.append((r, -H + 0.0010 - 0.0022 * math.sin(t * math.pi / 2)))
    inner = [(r, y + 0.0003) for r, y in reversed(prof)]
    lathe(bm, prof + inner, segments=64)
    return new_object("Glass", bm, smooth_angle=80, material=mat)


# ---------------------------------------------------------------- ornament (Step 4)
def height_to_normal(path, strength=6.0):
    """Heightmap (white = raised) -> tangent-space normal map image, tiled horizontally."""
    src = bpy.data.images.load(path, check_existing=True)
    w, h = src.size
    px = np.array(src.pixels[:], np.float32).reshape(h, w, src.channels)[..., :3].mean(axis=2)
    for _ in range(3):  # soften generator noise so the relief reads as smooth repoussé
        px = sum(np.roll(np.roll(px, dy, 0), dx, 1) for dy in (-2, 0, 2) for dx in (-2, 0, 2)) / 9
    dx = (np.roll(px, -1, axis=1) - np.roll(px, 1, axis=1)) * 0.5
    dy = (np.roll(px, -1, axis=0) - np.roll(px, 1, axis=0)) * 0.5
    n = np.stack([-dx * strength, -dy * strength, np.ones_like(px)], axis=2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    rgba = np.concatenate([n * 0.5 + 0.5, np.ones((h, w, 1), np.float32)], axis=2)
    img = bpy.data.images.new("OrnamentNormal", w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = os.path.join(OUT_DIR, "textures", "ornament-normal.png")
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


def apply_ornament(case, lid, silver_rgb):
    """Ornament normal map on the case bezel side band and the lid face (no extra geometry)."""
    if not os.path.exists(ORNAMENT):
        print("ornament: no heightmap yet, skipped")
        return
    nimg = height_to_normal(ORNAMENT)
    mat = material("SilverOrnament", silver_rgb, 1.0, 0.22, normal_image=nimg)
    band_in = R * 0.22  # lid: ornament from a small plain medallion out to the rim
    for ob, repeats in ((case, 12), (lid, 6)):
        me = ob.data
        idx = len(me.materials)
        me.materials.append(mat)
        uv = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
        off = ob.matrix_world.translation
        for p in me.polygons:
            centre = p.center + off
            radial = math.hypot(centre.x, centre.z)
            if ob is case:  # front bezel band (radial mapping) or the side band (axial mapping)
                front = BEZEL_IN < radial < R + 0.0001 and p.normal.y < -0.35
                side = radial > R - 0.0002 and abs(centre.y) < H * 0.8 and abs(p.normal.y) < 0.35
                use = front or side
            else:
                use = radial > band_in and p.normal.y < -0.3
            if not use:
                continue
            p.material_index = idx
            cos = [me.vertices[me.loops[li].vertex_index].co + off for li in p.loop_indices]
            angs = [(math.atan2(co.x, co.z) / (2 * math.pi)) % 1.0 for co in cos]
            if max(angs) - min(angs) > 0.5:  # polygon straddles the seam: unwrap
                angs = [a + 1.0 if a < 0.5 else a for a in angs]
            for li, co, ang in zip(p.loop_indices, cos, angs):
                if ob is case and side:
                    v = 0.5 + co.y / (1.6 * H)
                    uv.data[li].uv = (ang * repeats, v)
                elif ob is case:
                    v = (math.hypot(co.x, co.z) - BEZEL_IN) / (R - BEZEL_IN)
                    uv.data[li].uv = (ang * 9, v)
                else:
                    v = (math.hypot(co.x, co.z) - band_in) / (R - band_in)
                    uv.data[li].uv = (ang * repeats, v)
        print("ornament applied to", ob.name)


# ---------------------------------------------------------------- main
def build():
    reset_scene()
    silver_rgb = (0.80, 0.81, 0.84)
    silver = material("Silver", silver_rgb, 1.0, 0.22)
    dial_img = build_dial_image()
    dial_mat = material("DialSilver", (1, 1, 1), 0.55, 0.35, image=dial_img)
    black = material("HandBlack", (0.012, 0.012, 0.014), 0.4, 0.3)
    glass = material("Glass", (1, 1, 1), 0.0, 0.02, transmission=1.0)

    case = build_case(silver)
    back = build_back(silver)
    lid = build_lid(silver)
    crown = build_crown(silver)
    bow = build_bow(silver)
    chain, top = build_chain(silver)
    dial = build_dial(dial_mat)
    hands = build_hands(black)
    glass_ob = build_glass(glass)
    apply_ornament(case, lid, silver_rgb)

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
