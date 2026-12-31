"""Generates Megabonk exclusive map bosses and world portals via Blender 5.3:
- assets/models/boss_anubis.glb (Farao Anubis das Dunas - rigged + 6 GK_* animations)
- assets/models/boss_infernal.glb (Senhor Infernal das Cinzas - rigged + 6 GK_* animations)
- assets/models/portals.glb (boss_portal, stage_portal, curse_shrine, secret_altar)
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODELS = os.path.join(ROOT, "models")
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import goblin_king  # noqa: E402
import goblin_king_anims  # noqa: E402
import lib  # noqa: E402
import paint  # noqa: E402
import sculpt  # noqa: E402
import sculpt_body  # noqa: E402
import sculpt_weapons  # noqa: E402
from sculpt import blend  # noqa: E402
from sculpt_face import Surface  # noqa: E402
from sculpt_parts import ear, mirrored, pauldron, sheet  # noqa: E402

K = goblin_king.K


def export_rigged_boss(arm, mesh, clips, out_path):
    lib.push_nla(arm, clips)
    lib.export_glb(
        [arm, mesh],
        out_path,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_anim_slide_to_zero=True,
        export_force_sampling=True,
        export_skins=True,
        export_def_bones=True,
        export_materials="EXPORT",
    )


# ---------------------------------------------------------------------------
# 1. BOSS ANUBIS (DESERT)
# ---------------------------------------------------------------------------

def anubis_materials():
    m = lib.make_mat
    return dict(
        skin=m("AN_Skin", 0x1e2030, 0.72),
        skin2=m("AN_SkinDark", 0x121420, 0.78),
        gold=m("AN_Gold", 0xf2be44, 0.3),
        lapis=m("AN_Lapis", 0x2458b8, 0.55),
        cape=m("AN_Cape", 0x1c4498, 0.75),
        cape2=m("AN_CapeIn", 0xf2be44, 0.4),
        eye=m("AN_Eye", 0x48f2ff, 0.25, emit=2.6),
        sclera=m("AN_Sclera", 0xdffbff, 0.4),
        shine=m("AN_Shine", 0xffffff, 0.2, emit=1.2),
        gem=m("AN_Gem", 0x40f0ff, 0.25, emit=2.2),
        sun=m("AN_Sun", 0xffcb40, 0.2, emit=2.0),
        tooth=m("AN_Tooth", 0xfff6e2, 0.55),
        dark=m("AN_Dark", 0x0b0c14, 0.85),
        cloth=m("AN_Cloth", 0xf0e4c8, 0.85),
    )


def sun_staff(S, gold, gem, grip):
    def weapon(centre, axis, bone):
        place = sculpt_weapons.placement(centre, axis, roll=0.9)
        sculpt_weapons.shaft(S, place, ((-0.45, grip * 0.8), (0.0, grip), (0.58, grip * 0.9), (0.68, grip * 1.4)), gold, bone)
        S.knob(place @ Vector((0, 0, 0.84)), 0.11, gem, bone)
        S.slab([(-0.16, 0.65), (0.16, 0.65), (0.13, 0.72), (-0.13, 0.72)], 0.03, gold, bone, place)
    return weapon


def molten_hammer(S, metal, obsidian, magma, grip):
    def weapon(centre, axis, bone):
        place = sculpt_weapons.placement(centre, axis)
        sculpt_weapons.shaft(S, place, ((-0.35, grip * 0.9), (0.0, grip), (0.55, grip * 1.15)), metal, bone)
        S.slab([(-0.17, 0.56), (0.17, 0.56), (0.21, 0.80), (-0.21, 0.80)], 0.14, obsidian, bone, place)
        S.slab([(-0.22, 0.62), (0.22, 0.62), (0.22, 0.74), (-0.22, 0.74)], 0.09, magma, bone, place)
    return weapon


def build_anubis(coll_name="BossAnubis"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    coll = lib.get_coll(coll_name, clear=True)
    M = anubis_materials()
    spec = goblin_king.bone_spec()
    unit = goblin_king.unit_spec()
    S = sculpt.Sculptor([b[0] for b in spec], list(M.values()))

    # Regal lean-muscular torso
    rings = [
        ((0, 0, 0.34), 0.22, 0.19), ((0, 0, 0.46), 0.28, 0.23), ((0, 0, 0.56), 0.26, 0.22),
        ((0, -0.01, 0.70), 0.33, 0.25), ((0, 0, 0.86), 0.42, 0.28), ((0, 0, 0.98), 0.45, 0.26),
        ((0, 0, 1.05), 0.24, 0.18), ((0, -0.02, 1.12), 0.13, 0.12),
    ]
    mats = [M["gold"], M["lapis"]] + [M["skin"]] * 5
    body = sculpt_body.torso(
        S, rings, mats, split=0.55, soft=0.1, sides=12, twist=False, jitter=0.0, seed=1,
        paint=lambda c: M["gold"] if (0.86 < c.z < 1.04 and c.y < -0.10) else None,
    )
    surface = Surface(S, body)

    # Egyptian golden belt + glowing ankh buckle + front loincloth
    y = surface.at(0, 0.5).y
    S.hull(mirrored([(0.13, y - 0.03, 0.56), (0.14, y - 0.03, 0.44), (0.0, y - 0.04, 0.40),
                     (0.0, y - 0.04, 0.58), (0.13, y + 0.03, 0.56), (0.14, y + 0.03, 0.44), (0.0, y + 0.03, 0.40)]), M["gold"], "hips")
    S.hull(mirrored([(0.0, y - 0.075, 0.49), (0.055, y - 0.025, 0.49), (0.0, y - 0.025, 0.55), (0.0, y - 0.025, 0.43)]), M["gem"], "hips")
    for x in (-0.18, 0.0, 0.18):
        front = surface.at(x, 0.44).y
        S.hull([
            (x - 0.07, front - 0.02, 0.44), (x + 0.07, front - 0.02, 0.44),
            (x - 0.07, front + 0.03, 0.44), (x + 0.07, front + 0.03, 0.44),
            (x - 0.05, front - 0.025, 0.16), (x + 0.05, front - 0.025, 0.16),
            (x - 0.05, front + 0.015, 0.16), (x + 0.05, front + 0.015, 0.16),
        ], M["cloth"] if x != 0 else M["lapis"], "hips")

    # Regal collar + flowing lapis-gold cape
    collar_pts = [((math.sin(i / 12 * math.tau) * 0.31, -math.cos(i / 12 * math.tau) * 0.22, 1.03), 0.075, 0.075) for i in range(13)]
    S.loft(collar_pts, 8, M["gold"], "spine")
    cape_rows = [(1.02, 0.18, 0.34, "spine"), (0.74, 0.32, 0.50, blend("spine", "cape", 0.4)), (0.42, 0.38, 0.58, "cape")]
    pts, wts = [], []
    for z, cy, half, w in cape_rows:
        for x in (-half, 0.0, half):
            pts.append((x, cy, z)); wts.append(w)
    hem = [(-0.62, 0.16), (-0.30, 0.22), (0.0, 0.12), (0.30, 0.22), (0.62, 0.16)]
    pts += [(x, 0.40, z) for x, z in hem]
    wts += ["cape"] * len(hem)
    tris = [(0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5), (3, 6, 4), (4, 6, 7), (4, 7, 5), (5, 7, 8),
            (6, 9, 10), (6, 10, 7), (7, 10, 11), (7, 11, 12), (7, 12, 8), (8, 12, 13)]
    sheet(S, pts, tris, 0.03, M["cape"], wts, back=M["cape2"])

    # Jackal head + snout + Nemes Pharaoh crown + Solar Disc + tall pointed jackal ears
    Z = 1.32
    cranium = S.hull(mirrored([
        (0.0, -0.04, Z + 0.26), (0.16, -0.07, Z + 0.23), (0.14, 0.12, Z + 0.22), (0.0, 0.18, Z + 0.20),
        (0.22, -0.10, Z + 0.10), (0.12, -0.28, Z + 0.08), (0.24, 0.06, Z + 0.10), (0.0, 0.24, Z + 0.08),
        (0.22, -0.12, Z - 0.06), (0.11, -0.44, Z - 0.04), (0.0, -0.48, Z - 0.02), (0.18, 0.14, Z - 0.06),
        (0.0, 0.18, Z - 0.12), (0.14, -0.18, Z - 0.14),
    ]), M["skin"], "head")
    jaw_mesh = S.hull(mirrored([
        (0.14, -0.16, Z - 0.12), (0.09, -0.43, Z - 0.10), (0.0, -0.46, Z - 0.09),
        (0.12, -0.14, Z - 0.21), (0.08, -0.39, Z - 0.20), (0.0, -0.41, Z - 0.20),
    ]), M["skin2"], "jaw")
    face = Surface(S, cranium, jaw_mesh)
    face.eyes(0.11, Z + 0.05, 0.055, 0.048, (M["sclera"], M["eye"], M["shine"]), "head")
    for s in (1, -1):
        S.cone((s * 0.07, -0.40, Z - 0.12), (s * 0.075, -0.42, Z - 0.02), 0.024, M["tooth"], "jaw")
        S.cone((s * 0.07, -0.38, Z - 0.04), (s * 0.075, -0.40, Z - 0.13), 0.022, M["tooth"], "head")
        # Nemes royal headdress side flaps
        S.hull([
            (s * 0.18, -0.08, Z + 0.22), (s * 0.34, 0.02, Z + 0.12), (s * 0.36, 0.14, Z - 0.18),
            (s * 0.20, 0.10, Z - 0.22), (s * 0.14, 0.18, Z + 0.14), (s * 0.22, -0.04, Z - 0.10),
        ], M["gold"] if s > 0 else M["lapis"], "head")
    # Pharaoh headband + glowing Solar Disc crest
    band = [((0, -0.02, Z + 0.20), 0.22, 0.23), ((0, -0.02, Z + 0.25), 0.23, 0.24)]
    S.loft(band, 10, M["gold"], "head")
    S.knob((0, -0.02, Z + 0.44), 0.13, M["sun"], "head")
    S.cone((0, -0.18, Z + 0.24), (0, -0.26, Z + 0.36), 0.032, M["gem"], "head")

    # Tall pointed Anubis jackal ears
    rim = [(0.16, 0.0, Z + 0.14), (0.18, 0.04, Z + 0.26), (0.28, 0.04, Z + 0.68), (0.34, 0.08, Z + 0.66),
           (0.30, 0.06, Z + 0.28), (0.24, 0.02, Z + 0.12)]
    for s, n in ((1, "L"), (-1, "R")):
        ear(S, s, rim, M["skin"], M["gold"], f"ear.{n}", 0.055)

    # Arms + Golden Ankh Sun-Staff
    J = sculpt_body.joints(unit)
    radii, mats = (0.11, 0.088, 0.075), (M["skin"], M["gold"], M["lapis"], M["skin2"])
    sculpt_body.arm(S, *sculpt_body.arm_points(J, 1), 1, radii, mats, 0.19, cuff=0.9, hand_bone="hand.L")
    sculpt_body.armed_arm(S, *sculpt_body.arm_points(J, -1), -1, radii, mats, 0.20, (-0.22, -0.85, 0.48),
                          sun_staff(S, M["gold"], M["gem"], 0.036), hold_bone="hand.R")

    for s, n in ((1, "L"), (-1, "R")):
        w = blend("spine", f"upperarm.{n}", 0.2)
        pauldron(S, (s * 0.42, -0.02, 0.96), s, 0.15, M["gold"], M["lapis"], w)
        ankle = J[f"shin.{n}"][1]
        sculpt_body.leg(S, J[f"thigh.{n}"][0], J[f"shin.{n}"][0], ankle, s, (0.13, 0.10, 0.082),
                        (M["lapis"], M["skin"], M["gold"]))
        sculpt_body.boot(S, ankle.x, ankle, 0.22, 0.28, M["gold"], f"foot.{n}")

    bmesh.ops.scale(S.bm, vec=(K, K, K), verts=S.bm.verts)
    mesh = S.to_object("BossAnubis_Mesh", coll)
    arm = lib.make_armature("BossAnubis", spec, coll)
    paint.paint(mesh)
    lib.bind(mesh, arm)
    clips = goblin_king_anims.build(arm)
    export_rigged_boss(arm, mesh, clips, os.path.join(MODELS, "boss_anubis.glb"))
    print("Exported boss_anubis.glb")


# ---------------------------------------------------------------------------
# 2. BOSS INFERNAL (VOLCANO)
# ---------------------------------------------------------------------------

def infernal_materials():
    m = lib.make_mat
    return dict(
        skin=m("IN_Obsidian", 0x261c24, 0.85),
        skin2=m("IN_Char", 0x161018, 0.9),
        magma=m("IN_Magma", 0xff5a18, 0.2, emit=2.4),
        ember=m("IN_Ember", 0xffb830, 0.2, emit=2.2),
        cape=m("IN_Cape", 0x4e1418, 0.8),
        cape2=m("IN_CapeIn", 0xd83818, 0.5, emit=0.6),
        eye=m("IN_Eye", 0xff9820, 0.2, emit=2.8),
        sclera=m("IN_Sclera", 0xffe488, 0.3),
        shine=m("IN_Shine", 0xffffff, 0.2, emit=1.2),
        horn=m("IN_Horn", 0x382026, 0.7),
        tooth=m("IN_Tooth", 0xffd89c, 0.5, emit=0.4),
        metal=m("IN_Metal", 0x4a4252, 0.45),
    )


def build_infernal(coll_name="BossInfernal"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    coll = lib.get_coll(coll_name, clear=True)
    M = infernal_materials()
    spec = goblin_king.bone_spec()
    unit = goblin_king.unit_spec()
    S = sculpt.Sculptor([b[0] for b in spec], list(M.values()))

    # Massive armored volcanic overlord torso with molten core
    rings = [
        ((0, 0, 0.34), 0.26, 0.22), ((0, 0, 0.48), 0.38, 0.30), ((0, 0, 0.60), 0.42, 0.33),
        ((0, -0.02, 0.74), 0.48, 0.36), ((0, -0.01, 0.88), 0.52, 0.35), ((0, 0, 1.00), 0.50, 0.29),
        ((0, 0, 1.08), 0.30, 0.21), ((0, -0.02, 1.14), 0.17, 0.16),
    ]
    mats = [M["metal"], M["skin2"]] + [M["skin"]] * 5
    body = sculpt_body.torso(
        S, rings, mats, split=0.58, soft=0.14, sides=12, twist=True, jitter=0.03, seed=9,
        paint=lambda c: M["magma"] if (c.y < -0.22 and abs(c.x) < 0.22 and 0.60 < c.z < 0.90) else None,
    )
    surface = Surface(S, body)

    # Molten core diamond & spiked iron belt
    y = surface.at(0, 0.76).y
    S.hull([(0, y - 0.12, 0.76), (0.12, y - 0.02, 0.76), (-0.12, y - 0.02, 0.76),
            (0, y - 0.02, 0.90), (0, y - 0.02, 0.62), (0, y + 0.04, 0.76)], M["ember"], "spine")
    yb = surface.at(0, 0.48).y
    S.hull(mirrored([(0.16, yb - 0.04, 0.56), (0.18, yb - 0.04, 0.43), (0.0, yb - 0.05, 0.39),
                     (0.0, yb - 0.05, 0.58), (0.16, yb + 0.03, 0.56), (0.18, yb + 0.03, 0.43), (0.0, yb + 0.03, 0.39)]), M["metal"], "hips")

    # Tattered cinder cape + glowing spines
    cape_rows = [(1.03, 0.20, 0.42, "spine"), (0.76, 0.38, 0.60, blend("spine", "cape", 0.4)), (0.48, 0.44, 0.68, "cape")]
    pts, wts = [], []
    for z, cy, half, w in cape_rows:
        for x in (-half, 0.0, half):
            pts.append((x, cy, z)); wts.append(w)
    hem = [(-0.74, 0.18), (-0.36, 0.32), (0.0, 0.14), (0.36, 0.32), (0.74, 0.18)]
    pts += [(x, 0.46, z) for x, z in hem]
    wts += ["cape"] * len(hem)
    tris = [(0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5), (3, 6, 4), (4, 6, 7), (4, 7, 5), (5, 7, 8),
            (6, 9, 10), (6, 10, 7), (7, 10, 11), (7, 11, 12), (7, 12, 8), (8, 12, 13)]
    sheet(S, pts, tris, 0.035, M["cape2"], wts, back=M["cape"])

    # Demon cranium + curved magma horns + fiery jaw
    Z = 1.32
    cranium = S.hull(mirrored([
        (0.0, -0.05, Z + 0.28), (0.18, -0.08, Z + 0.25), (0.16, 0.12, Z + 0.24), (0.0, 0.20, Z + 0.22),
        (0.30, -0.14, Z + 0.14), (0.14, -0.30, Z + 0.14), (0.32, 0.05, Z + 0.12), (0.0, 0.26, Z + 0.10),
        (0.32, -0.12, Z), (0.16, -0.33, Z + 0.02), (0.0, -0.34, Z + 0.03), (0.28, 0.14, Z - 0.04),
        (0.26, -0.18, Z - 0.12), (0.14, -0.32, Z - 0.11), (0.0, -0.33, Z - 0.10), (0.0, 0.16, Z - 0.18),
    ]), M["skin"], "head")
    jaw_mesh = S.hull(mirrored([
        (0.26, -0.19, Z - 0.12), (0.18, -0.36, Z - 0.14), (0.0, -0.38, Z - 0.14),
        (0.24, -0.10, Z - 0.20), (0.18, -0.34, Z - 0.26), (0.0, -0.37, Z - 0.28),
    ]), M["skin2"], "jaw")
    face = Surface(S, cranium, jaw_mesh)
    face.eyes(0.14, Z + 0.03, 0.064, 0.056, (M["sclera"], M["eye"], M["shine"]), "head")
    for s in (1, -1):
        # Fangs
        S.cone((s * 0.13, -0.34, Z - 0.15), (s * 0.16, -0.38, Z + 0.02), 0.04, M["tooth"], "jaw", sides=5)
        # Massive curved magma horns
        S.loft([
            ((s * 0.20, -0.02, Z + 0.20), 0.09, 0.09, "head"),
            ((s * 0.36, -0.04, Z + 0.36), 0.075, 0.075, "head"),
            ((s * 0.44, -0.14, Z + 0.54), 0.055, 0.055, "head"),
            ((s * 0.36, -0.24, Z + 0.72), 0.022, 0.022, "head"),
        ], 7, M["magma"], "head")
        # Fiery head crest spikes
        S.cone((0, 0.05, Z + 0.26), (0, 0.12, Z + 0.46), 0.06, M["ember"], "head")
        ear(S, s, [(0.26, -0.02, Z - 0.06), (0.28, 0.0, Z + 0.08), (0.48, 0.04, Z + 0.12), (0.42, 0.02, Z - 0.06)],
            M["skin2"], M["magma"], f"ear.{('L' if s > 0 else 'R')}", 0.06)

    # Arms + Molten Obsidian Warhammer
    J = sculpt_body.joints(unit)
    radii, mats = (0.14, 0.11, 0.09), (M["skin"], M["metal"], M["magma"], M["skin2"])
    sculpt_body.arm(S, *sculpt_body.arm_points(J, 1), 1, radii, mats, 0.22, cuff=1.0, hand_bone="hand.L")
    sculpt_body.armed_arm(S, *sculpt_body.arm_points(J, -1), -1, radii, mats, 0.23, (-0.22, -0.85, 0.48),
                          molten_hammer(S, M["metal"], M["skin2"], M["magma"], 0.044), hold_bone="hand.R")

    for s, n in ((1, "L"), (-1, "R")):
        w = blend("spine", f"upperarm.{n}", 0.2)
        pauldron(S, (s * 0.46, -0.02, 0.96), s, 0.17, M["skin2"], M["magma"], w)
        S.cone((s * 0.52, -0.02, 1.04), (s * 0.72, -0.02, 1.24), 0.06, M["magma"], w)
        ankle = J[f"shin.{n}"][1]
        sculpt_body.leg(S, J[f"thigh.{n}"][0], J[f"shin.{n}"][0], ankle, s, (0.155, 0.12, 0.095),
                        (M["metal"], M["skin"], M["skin2"]))
        sculpt_body.boot(S, ankle.x, ankle, 0.25, 0.30, M["skin2"], f"foot.{n}")

    bmesh.ops.scale(S.bm, vec=(K, K, K), verts=S.bm.verts)
    mesh = S.to_object("BossInfernal_Mesh", coll)
    arm = lib.make_armature("BossInfernal", spec, coll)
    paint.paint(mesh)
    lib.bind(mesh, arm)
    clips = goblin_king_anims.build(arm)
    export_rigged_boss(arm, mesh, clips, os.path.join(MODELS, "boss_infernal.glb"))
    print("Exported boss_infernal.glb")


# ---------------------------------------------------------------------------
# 3. PORTALS & WORLD EVENTS (portals.glb)
# ---------------------------------------------------------------------------

def add_box(bm, cx, cy, cz, sx, sy, sz, mat_idx):
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res["verts"]
    for v in verts:
        v.co.x = v.co.x * sx + cx
        v.co.y = v.co.y * sy + cy
        v.co.z = v.co.z * sz + cz
        for f in v.link_faces:
            f.material_index = mat_idx
    return verts


def add_cone(bm, cx, cy, cz, r1, r2, h, segs, mat_idx):
    res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h)
    for v in res["verts"]:
        v.co.x += cx
        v.co.y += cy
        v.co.z += cz
        for f in v.link_faces:
            f.material_index = mat_idx
    return res["verts"]


def add_sphere(bm, cx, cy, cz, rad, mat_idx):
    res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rad)
    for v in res["verts"]:
        v.co.x += cx
        v.co.y += cy
        v.co.z += cz
        for f in v.link_faces:
            f.material_index = mat_idx
    return res["verts"]


def build_prop_obj(name, coll, mats, build_fn):
    bm = bmesh.new()
    build_fn(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    for m in mats:
        obj.data.materials.append(m)
    paint.paint(obj)
    return obj


def build_portals():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    coll = lib.get_coll("Portals", clear=True)
    m = lib.make_mat
    stone = m("PT_Stone", 0x5c586e, 0.9)
    dark = m("PT_Dark", 0x2a2438, 0.9)
    red_glow = m("PT_RedGlow", 0xff2c3c, 0.2, emit=2.6)
    gold = m("PT_Gold", 0xf4c048, 0.35)
    gold_glow = m("PT_GoldGlow", 0xffe468, 0.2, emit=2.5)
    bone = m("PT_Bone", 0xf2ead6, 0.8)
    bush = m("PT_Bush", 0x3ea84a, 0.85)
    leaf = m("PT_Leaf", 0x6ce068, 0.8)

    # 1. boss_portal: Stone arch topped with carved skull + red glowing crystal core
    def make_boss_portal(bm):
        add_box(bm, 0, 0, 0.14, 4.2, 1.5, 0.28, 1)  # plinth
        add_box(bm, -1.55, 0, 2.0, 0.72, 0.78, 3.6, 0)  # left pillar
        add_box(bm, 1.55, 0, 2.0, 0.72, 0.78, 3.6, 0)   # right pillar
        add_box(bm, 0, 0, 3.85, 4.0, 0.9, 0.68, 0)      # lintel
        add_box(bm, 0, 0, 4.35, 1.35, 0.95, 0.55, 1)    # crown cap
        # Skull crest on top
        add_sphere(bm, 0, -0.25, 4.85, 0.52, 3)
        add_box(bm, 0, -0.45, 4.45, 0.52, 0.35, 0.28, 3)
        add_sphere(bm, -0.20, -0.68, 4.92, 0.13, 2)
        add_sphere(bm, 0.20, -0.68, 4.92, 0.13, 2)
        # Central crimson crystal inside portal frame
        add_cone(bm, 0, 0, 2.65, 0.42, 0.04, 0.95, 6, 2)
        add_cone(bm, 0, 0, 1.72, 0.04, 0.42, 0.95, 6, 2)

    build_prop_obj("boss_portal", coll, [stone, dark, red_glow, bone], make_boss_portal)

    # 2. stage_portal: Golden ancient gateway with glowing solar diamond
    def make_stage_portal(bm):
        add_box(bm, 0, 0, 0.15, 4.0, 1.4, 0.3, 0)
        add_box(bm, -1.45, 0, 1.95, 0.62, 0.68, 3.5, 0)
        add_box(bm, 1.45, 0, 1.95, 0.62, 0.68, 3.5, 0)
        add_box(bm, 0, 0, 3.75, 3.7, 0.78, 0.55, 0)
        add_cone(bm, 0, 0, 4.4, 0.45, 0.05, 0.9, 6, 1)
        add_cone(bm, 0, 0, 2.6, 0.48, 0.04, 1.0, 6, 1)
        add_cone(bm, 0, 0, 1.6, 0.04, 0.48, 1.0, 6, 1)

    build_prop_obj("stage_portal", coll, [gold, gold_glow], make_stage_portal)

    # 3. curse_shrine: Cursed horned obsidian altar
    def make_curse_shrine(bm):
        add_cone(bm, 0, 0, 0.9, 0.68, 0.42, 1.8, 6, 0)
        add_sphere(bm, 0, 0, 2.35, 0.46, 2)
        add_cone(bm, -0.45, 0, 2.65, 0.14, 0.03, 0.75, 5, 1)
        add_cone(bm, 0.45, 0, 2.65, 0.14, 0.03, 0.75, 5, 1)

    build_prop_obj("curse_shrine", coll, [dark, red_glow, bone], make_curse_shrine)

    # 4. secret_altar: Suspicious ancient bush with glowing golden eyes
    def make_secret_altar(bm):
        add_sphere(bm, 0, 0, 0.85, 0.95, 0)
        add_sphere(bm, -0.58, 0.15, 0.65, 0.62, 1)
        add_sphere(bm, 0.58, -0.15, 0.72, 0.66, 0)
        add_sphere(bm, 0.0, 0.35, 1.35, 0.58, 1)
        add_sphere(bm, -0.22, -0.86, 0.92, 0.11, 2)
        add_sphere(bm, 0.22, -0.86, 0.92, 0.11, 2)

    build_prop_obj("secret_altar", coll, [bush, leaf, gold_glow], make_secret_altar)

    for o in list(bpy.data.objects):
        o.select_set(o.users_collection[0] == coll if o.users_collection else False)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(MODELS, "portals.glb"),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )
    print("Exported portals.glb")


if __name__ == "__main__":
    build_anubis()
    build_infernal()
    build_portals()
