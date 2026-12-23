"""Trackside props: start gantry, sponsor board, parasol, feather flag, tyre wall, nitro pad, pickup, balloon."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from common import *
from build_cars_parts import tyre
OUT = os.path.join(ROOT, 'Assets/Art/Props'); T = os.path.join(ROOT, 'Assets/Art/Track'); bpy.ops.wm.read_factory_settings(use_empty=True)
M = {'PropSteel': (0xB9BEC4, .9, .32, 0, 1, 0), 'PropDark': (0x17191D, .2, .45, 0, 1, 0), 'PropWood': (0x8A5A32, 0, .7, 0, 1, 0), 'PropSoil': (0x4A3A22, 0, .95, 0, 1, 0), 'PropFabricRed': (0xE02236, 0, .8, 0, 1, 0), 'PropFabricWhite': (0xF4F1E8, 0, .8, 0, 1, 0), 'PropFabricTeal': (0x10A7B5, 0, .8, 0, 1, 0), 'PropFabricYellow': (0xFFC21C, 0, .8, 0, 1, 0),
     'NitroGlow': (0x18D8FF, 0, .3, 0, 1, 6), 'PickupGold': (0xFFC02A, 1, .22, .5, 1, .2), 'CarTyre': CAR_MATERIALS['CarTyre'], 'Balloon': (0xF01830, 0, .13, 1, 1, 0), 'BalloonString': (0xF2F2F2, 0, .6, 0, 1, 0)}
for k, v in M.items(): material(k, v)
ban = bpy.data.materials.new('Banner'); ban.use_nodes = True; t = ban.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(T, 'Banners.jpg')); ban.node_tree.links.new(t.outputs[0], ban.node_tree.nodes['Principled BSDF'].inputs[0]); ban.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .45
P = []
def add(mesh, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.):
    o = bpy.context.view_layer.objects.active if mesh is None else new_object('p', mesh); o.location = loc; o.rotation_euler = rot; o.data.materials.clear(); o.data.materials.append(bpy.data.materials[mat]); activate(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; bpy.ops.object.modifier_apply(modifier='b')
    P.append(o); return o
def box(size, loc, mat, bevel=.01, rot=(0, 0, 0)): bpy.ops.mesh.primitive_cube_add(size=1); bpy.context.object.scale = size; return add(None, mat, loc, rot, bevel)
def rod(a, b, r, mat, n=8): a, b = Vector(a), Vector(b); d = b - a; bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=d.length); return add(None, mat, (a + b) / 2, d.to_track_quat('Z', 'Y').to_euler())
def quad(pts, row, u0=0., u1=1.):   # pts: bl, br, tr, tl
    m = bpy.data.meshes.new('q'); m.from_pydata(pts, [], [(0, 1, 2, 3)]); u = m.uv_layers.new(name='UVMap'); v1 = 1 - row * .25; v0 = v1 - .25
    for i, q in enumerate(((u0, v0), (u1, v0), (u1, v1), (u0, v1))): u.data[i].uv = q
    return add(m, 'Banner')
def finish(name, angle=35):
    global P
    for o in P:
        if not o.data.uv_layers: o.data.uv_layers.new(name='UVMap')
        o.data.uv_layers[0].name = 'UVMap'
    activate(*P); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; smooth(o, angle); P = []; print('RESULT', name, tris(o), [round(x, 2) for x in o.dimensions]); export_fbx(os.path.join(OUT, name + '.fbx'), [o]); return o
W = 10.7   # gantry: box truss over the start line
for s in (-1, 1):
    for dx in (-.35, .35):
        for dy in (-.35, .35): rod((s * W + dx, dy, 0), (s * W + dx, dy, 7.4), .05, 'PropSteel')
    for i in range(9):
        z = i * .85 + .3
        for dy in (-.35, .35): rod((s * W - .35, dy, z), (s * W + .35, dy, z + (.8 if i < 8 else 0)), .026, 'PropSteel', 6)
        for dx in (-.35, .35): rod((s * W + dx, -.35, z + (.8 if i < 8 else 0)), (s * W + dx, .35, z), .026, 'PropSteel', 6)
    box((1.3, 1.3, .5), (s * W, 0, .25), 'PropDark', .05)
for dy in (-.35, .35):
    for z in (6.0, 7.4): rod((-W, dy, z), (W, dy, z), .05, 'PropSteel')
    for i in range(20): x = -W + i * W / 10; rod((x, dy, 6.0 if i % 2 else 7.4), (x + W / 10, dy, 7.4 if i % 2 else 6.0), .026, 'PropSteel', 6)
for y, s in ((-.42, 1), (.42, -1)): quad([(-s * 8.6, y, 5.95), (s * 8.6, y, 5.95), (s * 8.6, y, 7.75), (-s * 8.6, y, 7.75)], 1)
for x in (-3, -1.5, 0, 1.5, 3): box((.62, .3, .62), (x, 0, 5.45), 'PropDark', .06)
finish('Gantry')
for r in range(4):
    for y, s in ((-.05, 1), (.05, -1)): quad([(-s * 3, y, .55), (s * 3, y, .55), (s * 3, y, 2.05), (-s * 3, y, 2.05)], r)
    box((6.1, .07, 1.6), (0, 0, 1.3), 'PropDark', .01)
    for x in (-2.7, 0, 2.7): rod((x, .0, -.4), (x, 0, 2.1), .045, 'PropSteel'); rod((x, .05, 1.7), (x, .9, 0), .03, 'PropSteel', 6)
    finish('SponsorBoard_' + 'ABCD'[r])
n = 16                                 # parasol with sagging panels
for k, mat in enumerate(('PropFabricRed', 'PropFabricWhite')):
    vs, fs = [], []
    for g in range(k, 8, 2):
        for i in range(5):
            for j in range(5): a = 2 * math.pi * (g + j / 4) / 8; r = 1.75 * i / 4; sag = (1 - abs(j / 2 - 1)) * .07 * i / 4; vs.append((r * math.cos(a), r * math.sin(a), 2.62 - .16 * r ** 1.7 - sag))
        b = len(vs) - 25; fs += [(b + i * 5 + j, b + i * 5 + 5 + j, b + i * 5 + 6 + j, b + i * 5 + j + 1) for i in range(4) for j in range(4)]
    m = bpy.data.meshes.new('u'); m.from_pydata(vs, [], fs); o = add(m, mat); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .015; activate(o); bpy.ops.object.modifier_apply(modifier='s')
rod((0, 0, -.3), (0, 0, 2.75), .035, 'PropWood')
for s in (-1, 1): box((.62, 1.5, .07), (s * 1.0, .1, .34), 'PropFabricTeal', .03); box((.62, .75, .07), (s * 1.0, 1.05, .58), 'PropFabricTeal', .03, (.75, 0, 0)); [rod((s * 1.0 + a, b, 0), (s * 1.0 + a, b, .32), .025, 'PropWood', 6) for a in (-.27, .27) for b in (-.55, .7)]
finish('Parasol')
for k, mat in enumerate(('PropFabricRed', 'PropFabricYellow', 'PropFabricTeal')):
    N = 14; pole = [(0, 0, -.4), (0, 0, 3.4)] + [(.9 * math.sin(a) ** 2, 0, 3.4 + 1.1 * math.sin(a)) for a in [i / 6 * math.pi / 2 for i in range(1, 7)]]
    for a, b in zip(pole, pole[1:]): rod(a, b, .022, 'PropDark', 6)
    vs, fs = [], []
    for i in range(N + 1):
        z = .9 + 3.5 * i / N; x0 = 0 if z < 3.4 else .9 * ((z - 3.4) / 1.1) ** 2; w = .92 - x0 * .98 if z > 1.2 else .92 * (.55 + .45 * (z - .9) / .3)
        for j in range(5): vs.append((x0 + w * j / 4, .1 * math.sin(j * 1.3 + z * 1.6) * j / 4, z))
    fs = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(N) for j in range(4)]; m = bpy.data.meshes.new('f'); m.from_pydata(vs, [], fs); add(m, mat); finish('FeatherFlag_' + 'ABC'[k], 80)
for i in range(6):
    for j in range(5): o = new_object('t', tyre(.33, .24, .19)); o.data.materials[0] = bpy.data.materials['CarTyre' if (i + j) % 3 else 'PropFabricWhite' if i % 2 else 'PropFabricRed']; o.location = ((i - 2.5) * .67, 0, .12 + j * .245); o.rotation_euler = (0, math.pi / 2, 0); activate(o); bpy.ops.object.transform_apply(); decimate(o, 260); P.append(o)
finish('TyreWall')
for r0, r1, z0, z1, mat in ((1.0, .86, 0, .42, 'PropFabricWhite'),):      # unit-radius planter for the arena islands
    k = 48; pr = [(1.02, 0), (1.0, .36), (.97, .42), (.88, .42), (.86, .34)]
    for q in range(12):
        vs = [(r * math.cos(a), r * math.sin(a), z) for a in [2 * math.pi * (q * 4 + e) / k for e in range(5)] for r, z in pr]; m = bpy.data.meshes.new('i'); m.from_pydata(vs, [], [(e * 5 + f, e * 5 + 5 + f, e * 5 + 6 + f, e * 5 + f + 1) for e in range(4) for f in range(4)]); add(m, 'PropFabricRed' if q % 2 else 'PropFabricWhite')
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=.88, fill_type='NGON'); add(None, 'PropSoil', (0, 0, .36))
finish('PlantedIsland')
box((4.0, 5.2, .05), (0, 0, .005), 'PropDark', .02)
for i in range(4):
    y = 1.9 - i * 1.15; vs = [(-1.6, y + .35, .036), (0, y - .55, .036), (1.6, y + .35, .036), (1.6, y - .02, .036), (0, y - .92, .036), (-1.6, y - .02, .036)]; m = bpy.data.meshes.new('c'); m.from_pydata(vs, [], [(0, 5, 4, 1), (1, 4, 3, 2)]); add(m, 'NitroGlow')
finish('NitroPad')
bpy.ops.mesh.primitive_torus_add(major_segments=40, minor_segments=10, major_radius=.92, minor_radius=.075); add(None, 'PickupGold', (0, 0, 1.25), (math.pi / 2, 0, 0)); bpy.ops.mesh.primitive_torus_add(major_segments=40, minor_segments=8, major_radius=.78, minor_radius=.025); add(None, 'NitroGlow', (0, 0, 1.25), (math.pi / 2, 0, 0)); finish('PickupRing', 60)
# balloon: latex teardrop, knot, lip and a hanging ribbon; origin at the car end of the string, as BalloonView expects
def lathe(prof, seg, mat):
    vs = [(r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), z) for r, z in prof for j in range(seg)]; fs = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(len(prof) - 1) for j in range(seg)]; m = bpy.data.meshes.new('l'); m.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(m); return add(m, mat)
R = .30; H = 1.05; pr = []
for i in range(17):
    a = math.pi * i / 16; z = -math.cos(a); r = math.sin(a) ** (.92 if z > 0 else 1.16); pr.append((max(r * R, .012 if i == 0 else 0), H + .38 + z * (R * 1.12 if z > 0 else .38)))
lathe([(.045, H - .055), (.03, H - .03), (.014, H - .012), (.018, H - .002)] + pr, 24, 'Balloon'); env = finish('BalloonEnvelope', 80)
pts = [Vector((.03 * math.sin(i * .8), .025 * math.sin(i * .55 + 1), H * i / 10)) for i in range(11)]
for a, b in zip(pts, pts[1:]): rod(a, b, .006, 'BalloonString', 5)
finish('BalloonString', 80)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, 'props.blend'))
