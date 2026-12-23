"""Converts Poly Haven (CC0) plants and rocks to mobile budgets: picked variant, reduced mesh, alpha packed into the albedo."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from common import *
import numpy as np
PH = os.environ['BB_PH']
JOBS = [('fern_02', 'Fern', 1500, 1.5, 1), ('calathea_orbifolia_01', 'Calathea', 1500, 1.9, 1), ('anthurium_botany_01', 'Anthurium', 1200, 1.7, 1), ('flower_gazania', 'Gazania', 1600, 1.6, 1), ('rock_07', 'Rock', 1400, 1, 0), ('namaqualand_boulder_02', 'Boulder', 3000, 1, 0)]
bpy.ops.wm.read_factory_settings(use_empty=True); keep = []
for key, name, budget, scale, plant in JOBS:
    out = os.path.join(ROOT, 'Assets/Art/Vegetation' if plant else 'Assets/Art/Rocks'); os.makedirs(out, exist_ok=True); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/{key}/{key}.gltf'); new = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    new.sort(key=lambda o: -(o.dimensions.x * o.dimensions.y * o.dimensions.z)); o = new[0]; m = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform(Matrix.Diagonal((*m.to_scale(), 1)) if False else m); o.matrix_world = Matrix()
    for x in [x for x in bpy.data.objects if x not in before and x != o]: bpy.data.objects.remove(x)
    vs = [v.co for v in o.data.vertices]; c = Vector(((min(v.x for v in vs) + max(v.x for v in vs)) / 2, (min(v.y for v in vs) + max(v.y for v in vs)) / 2, min(v.z for v in vs))); o.data.transform(Matrix.Diagonal((scale,) * 3 + (1,)) @ Matrix.Translation(-c)); decimate(o, budget); o.name = name; o.data.name = name
    t = os.path.join(PH, key, 'textures'); pick = lambda s: next(os.path.join(t, f) for f in os.listdir(t) if s in f); resize(pick('nor_gl'), os.path.join(out, name + '_Normal.jpg'), 1024 if not plant else 512)
    a = os.path.join(PH, key, 'alpha.png'); dst = os.path.join(out, name + ('_Albedo.png' if plant else '_Albedo.jpg'))
    if plant:
        d = bpy.data.images.load(pick('diff')); al = bpy.data.images.load(a); w, h = d.size; al.scale(w, h); b = np.empty(w * h * 4, 'f'); d.pixels.foreach_get(b); q = np.empty(w * h * 4, 'f'); al.pixels.foreach_get(q); b[3::4] = q[0::4]; r = bpy.data.images.new('r', w, h, alpha=True); r.alpha_mode = 'CHANNEL_PACKED'; r.pixels.foreach_set(b); r.filepath_raw = dst; r.file_format = 'PNG'; r.save()
    else: resize(pick('diff'), dst, 1024)
    mt = bpy.data.materials.new(name); mt.use_nodes = True; n = mt.node_tree; bs = n.nodes['Principled BSDF']; i = n.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(dst); n.links.new(i.outputs[0], bs.inputs[0]); bs.inputs['Roughness'].default_value = .6 if plant else .85
    if plant: i.image.alpha_mode = 'CHANNEL_PACKED'; g = n.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .4; n.links.new(i.outputs[1], g.inputs[0]); n.links.new(g.outputs[0], bs.inputs['Alpha'])
    j = n.nodes.new('ShaderNodeTexImage'); j.image = bpy.data.images.load(os.path.join(out, name + '_Normal.jpg')); j.image.colorspace_settings.name = 'Non-Color'; k = n.nodes.new('ShaderNodeNormalMap'); n.links.new(j.outputs[0], k.inputs[1]); n.links.new(k.outputs[0], bs.inputs['Normal'])
    o.data.materials.clear(); o.data.materials.append(mt); smooth(o, 60); print('RESULT', name, len(new), tris(o), [round(x, 2) for x in o.dimensions]); export_fbx(os.path.join(out, name + '.fbx'), [o]); keep.append(o)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, 'plants.blend'))
