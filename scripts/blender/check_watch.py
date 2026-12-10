"""Pocket-watch spec check (spec §9). Run inside Blender:
    exec(open(r"<repo>/scripts/blender/check_watch.py", encoding="utf-8").read())
Prints MISSING / TRIS / PIVOTS / ORIENT / PARENT, then PASS or FAIL.
"""
import bpy
from mathutils import Vector

REQUIRED = ["PendulumPivot", "Case", "Lid", "Crown", "Bow", "Chain", "Dial",
            "HourHand", "MinuteHand", "SecondHand", "Glass", "Back"]
MAX_TRIS = 600000  # budget lifted for photo-matched detail (user, 2026-12-10)


def tri_count(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    n = 0
    for o in objs:
        if o.type != "MESH":
            continue
        me = o.evaluated_get(dg).to_mesh()
        n += sum(len(p.vertices) - 2 for p in me.polygons)
        o.evaluated_get(dg).to_mesh_clear()
    return n


def dial_normal(dial):
    acc = Vector()
    mw = dial.matrix_world.to_3x3()
    for p in dial.data.polygons:
        acc += (mw @ p.normal) * p.area
    return acc.normalized() if acc.length else acc


def hand_dir(hand):
    """Direction (world) from hand origin to its farthest vertex."""
    o = hand.matrix_world.translation
    far = max((hand.matrix_world @ v.co for v in hand.data.vertices),
              key=lambda p: (p - o).length)
    return (far - o).normalized()


def check():
    objs = {o.name: o for o in bpy.data.objects}
    missing = [n for n in REQUIRED if n not in objs]
    print("MISSING:", missing)
    tris = tri_count([o for o in bpy.data.objects if o.visible_get()])
    print("TRIS:", tris)
    pivots = {n: tuple(round(c, 4) for c in objs[n].matrix_world.translation)
              for n in ("PendulumPivot", "Lid", "HourHand", "MinuteHand", "SecondHand", "Dial")
              if n in objs}
    print("PIVOTS:", pivots)

    orient = "fail"
    if not missing:
        dn = dial_normal(objs["Dial"])
        hands = [objs[n] for n in ("HourHand", "MinuteHand", "SecondHand") if objs[n].type == "MESH"]
        centre = objs["Dial"].matrix_world.translation
        hands_ok = all(hand_dir(h).z > 0.95 for h in hands)
        centred = all(abs(h.matrix_world.translation.x - centre.x) < 1e-3 and
                      abs(h.matrix_world.translation.z - centre.z) < 1e-3 for h in hands)
        lid_low = objs["Lid"].matrix_world.translation.z < centre.z
        orient = "ok" if dn.dot(Vector((0, -1, 0))) > 0.9 and hands_ok and centred and lid_low else "fail"
        if orient == "fail":
            print("  dial normal", tuple(round(c, 3) for c in dn), "hands up", hands_ok,
                  "hands centred", centred, "lid hinge below centre", lid_low)
    print("ORIENT:", orient)

    parent = "fail"
    if "PendulumPivot" in objs:
        root = objs["PendulumPivot"]
        def under(o):
            while o.parent:
                if o.parent == root:
                    return True
                o = o.parent
            return False
        bad = [n for n in REQUIRED[1:] if n in objs and not under(objs[n])]
        parent = "ok" if not bad and not missing else "fail"
        if bad:
            print("  not under PendulumPivot:", bad)
    print("PARENT:", parent)

    ok = not missing and tris <= MAX_TRIS and orient == "ok" and parent == "ok"
    print("PASS" if ok else "FAIL")
    return ok


check()
