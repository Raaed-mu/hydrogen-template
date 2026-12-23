"""Collapses a many-material building into one light mesh with a single baked texture (colour x ambient occlusion)."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from common import *
import numpy as np
JOBS = {'BeachBungalow': ('bungalow/bungalow.blend', 16000)}
name = sys.argv[-1]; f, budget = JOBS[name]; p = os.path.join(SRC, f); OUT = os.path.join(ROOT, 'Assets/Art/Buildings'); os.makedirs(OUT, exist_ok=True)
if p.endswith('.glb'): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=p)
else: bpy.ops.wm.open_mainfile(filepath=p, use_scripts=False)
s = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get(); placed = [(i.object.original, i.matrix_world.copy()) for i in dg.object_instances if i.object.type == 'MESH' and not i.object.original.hide_render]; objs = []
for o, w in placed:
    m = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    if not m or not len(m.polygons): continue
    m.transform(w); n = bpy.data.objects.new('part', m); s.collection.objects.link(n)
    if m.uv_layers: m.uv_layers.active.name = 'src'
    objs.append(n)
for o in list(bpy.data.objects):
    if o not in objs: bpy.data.objects.remove(o)
total = sum(tris(o) for o in objs)
for o in objs:
    size = max(o.dimensions); n = tris(o)
    if size < .12: bpy.data.objects.remove(o); continue
    decimate(o, max(12, int(budget * n / total * 1.0) if n > 60 else n))
objs = [o for o in bpy.data.objects if o.type == 'MESH']; activate(*objs); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name
xs = [v.co for v in o.data.vertices]; c = Vector(((min(v.x for v in xs) + max(v.x for v in xs)) / 2, (min(v.y for v in xs) + max(v.y for v in xs)) / 2, min(v.z for v in xs))); o.data.transform(Matrix.Translation(-c)); smooth(o, 30)
u = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = u; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
RES = 2048; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'FIXED'; s.render.threads = 2; s.render.bake.margin = 6; out = {}
for kind in ('DIFFUSE', 'AO'):
    im = bpy.data.images.new(kind, RES, RES); s.cycles.samples = 4 if kind == 'DIFFUSE' else 20
    for sl in o.material_slots:
        m = sl.material
        if not m: continue
        m.use_nodes = True; nt = m.node_tree; t = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); t.name = 'BAKE'; t.image = im; nt.nodes.active = t; [setattr(x, 'select', False) for x in nt.nodes]; t.select = True
        for b in nt.nodes:
            if b.type == 'BSDF_PRINCIPLED' and kind == 'DIFFUSE':
                for k in ('Metallic', 'Transmission Weight'):
                    for l in list(b.inputs[k].links): nt.links.remove(l)
                    b.inputs[k].default_value = 0
    s.render.bake.use_pass_direct = s.render.bake.use_pass_indirect = False; s.render.bake.use_pass_color = True; bpy.ops.object.bake(type=kind); a = np.empty(RES * RES * 4, 'f'); im.pixels.foreach_get(a); out[kind] = a.reshape(-1, 4)
# images hold sRGB-encoded values for DIFFUSE
a = out['DIFFUSE']; a[:, :3] *= .35 + .65 * out['AO'][:, :1]; a[:, 3] = 1; r = bpy.data.images.new('r', RES, RES); r.pixels.foreach_set(a.ravel()); r.filepath_raw = os.path.join(OUT, name + '_Albedo.jpg'); r.file_format = 'JPEG'; r.save(quality=88)
o.data.materials.clear(); m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(r.filepath_raw); m.node_tree.links.new(t.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs[0]); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .75; o.data.materials.append(m)
for l in [l.name for l in o.data.uv_layers if l.name != 'bake']: o.data.uv_layers.remove(o.data.uv_layers[l])
print('RESULT', name, total, '->', tris(o), [round(x, 1) for x in o.dimensions]); export_fbx(os.path.join(OUT, name + '.fbx'), [o])
for x in list(bpy.data.objects):
    if x != o: bpy.data.objects.remove(x)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, name + '.blend'))
