"""Generates Megabonk expansion 3D assets via Blender 5.3:
- 5 new playable skeleton hero variants (char_ignis, char_vex, char_morte, char_volt, char_kaboom)
- Expanded pickups.glb (coin, tome, urn, scythe, fireball, ice_shard, void_bolt, katana_arc, tornado_cone)
- 2 new full 320x320 3D maps: Deserto Escaldante (map_desert.*) and Cratera Infernal (map_volcano.*)
"""
import json
import math
import os
import random
import sys
from collections import Counter

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODELS = os.path.join(ROOT, "models")
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import builders  # noqa: E402
import lib  # noqa: E402
import map_colors  # noqa: E402
import map_layout  # noqa: E402
import map_mesh  # noqa: E402
import map_shapes  # noqa: E402
import paint  # noqa: E402
import pickups  # noqa: E402
import props as props_mod  # noqa: E402
import props_town  # noqa: E402, F401
import props_village  # noqa: E402, F401
import props_wild  # noqa: E402, F401
import props_extra  # noqa: E402, F401
import props_nature  # noqa: E402, F401
import props_detail  # noqa: E402, F401
import props_cover  # noqa: E402, F401
import sculpt  # noqa: E402
import skeleton_clearance  # noqa: E402
import skeleton_limbs  # noqa: E402
import skeleton_mesh  # noqa: E402
import skeleton_poses  # noqa: E402
import skeleton_skull  # noqa: E402
from map_shapes import smooth, vnoise  # noqa: E402


# ---------------------------------------------------------------------------
# 1. PLAYABLE CHARACTER VARIANTS
# ---------------------------------------------------------------------------

HERO_SPECS = {
    "ignis": {
        "bone": 0xf2dfc4, "shade": 0xd2b48c, "dark": 0x261218, "tooth": 0xfff3dc,
        "scarf": 0xe84828, "shine": 0xffe4a0, "eye": (0xff6a1a, 2.2), "accent": 0xffb830,
    },
    "vex": {
        "bone": 0xd6d4e0, "shade": 0xa8a6bc, "dark": 0x161224, "tooth": 0xf4f2ff,
        "scarf": 0x9c243c, "shine": 0xffffff, "eye": (0xff3a5a, 2.0), "accent": 0x4c4864,
    },
    "morte": {
        "bone": 0xdce8e0, "shade": 0x9ab0a8, "dark": 0x141022, "tooth": 0xf0fff6,
        "scarf": 0x5c2c90, "shine": 0xd8b8ff, "eye": (0xc460ff, 2.2), "accent": 0x2c2044,
    },
    "volt": {
        "bone": 0xecf4ff, "shade": 0xbed2ee, "dark": 0x121830, "tooth": 0xffffff,
        "scarf": 0x2888e8, "shine": 0xffffff, "eye": (0x48e8ff, 2.4), "accent": 0xffe048,
    },
    "kaboom": {
        "bone": 0xf8ebd0, "shade": 0xd8c298, "dark": 0x241428, "tooth": 0xfffbe8,
        "scarf": 0xf2a828, "shine": 0xffffff, "eye": (0xffd23a, 2.1), "accent": 0xd8385a,
    },
    "ninja": {
        "bone": 0xd0ccd8, "shade": 0x9ea0b0, "dark": 0x12101a, "tooth": 0xf4f2ff,
        "scarf": 0xd8283c, "shine": 0xffe490, "eye": (0xffcf3a, 2.2), "accent": 0x242030,
    },
    "gelo": {
        "bone": 0xe2f6ff, "shade": 0xa8d4ea, "dark": 0x101c32, "tooth": 0xffffff,
        "scarf": 0x38a8e8, "shine": 0xffffff, "eye": (0x6ef0ff, 2.4), "accent": 0x98eaff,
    },
    "paladino": {
        "bone": 0xfaf0dc, "shade": 0xe0cea8, "dark": 0x221a16, "tooth": 0xffffff,
        "scarf": 0xf2b84b, "shine": 0xffffff, "eye": (0xffe878, 2.3), "accent": 0xfaf4e8,
    },
    "vazio": {
        "bone": 0xb8a4d4, "shade": 0x866ea8, "dark": 0x0e081c, "tooth": 0xe8dcff,
        "scarf": 0x7030c8, "shine": 0xf0c8ff, "eye": (0xd460ff, 2.5), "accent": 0x241240,
    },
}


def hero_materials(spec):
    M = {
        "bone": lib.make_mat("H_Bone", spec["bone"], 0.85),
        "shade": lib.make_mat("H_Shade", spec["shade"], 0.85),
        "dark": lib.make_mat("H_Dark", spec["dark"], 0.85),
        "tooth": lib.make_mat("H_Tooth", spec["tooth"], 0.85),
        "scarf": lib.make_mat("H_Scarf", spec["scarf"], 0.8),
        "shine": lib.make_mat("H_Shine", spec["shine"], 0.4),
        "accent": lib.make_mat("H_Accent", spec["accent"], 0.65),
        "eye": lib.make_mat("H_Eye", spec["eye"][0], 0.35, emit=spec["eye"][1]),
    }
    return M


def add_cape(S, mat, length=1.05):
    outline = [(-0.24, 0.02), (0.24, 0.02), (0.34, -length), (0.12, -length - 0.14), (-0.12, -length - 0.14), (-0.34, -length)]
    place = Matrix.Translation(Vector((0.0, 0.21, 1.66))) @ Matrix.Rotation(math.radians(8), 4, "X")
    S.slab(outline, 0.035, mat, sculpt.blend("chest", "spine", 0.35), place)


def dress_hero(uid, S, M):
    if uid == "ignis":
        # Wizard flame hood + glowing crown tip + ember cape
        S.loft([
            ((0, 0.02, 2.26), 0.34, 0.35, "head"),
            ((0, 0.05, 2.46), 0.27, 0.28, "head"),
            ((0, 0.10, 2.66), 0.16, 0.17, "head"),
            ((0, 0.18, 2.86), 0.04, 0.04, "head"),
        ], 7, M["scarf"], "head", jitter=0.04, seed=11)
        S.cone((0, -0.02, 2.34), (0, -0.04, 2.62), 0.08, M["eye"], "head", sides=5)
        add_cape(S, M["scarf"], 1.0)
    elif uid == "vex":
        # Dark Knight horned helm + shoulder pauldrons + crimson cape
        S.loft([
            ((0, 0.01, 2.18), 0.33, 0.34, "head"),
            ((0, 0.01, 2.38), 0.30, 0.31, "head"),
            ((0, 0.02, 2.50), 0.14, 0.14, "head"),
        ], 8, M["accent"], "head")
        for s in (1, -1):
            S.cone((s * 0.28, 0.0, 2.32), (s * 0.54, -0.08, 2.68), 0.09, M["bone"], "head", sides=5)
            S.knob((s * 0.34, 0.0, 1.66), 0.16, M["accent"], "chest", scale=(1.15, 1.05, 0.85))
        add_cape(S, M["scarf"], 1.1)
    elif uid == "morte":
        # Reaper cowl + spectral shoulder collar + tattered shroud
        S.loft([
            ((0, 0.03, 2.02), 0.36, 0.37, "head"),
            ((0, 0.03, 2.28), 0.35, 0.36, "head"),
            ((0, 0.08, 2.48), 0.24, 0.25, "head"),
            ((0, 0.16, 2.60), 0.06, 0.06, "head"),
        ], 8, M["accent"], "head")
        for s in (1, -1):
            S.cone((s * 0.26, 0.02, 1.68), (s * 0.44, 0.08, 1.88), 0.11, M["scarf"], "chest", sides=4)
        add_cape(S, M["accent"], 1.18)
    elif uid == "volt":
        # Storm crown with 4 lightning crystal spikes + blue cloak
        S.loft([
            ((0, 0.01, 2.34), 0.29, 0.30, "head"),
            ((0, 0.01, 2.45), 0.27, 0.28, "head"),
        ], 8, M["scarf"], "head")
        for k in range(5):
            a = k / 5 * math.tau - math.pi / 2
            bx, by = math.cos(a) * 0.23, math.sin(a) * 0.23
            S.cone((bx, by, 2.42), (bx * 1.35, by * 1.35, 2.74), 0.055, M["accent"], "head", sides=4)
        add_cape(S, M["scarf"], 0.95)
    elif uid == "kaboom":
        # Two-horned jester cap + golden bells + bomb collar
        S.loft([
            ((0, 0.01, 2.32), 0.31, 0.32, "head"),
            ((0, 0.01, 2.44), 0.25, 0.26, "head"),
        ], 8, M["accent"], "head")
        for s in (1, -1):
            S.loft([
                ((s * 0.16, 0.0, 2.42), 0.10, 0.10, "head"),
                ((s * 0.34, 0.04, 2.66), 0.075, 0.075, "head"),
                ((s * 0.48, 0.10, 2.52), 0.04, 0.04, "head"),
            ], 6, M["scarf"] if s > 0 else M["accent"], "head")
            S.knob((s * 0.49, 0.11, 2.48), 0.06, M["eye"], "head")
        add_cape(S, M["accent"], 0.8)
    elif uid == "ninja":
        # Ninja headband + flowing red tails + sleek mask + katana scabbard on back
        S.loft([
            ((0, 0.01, 2.22), 0.32, 0.33, "head"),
            ((0, 0.01, 2.33), 0.31, 0.32, "head"),
        ], 8, M["scarf"], "head")
        S.loft([
            ((0, 0.0, 1.84), 0.25, 0.26, "head"),
            ((0, -0.02, 2.02), 0.26, 0.27, "head"),
        ], 7, M["accent"], "head")
        for dx, dy in ((0.14, 0.30), (-0.08, 0.32)):
            outline = [(0.0, 0.02), (0.58, -0.10), (0.48, -0.16), (0.54, -0.26), (0.16, -0.14), (0.0, -0.06)]
            place = Matrix.Translation(Vector((dx, dy, 2.28))) @ Matrix.Rotation(math.radians(88), 4, "Z")
            S.slab(outline, 0.024, M["scarf"], "head", place)
        S.loft([
            ((-0.26, 0.22, 1.15), 0.04, 0.04, "chest"),
            ((0.28, 0.22, 1.88), 0.045, 0.045, "chest"),
        ], 6, M["accent"], "chest")
    elif uid == "gelo":
        # Ice crystal crown + frost shoulder shards + glacial cape
        S.loft([
            ((0, 0.01, 2.30), 0.30, 0.31, "head"),
            ((0, 0.01, 2.42), 0.28, 0.29, "head"),
        ], 8, M["accent"], "head")
        for k in range(6):
            a = k / 6 * math.tau
            bx, by = math.cos(a) * 0.22, math.sin(a) * 0.22
            S.cone((bx, by, 2.40), (bx * 1.4, by * 1.4, 2.78 + (k % 2) * 0.12), 0.06, M["eye"], "head", sides=4)
        for s in (1, -1):
            S.cone((s * 0.30, 0.0, 1.66), (s * 0.50, 0.02, 1.96), 0.11, M["accent"], "chest", sides=4)
        add_cape(S, M["scarf"], 1.08)
    elif uid == "paladino":
        # Golden plumed knight helm + angel wing pauldrons + white-gold cloak
        S.loft([
            ((0, 0.01, 2.16), 0.33, 0.34, "head"),
            ((0, 0.01, 2.38), 0.31, 0.32, "head"),
            ((0, 0.02, 2.52), 0.16, 0.16, "head"),
        ], 8, M["scarf"], "head")
        S.cone((0, 0.04, 2.48), (0, 0.20, 2.86), 0.09, M["eye"], "head", sides=5)
        for s in (1, -1):
            outline = [(0.0, 0.04), (0.38, 0.28), (0.48, 0.08), (0.30, -0.22), (0.0, -0.10)]
            place = Matrix.Translation(Vector((s * 0.20, 0.22, 1.62))) @ Matrix.Rotation(math.radians(-s * 18), 4, "Y")
            S.slab(outline, 0.035, M["accent"], "chest", place)
        add_cape(S, M["accent"], 1.12)
    elif uid == "vazio":
        # Void twisted horns + floating dark halo + abyssal shroud
        for s in (1, -1):
            S.loft([
                ((s * 0.22, -0.02, 2.34), 0.09, 0.09, "head"),
                ((s * 0.42, -0.06, 2.56), 0.065, 0.065, "head"),
                ((s * 0.36, -0.12, 2.82), 0.03, 0.03, "head"),
            ], 6, M["accent"], "head")
            S.knob((s * 0.34, 0.0, 1.66), 0.15, M["accent"], "chest", scale=(1.1, 1.0, 0.9))
        S.loft([
            ((0, 0.04, 2.66), 0.22, 0.22, "head"),
            ((0, 0.04, 2.71), 0.22, 0.22, "head"),
        ], 8, M["eye"], "head")
        add_cape(S, M["accent"], 1.2)


def build_heroes():
    arm = bpy.data.objects["Skeleton"]
    bones = [b.name for b in arm.data.bones]
    skeleton_clearance.apply()
    skeleton_poses.build(arm)
    arm.data.pose_position = 'POSE'
    coll = lib.get_coll("HeroVariants", clear=True)
    for uid, spec in HERO_SPECS.items():
        M = hero_materials(spec)
        S = sculpt.Sculptor(bones, list(M.values()))
        skeleton_skull.skull(S, M)
        skeleton_mesh.spine_column(S, M)
        skeleton_mesh.ribcage(S, M)
        skeleton_mesh.pelvis(S, M)
        skeleton_limbs.arms(S, M)
        skeleton_limbs.legs(S, M)
        skeleton_mesh.scarf(S, M)
        dress_hero(uid, S, M)
        mesh = S.to_object(f"Hero_{uid}", coll)
        paint.paint(mesh)
        lib.bind(mesh, arm)
        lib.export_glb(
            [arm, mesh],
            os.path.join(MODELS, f"char_{uid}.glb"),
            export_animations=True,
            export_animation_mode='NLA_TRACKS',
            export_anim_slide_to_zero=True,
            export_force_sampling=True,
            export_skins=True,
            export_def_bones=True,
            export_materials='EXPORT',
        )
        bpy.data.objects.remove(mesh, do_unlink=True)
        print("Exported hero:", uid)
    lib.hide_coll("HeroVariants")


# ---------------------------------------------------------------------------
# 2. EXPANDED PICKUPS & SPELL MODELS
# ---------------------------------------------------------------------------

def register_extra_pickups():
    @pickups.item
    def coin(b):
        b.cyl(0.28, 0.28, 0.09, (0, 0, 0), 0xf2b84b, None, rot=(math.pi / 2, 0, 0), segs=10)
        b.cyl(0.18, 0.18, 0.11, (0, 0, 0), 0xffe490, None, rot=(math.pi / 2, 0, 0), segs=8)

    @pickups.item
    def tome(b):
        b.box((0.46, 0.58, 0.16), (0, 0, 0), 0x6c42b8, None, bevel=0.02)
        b.box((0.40, 0.50, 0.12), (0.02, 0, 0), 0xf6edd4, None)
        b.box((0.12, 0.59, 0.18), (-0.18, 0, 0), 0xf2b84b, None)
        b.gem(0.08, 0.16, (0.04, 0, 0.09), 0x5fe0ff, None, sides=4)

    @pickups.item
    def urn(b):
        b.cyl(0.24, 0.38, 0.45, (0, 0, 0.22), 0xb87648, None, segs=8)
        b.cyl(0.38, 0.20, 0.35, (0, 0, 0.62), 0xc88a58, None, segs=8)
        b.cyl(0.24, 0.26, 0.12, (0, 0, 0.84), 0xf2b84b, None, segs=8)

    @pickups.item
    def scythe(b):
        b.tube([(0, -0.55, 0), (0, 0.55, 0)], [0.05, 0.05], 0x5a3a2a, None, sides=6)
        b.prism([(0.0, 0.45), (0.55, 0.52), (0.72, 0.22), (0.36, 0.35), (0.0, 0.32)], 0.06, (0, 0, 0), 0xd8e0f0, None, rot=(math.pi / 2, 0, 0))
        b.box((0.14, 0.14, 0.14), (0, 0.45, 0), 0x9a5bd0, None)

    @pickups.item
    def fireball(b):
        b.ball(0.34, (0, 0, 0), 0xff5a1f, None, detail=1, rough=0.1)
        b.ball(0.24, (0, -0.05, 0.05), 0xf2b84b, None, detail=0, rough=0.05)

    @pickups.item
    def ice_shard(b):
        b.gem(0.18, 0.72, (0, 0, 0), 0x5fe0ff, None, rot=(math.pi / 2, 0, 0), sides=5)
        b.gem(0.12, 0.45, (0, 0.1, 0), 0xc8f4ff, None, rot=(math.pi / 2, 0, 0), sides=4)

    @pickups.item
    def void_bolt(b):
        b.gem(0.16, 0.65, (0, 0, 0), 0x9a5bd0, None, rot=(math.pi / 2, 0, 0), sides=6)
        b.ball(0.14, (0, -0.1, 0), 0xe898ff, None, detail=0)

    @pickups.item
    def katana_arc(b):
        b.prism([(0.0, -0.45), (0.28, -0.2), (0.38, 0.15), (0.18, 0.48), (0.06, 0.44), (0.22, 0.12), (0.12, -0.18), (-0.06, -0.4)],
                0.07, (0, 0, 0), 0x5fe0ff, None, rot=(math.pi / 2, 0, 0))

    @pickups.item
    def tornado_cone(b):
        b.cyl(0.14, 0.75, 1.5, (0, 0, 0.75), 0x8ad8f8, None, segs=7)
        b.cyl(0.32, 0.92, 0.35, (0, 0, 1.25), 0xc8ecff, None, segs=7)

    # Ensure extra glow colors are in pickups GLOW
    pickups.GLOW = pickups.GLOW + (0xff5a1f, 0xe898ff, 0xc8f4ff, 0x8ad8f8)


def build_pickups():
    register_extra_pickups()
    objs = pickups.build()
    lib.export_glb(list(objs.values()), os.path.join(MODELS, "pickups.glb"), export_animations=False)
    lib.hide_coll("Pickups")
    print("Exported pickups.glb with", len(objs), "models")


# ---------------------------------------------------------------------------
# 3. EXTRA MAP PROPS (DESERT & VOLCANO)
# ---------------------------------------------------------------------------

def register_extra_props():
    @props_mod.prop
    def pyramid_ruin(b):
        b.cyl(4.8, 0.4, 4.2, (0, 0, 2.1), 0xd8a862, None, segs=4, rot=(0, 0, math.pi / 4))
        b.cyl(4.9, 4.9, 0.4, (0, 0, 0.2), 0xb88446, None, segs=4, rot=(0, 0, math.pi / 4))
        b.box((1.3, 0.4, 1.6), (0, -2.6, 0.8), 0x2a1a14, None)
        b.cyl(0.45, 0.0, 0.6, (0, 0, 4.5), 0xf2b84b, None, segs=4, rot=(0, 0, math.pi / 4))

    @props_mod.prop
    def obelisk(b):
        b.box((1.3, 1.3, 0.5), (0, 0, 0.25), 0xb88446, None)
        b.box((0.95, 0.95, 3.6), (0, 0, 2.3), 0xd8aa64, None, taper=(0.6, 0.6))
        b.cyl(0.42, 0.0, 0.7, (0, 0, 4.45), 0xf2b84b, None, segs=4, rot=(0, 0, math.pi / 4))

    @props_mod.prop
    def cactus(b):
        b.cyl(0.28, 0.24, 2.3, (0, 0, 1.15), 0x4ca64a, None, segs=6)
        b.ball(0.24, (0, 0, 2.3), 0x58ba54, None, detail=0)
        for s, z in ((1, 1.3), (-1, 1.0)):
            b.box((0.5, 0.24, 0.24), (s * 0.36, 0, z), 0x4ca64a, None)
            b.cyl(0.18, 0.16, 0.85, (s * 0.56, 0, z + 0.42), 0x58ba54, None, segs=6)

    @props_mod.prop
    def palm_tree(b):
        b.tube([(0, 0, 0), (0.25, 0.1, 1.6), (0.55, 0.18, 3.2), (0.65, 0.1, 4.4)],
               [0.34, 0.26, 0.2, 0.15], 0x8a5c36, None, sides=6)
        for k in range(6):
            a = k / 6 * math.tau
            b.box((1.9, 0.55, 0.12), (0.65 + math.cos(a) * 0.95, 0.1 + math.sin(a) * 0.95, 4.35),
                  0x4fb848 if k % 2 else 0x3e983a, None, rot=(0.25, -0.25, a))

    @props_mod.prop
    def basalt_spire(b):
        for dx, dy, h, r in ((0, 0, 4.4, 0.85), (0.7, 0.4, 2.9, 0.55), (-0.6, -0.3, 3.4, 0.62)):
            b.cyl(r, r * 0.78, h, (dx, dy, h / 2), 0x2c2834, None, segs=6)
            b.cyl(r * 0.8, r * 0.78, 0.22, (dx, dy, h + 0.1), 0xff5a1f, None, segs=6)

    @props_mod.prop
    def lava_brazier(b):
        b.cyl(0.65, 0.85, 0.9, (0, 0, 0.45), 0x342c3c, None, segs=6)
        b.cyl(0.62, 0.1, 0.8, (0, 0, 1.25), 0xff7a3a, None, segs=5)
        b.cyl(0.35, 0.05, 0.5, (0, 0, 1.35), 0xf2b84b, None, segs=5)


def ensure_props():
    register_extra_props()
    objs = props_mod.build()
    lib.hide_coll("Props")
    return objs


# ---------------------------------------------------------------------------
# 4. CUSTOM MAP BUILDER FOR DESERT AND VOLCANO
# ---------------------------------------------------------------------------

EXTRA_SHAPES = {
    "pyramid_ruin": [(0, 0, 3.4)],
    "obelisk": [(0, 0, 0.8)],
    "cactus": [(0, 0, 0.45)],
    "palm_tree": [(0, 0, 0.5)],
    "basalt_spire": [(0, 0, 1.2)],
    "lava_brazier": [(0, 0, 0.85)],
}
map_layout.SHAPES.update(EXTRA_SHAPES)
map_layout.SPACING.update({
    "pyramid_ruin": 4.8, "obelisk": 1.3, "cactus": 0.9, "palm_tree": 1.4, "basalt_spire": 1.8, "lava_brazier": 1.2,
})

SIZE, HALF, STEP, CHUNK = 320, 160, 2, 40
N = SIZE + 1


def grid():
    gx, gz = np.meshgrid(np.arange(N) - HALF, np.arange(N) - HALF)
    return gx.astype(np.float64), gz.astype(np.float64)


def coarsen(h, seed):
    low = h[::STEP, ::STEP]
    a, b, c, d = low[:-1, :-1], low[:-1, 1:], low[1:, :-1], low[1:, 1:]
    rows, cols = np.meshgrid(np.arange(a.shape[0]), np.arange(a.shape[1]), indexing='ij')
    chance = map_shapes._hash(cols, rows, seed + 30) > 0.5
    steep = (np.maximum.reduce([a, b, c, d]) - np.minimum.reduce([a, b, c, d])) > 1.2
    diag = np.where(steep, np.abs(a - d) < np.abs(b - c), chance)
    hi = np.zeros((N, N), np.float64)
    hi[::2, ::2] = low
    hi[::2, 1::2] = (low[:, :-1] + low[:, 1:]) / 2
    hi[1::2, ::2] = (low[:-1, :] + low[1:, :]) / 2
    hi[1::2, 1::2] = np.where(diag, (a + d) / 2, (b + c) / 2)
    return hi.astype(np.float32), diag


def ground_h(h, x, z):
    fx = min(SIZE - 0.001, max(0.0, x + HALF))
    fz = min(SIZE - 0.001, max(0.0, z + HALF))
    i, j = int(fx), int(fz)
    u, v = fx - i, fz - j
    a, b, c, d = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return float(a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v)


def C(x):
    return np.array(lib.hexcol(x)[:3], np.float32)


def mix(a, b, t):
    return C(a) * (1 - t) + C(b) * t


def build_desert_map(props):
    SEED = 2027
    PLAZA_R = 16
    OASIS_WATER = -2.2
    REGIONS = [
        {"id": "oasis", "sx": -1, "sz": -1, "color": "#48c8a0", "water": OASIS_WATER},
        {"id": "dunes", "sx": 1, "sz": -1, "color": "#f2b84b"},
        {"id": "ruins", "sx": -1, "sz": 1, "color": "#d88a48"},
        {"id": "canyon", "sx": 1, "sz": 1, "color": "#c85a3a"},
    ]
    SHRINES = [
        {"x": -78, "z": -72, "kind": "spring"},
        {"x": 85, "z": -78, "kind": "bless"},
        {"x": -82, "z": 88, "kind": "challenge"},
        {"x": 90, "z": 92, "kind": "greed"},
        {"x": -35, "z": 95, "kind": "magnet"},
        {"x": 42, "z": -98, "kind": "spring"},
    ]
    ROADS = [
        [(0, 0), (-36, -34), (-78, -72)],
        [(0, 0), (42, -38), (85, -78)],
        [(0, 0), (-40, 44), (-82, 88)],
        [(0, 0), (44, 46), (90, 92)],
    ]

    gx, gz = grid()
    pd = map_shapes.roads_distance(gx, gz, ROADS, SEED)
    d_center = np.hypot(gx, gz)

    # Smooth sand dunes + oasis depression NW + stepped mesas SE
    dune = (np.sin((gx + gz) * 0.055) * 1.4 + vnoise(gx / 24, gz / 24, SEED) * 4.5 + vnoise(gx / 10, gz / 10, SEED + 1) * 1.4)
    oasis_d = np.hypot(gx + 75, gz + 75)
    oasis_pit = (1 - smooth(12, 34, oasis_d)) * 4.8
    mesa_d = np.hypot(gx - 95, gz - 95) - 28 + (vnoise(gx / 10, gz / 10, SEED + 3) - 0.5) * 7
    mesa = 6.5 * (1 - smooth(0, 3.0, mesa_d))

    h = dune * smooth(PLAZA_R, PLAZA_R + 12, d_center) - oasis_pit + mesa
    # Ramp up the SE mesa
    u = (gx - 58) * 0.707 + (gz - 58) * 0.707
    v = np.abs((gx - 58) * -0.707 + (gz - 58) * 0.707)
    side = 1 - smooth(4, 6, v)
    ramp = (1 - np.clip(u / 18, 0, 1)) * 6.5
    h = np.where((u > -2) & (u < 20), np.maximum(h, ramp * side + h * (1 - side)), h)
    # Border cliffs
    edge = HALF - np.maximum(np.abs(gx), np.abs(gz))
    h += np.where(edge < 10, (10 - edge) * 1.8 + vnoise(gx / 4, gz / 4, SEED + 9) * 2, 0)

    hi, diag = coarsen(h, SEED)

    class T:
        pass
    t = T()
    t.h, t.diag, t.pd = hi, diag, pd

    avg, slope, cx, cz, I, J = map_colors.quad_grid(hi)
    fine = vnoise(cx / 2.5, cz / 2.5, 11)[..., None]
    broad = vnoise(cx / 18, cz / 18, 12)[..., None]
    col = mix(0xe8ba6a, 0xd8a252, fine)
    col = np.where((broad > 0.58), mix(0xf4ce80, 0xe4b868, fine), col)
    col = np.where(((cx > 10) & (cz > 10))[..., None], mix(0xc86e44, 0xb25834, fine), col)
    col = np.where((slope > 1.35)[..., None], mix(0x9a5036, 0x7e402c, fine), col)
    # Oasis lush rim
    oasis_q = (np.hypot(cx + 75, cz + 75) < 34) & (avg < 0.8)
    col = np.where(oasis_q[..., None], mix(0x62a84a, 0x4e903e, fine), col)
    col = np.where(((np.hypot(cx + 75, cz + 75) < 28) & (avg < OASIS_WATER + 0.5))[..., None], mix(0x98d8b0, 0x78c098, fine), col)
    # Central plaza paving
    d_plaza = np.hypot(cx, cz)
    ring = ((np.floor(d_plaza / 2.5)).astype(int) & 1)[..., None].astype(np.float32)
    col = np.where((d_plaza < 14)[..., None], mix(0xd8b478, 0xc29a5e, ring), col)
    # Roads
    d_road = (pd[:-1, :-1] + pd[1:, 1:]) / 2
    col = np.where(((d_road < 2.4) & (slope < 1.5))[..., None], mix(0xc29054, 0xae7e46, fine), col)
    col = map_colors.ambient_occlusion(hi, col)
    col = np.clip(col, 0, 1).astype(np.float32)

    # Place desert props
    rnd = random.Random(SEED)
    items = []
    used = []
    for s in SHRINES:
        used.append((s["x"], s["z"], 6.0))

    def can_place(x, z, r):
        if abs(x) > HALF - 13 or abs(z) > HALF - 13 or math.hypot(x, z) < 13:
            return False
        if ground_h(hi, x, z) < OASIS_WATER + 0.4:
            return False
        return all((x - ux) ** 2 + (z - uz) ** 2 >= (r + ur) ** 2 for ux, uz, ur in used)

    # Landmarks: pyramids & obelisks
    for x, z, kind in [(-84, 52, "pyramid_ruin"), (62, -92, "pyramid_ruin"), (-38, -94, "obelisk"),
                       (46, 38, "obelisk"), (-48, 42, "obelisk"), (102, 86, "pyramid_ruin")]:
        items.append((kind, x, z, rnd.random() * math.tau, 1.15))
        used.append((x, z, 5.5))

    # Palms around oasis
    for k in range(18):
        a = k / 18 * math.tau
        px, pz = -75 + math.cos(a) * rnd.uniform(21, 29), -75 + math.sin(a) * rnd.uniform(21, 29)
        if can_place(px, pz, 1.8):
            items.append(("palm_tree", px, pz, rnd.random() * math.tau, rnd.uniform(0.9, 1.25)))
            used.append((px, pz, 1.8))

    # Scattered desert props
    pool = [("cactus", 25), ("rock_spire", 12), ("mesa_rock", 10), ("pillar_broken", 14),
            ("bone_pile", 18), ("obelisk", 6), ("rock_arch", 4), ("boulder_warm", 16), ("bush_dry", 14)]
    names, weights = zip(*pool)
    for _ in range(950):
        x, z = rnd.uniform(-HALF + 14, HALF - 14), rnd.uniform(-HALF + 14, HALF - 14)
        name = rnd.choices(names, weights=weights, k=1)[0]
        r = map_layout.spacing(name)
        if can_place(x, z, r):
            items.append((name, x, z, rnd.random() * math.tau, rnd.uniform(0.85, 1.25)))
            used.append((x, z, r))

    coll = lib.get_coll("MapDesert", clear=True)
    objs = []
    for ci in range(SIZE // CHUNK):
        for cj in range(SIZE // CHUNK):
            name = f"Desert_{ci}_{cj}"
            ob = bpy.data.objects.new(name, map_mesh.chunk_mesh(name, t, col, ci, cj))
            coll.objects.link(ob)
            objs.append(ob)

    water_ob = bpy.data.objects.new("Water_Oasis", map_mesh.water_mesh("Water_Oasis", hi, OASIS_WATER, lambda x, z: (x < 0) & (z < 0), 0x38d0c0))
    coll.objects.link(water_ob)
    objs.append(water_ob)

    # Merge prop chunks
    prop_groups = {}
    last = SIZE // CHUNK - 1
    for p in items:
        key = (min(last, int((p[1] + HALF) // CHUNK)), min(last, int((p[2] + HALF) // CHUNK)))
        prop_groups.setdefault(key, []).append(p)
    for (ci, cj), grp in sorted(prop_groups.items()):
        inst = []
        for name, x, z, rot, s in grp:
            mtx = Matrix.LocRotScale((x, -z, ground_h(hi, x, z) - 0.08 * s), Matrix.Rotation(rot, 3, 'Z').to_quaternion(), (s, s, s))
            inst.append((props[name].data, mtx))
        objs.append(lib.merge_mesh_instances(f"DesertProps_{ci}_{cj}", inst, coll))

    hi.astype('<f4').tofile(os.path.join(MODELS, "map_desert_height.bin"))
    shrines_meta = [dict(s, y=round(ground_h(hi, s["x"], s["z"]), 2)) for s in SHRINES]
    obstacles = []
    for n, x, z, rot, s in items:
        for ox, oz, r in map_layout.world_circles(n, x, z, rot, s):
            obstacles.append({"type": n, "x": round(ox, 2), "z": round(oz, 2), "r": round(r, 2)})

    meta = {
        "size": SIZE, "half": HALF,
        "height": {"file": "map_desert_height.bin", "resolution": SIZE + 1},
        "playableBounds": HALF - 9.0,
        "spawn": {"x": 0, "z": 0},
        "plazaRadius": PLAZA_R + 3,
        "regions": REGIONS,
        "shrines": shrines_meta,
        "obstacles": obstacles,
        "waterColor": 0x38d8c8,
        "skyColor": 0x482c1e,
        "fogColor": 0xc87a42,
    }
    with open(os.path.join(MODELS, "map_desert.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    lib.export_glb(objs, os.path.join(MODELS, "map_desert.glb"), export_animations=False, export_meshopt_compression_enable=True)
    lib.hide_coll("MapDesert")
    print("Exported map_desert.glb with", len(items), "props")


def build_volcano_map(props):
    SEED = 6661
    PLAZA_R = 16
    LAVA_LEVEL = -1.2
    REGIONS = [
        {"id": "forge", "sx": -1, "sz": -1, "color": "#ff7838"},
        {"id": "magma", "sx": 1, "sz": -1, "color": "#ff4220", "water": LAVA_LEVEL, "lava": True},
        {"id": "basalt", "sx": -1, "sz": 1, "color": "#9278b8", "water": LAVA_LEVEL, "lava": True},
        {"id": "ash_altar", "sx": 1, "sz": 1, "color": "#f2b84b"},
    ]
    SHRINES = [
        {"x": -80, "z": -76, "kind": "bless"},
        {"x": 86, "z": -70, "kind": "challenge"},
        {"x": -78, "z": 84, "kind": "greed"},
        {"x": 88, "z": 88, "kind": "spring"},
        {"x": 0, "z": -92, "kind": "magnet"},
        {"x": 0, "z": 96, "kind": "challenge"},
    ]
    ROADS = [
        [(0, 0), (-38, -36), (-80, -76)],
        [(0, 0), (42, -34), (86, -70)],
        [(0, 0), (-38, 42), (-78, 84)],
        [(0, 0), (44, 44), (88, 88)],
    ]

    gx, gz = grid()
    pd = map_shapes.roads_distance(gx, gz, ROADS, SEED)
    d_center = np.hypot(gx, gz)

    # Jagged volcanic terrain + magma lakes & river off the main roads
    ridge = (vnoise(gx / 18, gz / 18, SEED) * 4.5 + vnoise(gx / 7, gz / 7, SEED + 1) * 1.8 - 1.2)
    river_d = np.abs(gx - 95 - 16 * np.sin(gz * 0.04))
    river = (1 - smooth(7, 17, river_d)) * (gz < -10) * smooth(PLAZA_R + 6, PLAZA_R + 18, d_center) * smooth(4, 10, pd)
    pool1 = 1 - smooth(10, 24, np.hypot(gx - 42, gz + 106))
    pool2 = 1 - smooth(10, 24, np.hypot(gx + 106, gz - 42))
    pool3 = 1 - smooth(8, 20, np.hypot(gx + 40, gz - 108))
    river = np.maximum(river, np.maximum(pool1, np.maximum(pool2, pool3)) * smooth(4, 9, pd))
    h = ridge * smooth(PLAZA_R, PLAZA_R + 10, d_center)
    h = h * (1 - river) + (-2.8) * river
    # Obsidian fortress terrace NW
    fort_d = np.maximum(np.abs(gx + 80), np.abs(gz + 76)) - 20
    h = np.where(fort_d < 3.0, np.maximum(h, 4.5 * (1 - smooth(0, 2.5, fort_d))), h)
    # Border crater walls
    edge = HALF - np.maximum(np.abs(gx), np.abs(gz))
    h += np.where(edge < 11, (11 - edge) * 2.1 + vnoise(gx / 3.5, gz / 3.5, SEED + 9) * 2.4, 0)

    hi, diag = coarsen(h, SEED)

    class T:
        pass
    t = T()
    t.h, t.diag, t.pd = hi, diag, pd

    avg, slope, cx, cz, I, J = map_colors.quad_grid(hi)
    fine = vnoise(cx / 2.2, cz / 2.2, 31)[..., None]
    heat = vnoise(cx / 14, cz / 14, 32)[..., None]
    col = mix(0x2d2434, 0x221b28, fine)
    col = np.where((heat > 0.62), mix(0x462b30, 0x362028, fine), col)
    col = np.where((slope > 1.3)[..., None], mix(0x4c3c52, 0x3a2c40, fine), col)
    # Glowing molten crust near lava level
    col = np.where((avg < LAVA_LEVEL + 0.9)[..., None], mix(0x88301c, 0x5c2018, fine), col)
    col = np.where((avg < LAVA_LEVEL + 0.35)[..., None], mix(0xff5a18, 0xd83a14, fine), col)
    # Plaza ash-stone tiles
    d_plaza = np.hypot(cx, cz)
    ring = ((np.floor(d_plaza / 2.5)).astype(int) & 1)[..., None].astype(np.float32)
    col = np.where((d_plaza < 14)[..., None], mix(0x483f54, 0x3a3244, ring), col)
    d_road = (pd[:-1, :-1] + pd[1:, 1:]) / 2
    col = np.where(((d_road < 2.4) & (slope < 1.5))[..., None], mix(0x5a4c62, 0x483c52, fine), col)
    col = map_colors.ambient_occlusion(hi, col)
    col = np.clip(col, 0, 1).astype(np.float32)

    rnd = random.Random(SEED)
    items = []
    used = [(s["x"], s["z"], 6.0) for s in SHRINES]

    def can_place(x, z, r):
        if abs(x) > HALF - 13 or abs(z) > HALF - 13 or math.hypot(x, z) < 13:
            return False
        if ground_h(hi, x, z) < LAVA_LEVEL + 0.45:
            return False
        return all((x - ux) ** 2 + (z - uz) ** 2 >= (r + ur) ** 2 for ux, uz, ur in used)

    # Braziers ringing the plaza
    for k in range(8):
        a = k / 8 * math.tau
        bx, bz = math.cos(a) * 14, math.sin(a) * 14
        items.append(("lava_brazier", bx, bz, a, 1.0))
        used.append((bx, bz, 1.8))

    pool = [("basalt_spire", 22), ("crystal", 16), ("lava_brazier", 12), ("bone_pile", 22),
            ("tree_dead", 14), ("rock_big", 14), ("rock_arch", 4), ("pillar_broken", 12), ("campfire", 8)]
    names, weights = zip(*pool)
    for _ in range(900):
        x, z = rnd.uniform(-HALF + 14, HALF - 14), rnd.uniform(-HALF + 14, HALF - 14)
        name = rnd.choices(names, weights=weights, k=1)[0]
        r = map_layout.spacing(name)
        if can_place(x, z, r):
            items.append((name, x, z, rnd.random() * math.tau, rnd.uniform(0.85, 1.25)))
            used.append((x, z, r))

    coll = lib.get_coll("MapVolcano", clear=True)
    objs = []
    for ci in range(SIZE // CHUNK):
        for cj in range(SIZE // CHUNK):
            name = f"Volcano_{ci}_{cj}"
            ob = bpy.data.objects.new(name, map_mesh.chunk_mesh(name, t, col, ci, cj))
            coll.objects.link(ob)
            objs.append(ob)

    lava_ob = bpy.data.objects.new("Water_Lava", map_mesh.water_mesh("Water_Lava", hi, LAVA_LEVEL, lambda x, z: np.ones_like(x, dtype=bool), 0xff5a18))
    coll.objects.link(lava_ob)
    objs.append(lava_ob)

    prop_groups = {}
    last = SIZE // CHUNK - 1
    for p in items:
        key = (min(last, int((p[1] + HALF) // CHUNK)), min(last, int((p[2] + HALF) // CHUNK)))
        prop_groups.setdefault(key, []).append(p)
    for (ci, cj), grp in sorted(prop_groups.items()):
        inst = []
        for name, x, z, rot, s in grp:
            mtx = Matrix.LocRotScale((x, -z, ground_h(hi, x, z) - 0.08 * s), Matrix.Rotation(rot, 3, 'Z').to_quaternion(), (s, s, s))
            inst.append((props[name].data, mtx))
        objs.append(lib.merge_mesh_instances(f"VolcanoProps_{ci}_{cj}", inst, coll))

    hi.astype('<f4').tofile(os.path.join(MODELS, "map_volcano_height.bin"))
    shrines_meta = [dict(s, y=round(ground_h(hi, s["x"], s["z"]), 2)) for s in SHRINES]
    obstacles = []
    for n, x, z, rot, s in items:
        for ox, oz, r in map_layout.world_circles(n, x, z, rot, s):
            obstacles.append({"type": n, "x": round(ox, 2), "z": round(oz, 2), "r": round(r, 2)})

    meta = {
        "size": SIZE, "half": HALF,
        "height": {"file": "map_volcano_height.bin", "resolution": SIZE + 1},
        "playableBounds": HALF - 9.0,
        "spawn": {"x": 0, "z": 0},
        "plazaRadius": PLAZA_R + 3,
        "regions": REGIONS,
        "shrines": shrines_meta,
        "obstacles": obstacles,
        "waterColor": 0xff5a18,
        "isLava": True,
        "lavaLevel": LAVA_LEVEL,
        "skyColor": 0x1c0b16,
        "fogColor": 0x3b121c,
    }
    with open(os.path.join(MODELS, "map_volcano.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    lib.export_glb(objs, os.path.join(MODELS, "map_volcano.glb"), export_animations=False, export_meshopt_compression_enable=True)
    lib.hide_coll("MapVolcano")
    print("Exported map_volcano.glb with", len(items), "props")


def main():
    sc = bpy.context.scene
    sc.render.fps = 24
    sc.view_settings.view_transform = "Standard"
    for name in ("Skeleton", "Goblin"):
        lib.hide_coll(name)

    build_heroes()
    build_pickups()
    props = ensure_props()
    build_desert_map(props)
    build_volcano_map(props)
    print("ALL MEGABONK BLENDER ASSETS BUILT SUCCESSFULLY!")


if __name__ == "__main__":
    main()
