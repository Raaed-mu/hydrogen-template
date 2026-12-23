"""Builds game-ready vehicles. Blender space: metres, Z up, car faces -Y (Unity +Z).  blender -b -P build_cars.py -- coastline"""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from common import *
import re
from build_cars_parts import tyre

CARS = {
    'coastline':   dict(asset='Vehicle_Coastline', file='sportscarB/sportscarB.blend', flip=False, body=80000, sub=1, paint=0x1583E8, wing=None),
    'thunderbolt': dict(asset='Vehicle_Thunderbolt', file='muscleB/muscleB.blend', flip=True, body=80000, sub=1, paint=0xFFB000, wing='gt'),
    'dunehopper':  dict(asset='Vehicle_DuneHopper', file='concept/concept.glb', flip=False, body=84000, sub=9, paint=0xD9101C, wing='gt')}
RULES = {
    'coastline': [('Car Paint.002', 'CarPaint'), ('Car Paint.003', 'CarGloss'), ('Car Paint.001', 'CarInterior'), ('Fabric|Material.001|Material.002', 'CarInterior'), ('red glass', 'CarTaillight'), ('emission', 'CarTaillight'),
        ('glass clear|darker glass|Glass with', 'CarGlass'), ('Carlight', 'CarHeadlight'), ('dark chrome', 'CarRimDark'), ('chrome|aluminium', 'CarChrome'), ('Carbon', 'CarCarbon'), ('wheels.001', 'CarRim'), ('SideWall|Rubber', 'CarTyre'), ('Lack', 'CarGloss'), ('.', 'CarPlastic')],
    'thunderbolt': [('Car paint.003', 'CarPaint'), ('Car paint.002', 'CarCaliper'), ('Piano', 'CarGloss'), ('white|led|Emission', 'CarHeadlight'), ('orange', 'CarIndicator'), ('red', 'CarTaillight'), ('Glass|Material.003', 'CarGlass'), ('Steel', 'CarRim'), ('Carbon', 'CarCarbon'), ('Rubber', 'CarTyre'), ('.', 'CarPlastic')],
    'dunehopper': [('Paint 1', 'CarPaint'), ('Paint 2', 'CarCarbon'), ('Glass', 'CarGlass'), ('Rim1', 'CarRim'), ('Rim2', 'CarRimDark'), ('Brake', 'CarCaliper'), ('Interior', 'CarInterior'), ('Headl', 'CarHeadlight'), ('Tail', 'CarTaillight'), ('.', 'CarPlastic')]}

def loft(sections, mat):
    k = len(sections[0]); vs = [p for s in sections for p in s]; fs = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(len(sections) - 1) for j in range(k)]
    fs += [tuple(range(k))[::-1], tuple((len(sections) - 1) * k + j for j in range(k))]
    m = bpy.data.meshes.new('l'); m.from_pydata(vs, [], fs); m.materials.append(material(mat, CAR_MATERIALS[mat]))
    bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(m); return new_object('wing', m)

def surface_z(objs, x, y):
    best = -9
    for o in objs:
        ok, p, _, _ = o.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))
        if ok: best = max(best, p.z)
    return best

def wing(body, rear, width):
    parts = []; y = rear - .22; deck = max(surface_z([body], s * .5, y) for s in (-1, 1)); top = deck + .20
    foil = [(0, 0), (.05, .021), (.13, .026), (.22, .016), (.30, -.004), (.30, -.01), (.2, -.004), (.1, -.004), (.03, -.012)]
    sec = [[(x, y - .1 + c, top + .035 * (1 - (x / (width / 2)) ** 2) + t + c * .22) for c, t in foil] for x in [width * (i / 12 - .5) for i in range(13)]]
    parts.append(loft(sec, 'CarCarbon'))
    for s in (-1, 1):
        x = s * width / 2
        parts.append(loft([[(x + d, y - .13, top - .07), (x + d, y + .26, top - .05), (x + d, y + .27, top + .13), (x + d, y + .05, top + .11), (x + d, y - .13, top + .04)] for d in (-.008, .008)], 'CarGloss'))
        q = s * .46; z0 = surface_z([body], q, y) - .03
        parts.append(loft([[(q + d, y - .07, z0), (q + d, y + .07, z0), (q + d, y + .15, top + .05), (q + d, y + .03, top + .045)] for d in (-.011, .011)], 'CarCarbon'))
    return parts

def main(key):
    cfg = CARS[key]; path = os.path.join(SRC, cfg['file'])
    if path.endswith('.glb'): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path)
    else: bpy.ops.wm.open_mainfile(filepath=path, use_scripts=False)
    rules = RULES[key]
    def pick(name, obj):
        n = obj.name.lower()
        if key == 'dunehopper':
            if 'taillights' in n and 'panel' not in n: return 'CarTaillight'
            if 'turnsignal' in n: return 'CarIndicator'
            if 'headlight' in n: return 'CarHeadlight'
            if n.startswith('interiorseatscolor'): return 'CarInterior'
        if key == 'thunderbolt' and n == 'light': return {'Material.003': 'CarHeadlight', 'led.001': 'CarHeadlight'}.get(name, 'CarGloss')
        if key == 'coastline' and n.startswith('basemesh .0') and name.startswith('emission') and obj.matrix_world.to_translation().y > 90: return 'CarHeadlight'
        return next(v for k, v in rules if re.search(k, name or 'none'))
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type == 'SUBSURF': m.levels = m.render_levels = min(cfg['sub'] if len(o.data.polygons) < 80000 and not (key == 'coastline' and len(o.data.polygons) > 4000) else 0, m.levels or m.render_levels)
            if m.type == 'BEVEL': m.segments = min(m.segments, 1)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); turn = Matrix.Rotation(math.pi, 4, 'Z') if cfg['flip'] else Matrix()
    keep = []
    placed = [(i.object.original, i.matrix_world.copy()) for i in dg.object_instances if i.object.type == 'MESH' and not i.object.original.hide_render]
    for original, world in placed:
        o = original.evaluated_get(dg); n = original.name.lower()
        if re.search(r'pilotsport|license|licen[cs]e plate|emblem|^number|^stub|wheel.*tire|wheel.*tyre|camera|floormat', n): continue
        mesh = bpy.data.meshes.new_from_object(o, preserve_all_data_layers=False, depsgraph=dg)
        if not mesh or not len(mesh.polygons): continue
        names = [(m.name if m else '') for m in mesh.materials] or ['']; slots = [pick(m, original) for m in names]
        mesh.transform(turn @ world); keep.append([original.name, mesh, slots, None])
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
    for k, v in CAR_MATERIALS.items(): material(k, v)
    bpy.data.materials['CarPaint'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*srgb(cfg['paint']), 1)
    body, wheels = [], []
    for name, mesh, slots, _ in keep:
        index = [f.material_index for f in mesh.polygons]; mesh.materials.clear()
        for s in slots: mesh.materials.append(bpy.data.materials[s])
        mesh.polygons.foreach_set('material_index', [min(i, len(slots) - 1) for i in index])
        o = new_object(name, mesh)
        while len(mesh.uv_layers): mesh.uv_layers.remove(mesh.uv_layers[0])
        while len(mesh.color_attributes): mesh.color_attributes.remove(mesh.color_attributes[0])
        n = name.lower(); is_wheel = ('wheel' in n and 'steering' not in n and 'arch' not in n) or (key == 'coastline' and re.match(r'circle|rim_|wheel|cylinder', n) and mesh_low(o))
        (wheels if is_wheel else body).append(o)
    print('WHEELS', key, len(wheels))
    ymin = min((o.matrix_world @ Vector(b)).y for o in body for b in o.bound_box); ymax = max((o.matrix_world @ Vector(b)).y for o in body for b in o.bound_box); shift = -(ymin + ymax) / 2
    # wheels: gather everything near the rear-left hub, reuse it for all four corners so every wheel is straight and identical
    activate(*wheels); bpy.ops.object.join(); w = bpy.context.view_layer.objects.active; w.data.transform(Matrix.Translation((0, shift, 0)))
    hub = {'coastline': (.83, 1.37 + shift, .38), 'thunderbolt': (.79, 1.16 + shift, .36), 'dunehopper': (.99, 1.31 + shift, .38)}[key]
    front = {'coastline': -1.35, 'thunderbolt': -1.64, 'dunehopper': -1.48}[key] + shift
    bm = bmesh.new(); bm.from_mesh(w.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x < .3 or abs(v.co.y - hub[1]) > .6], context='VERTS'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if key != 'thunderbolt' and math.hypot(v.co.y - hub[1], v.co.z - hub[2]) > .325], context='VERTS'); bm.to_mesh(w.data)
    xs = [v.co.x for v in w.data.vertices]; outer = max(xs); w.data.transform(Matrix.Translation((-hub[0], -hub[1], -hub[2])))
    rads = [math.hypot(v.co.y, v.co.z) for v in w.data.vertices]; R = {'coastline': .385, 'thunderbolt': .36, 'dunehopper': .385}[key]
    decimate(w, 5200)
    print('RIM', key, 'outer', outer, 'maxr', max(rads))
    if key != 'thunderbolt':
        t = new_object('t', tyre(R, .29, max(rads) * .97)); t.location.x = min(outer - hub[0] - .145 + .012, .05); activate(w, t); bpy.ops.object.transform_apply(); bpy.ops.object.join()
    smooth(w, 38)
    activate(*body); bpy.ops.object.join(); b = bpy.context.view_layer.objects.active; b.data.transform(Matrix.Translation((0, shift, 0))); b.name = 'Body'
    bm = bmesh.new(); bm.from_mesh(b.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004)
    slot = {m.name: i for i, m in enumerate(b.data.materials)}
    if 'CarTaillight' not in slot: b.data.materials.append(bpy.data.materials['CarTaillight']); slot['CarTaillight'] = len(b.data.materials) - 1
    head = {i for i, m in enumerate(b.data.materials) if m.name == 'CarHeadlight'}
    for f in bm.faces:
        if f.material_index in head and f.calc_center_median().y > 0: f.material_index = slot['CarTaillight']
    inside = [f for f in bm.faces if b.data.materials[f.material_index].name != 'CarPaint' and any(abs((c := f.calc_center_median()).x) > .6 and math.hypot(c.y - y, c.z - hub[2]) < R + .012 for y in (front, hub[1]))]
    bmesh.ops.delete(bm, geom=inside, context='FACES'); bm.to_mesh(b.data)
    activate(b); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT'); parts = [o for o in bpy.context.selected_objects]
    share = {'CarPaint': .5, 'CarInterior': .06, 'CarPlastic': .1, 'CarCarbon': .1, 'CarGlass': .08, 'CarGloss': .1, 'CarChrome': .05, 'CarHeadlight': .04, 'CarTaillight': .05}
    for p in parts:
        mat = p.active_material.name if p.active_material else '?'; p.name = mat; before = tris(p); decimate(p, int(cfg['body'] * share.get(mat, .03))); print('PART', key, mat, before, tris(p))
    rear = (ymax - ymin) / 2; paint = next(p for p in parts if p.name.startswith('CarPaint')); extra = wing(paint, rear, 1.62) if cfg['wing'] else []
    if key == 'dunehopper':                                                      # rear detailing: plate recess, twin exhausts
        def back_y(x, z):
            hits = [p.y for p in [q.ray_cast(Vector((x, 9, z)), Vector((0, -1, 0)))[1] for q in parts if q.ray_cast(Vector((x, 9, z)), Vector((0, -1, 0)))[0]]]; return max(hits) if hits else rear
        w2, z0, z1 = .62, .50, .66; extra.append(loft([[(x, back_y(x, z0) - .03, z0), (x, back_y(x, z0) + .012, z0), (x, back_y(x, z1) + .012, z1), (x, back_y(x, z1) - .03, z1)] for x in [w2 * (i / 8 - 1) + i / 8 * w2 for i in range(9)]], 'CarGloss'))
        extra.append(loft([[(x, back_y(x, .565) - .01, .568), (x, back_y(x, .565) + .026, .568), (x, back_y(x, .595) + .026, .592), (x, back_y(x, .595) - .01, .592)] for x in [.54 * (i / 4 - 1) for i in range(9)]], 'CarTaillight'))
        for sx in (-1, 1):
            for dx in (0, .13):
                for r, m, d in ((.052, 'CarChrome', .05), (.043, 'CarGloss', .052)): y = back_y(sx * (.42 + dx), .24); extra.append(loft([[(sx * (.42 + dx) + r * math.cos(a), yy, .24 + r * math.sin(a)) for a in [2 * math.pi * i / 16 for i in range(16)]] for yy in (y - .1, y + d)], m))
    activate(*(parts + extra)); bpy.context.view_layer.objects.active = paint; bpy.ops.object.join(); b = paint; b.name = 'Body'; smooth(b, 34)
    root = bpy.data.objects.new(cfg['asset'], None); bpy.context.scene.collection.objects.link(root); b.parent = root
    lod = b.copy(); lod.data = b.data.copy(); bpy.context.scene.collection.objects.link(lod); lod.name = 'Body_LOD1'; decimate(lod, 11000); smooth(lod, 40); lod.parent = b
    for name, sx, y in (('WheelFL', 1, front), ('WheelFR', -1, front), ('WheelRL', 1, hub[1]), ('WheelRR', -1, hub[1])):
        c = new_object(name, w.data if sx > 0 else w.data.copy(), root)
        if sx < 0: c.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
        c.location = (sx * hub[0], y, R)
    bpy.data.objects.remove(w)
    for m in bpy.data.meshes:
        if not m.uv_layers: m.uv_layers.new(name='UVMap')
    for o in root.children:
        if o.name == 'Body': o.location.z = R - hub[2]
    print('RESULT', key, 'body', tris(b), 'lod1', tris(lod), 'wheel', tris(bpy.data.objects['WheelFL']), 'size', [round(x, 2) for x in b.dimensions])
    export_fbx(os.path.join(ROOT, 'Assets/Art/Vehicles', cfg['asset'] + '.fbx'), [root])
    os.makedirs(WORK, exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, cfg['asset'] + '.blend'))

def mesh_low(o):
    return max((o.matrix_world @ Vector(b)).z for b in o.bound_box) < .8 and max(abs((o.matrix_world @ Vector(b)).x) for b in o.bound_box) > .7
main(sys.argv[-1])
