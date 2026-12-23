"""Re-imports every exported FBX and checks part names, sizes and material names against ArtLibrary.cs."""
import sys, os, re, glob, json; sys.path.insert(0, os.path.dirname(__file__))
from common import *
src = open(os.path.join(ROOT, 'Assets/Scripts/Editor/ArtLibrary.cs')).read(); known = set(re.findall(r'(?:Solid|Textured|Decal)\("(\w+)"', src)) | set(re.findall(r'"(\w+)"', src[src.index('foreach (string leaf'):src.index('Foliage(leaf')])); models = re.findall(r'"([A-Z]\w+/\w+)"', src[src.index('PropModels ='):src.index('private const string Lit')]); bad = []
files = sorted(glob.glob(os.path.join(ROOT, 'Assets/Art/**/*.fbx'), recursive=True)); have = {os.path.relpath(f, os.path.join(ROOT, 'Assets/Art'))[:-4] for f in files}
bad += [f'missing model {m}' for m in models if m not in have]; need = {p['model'] for p in json.load(open(os.path.join(ROOT, 'Assets/Art/Track/Placements.json')))['placements']}; bad += [f'placement without prefab {m}' for m in need if m not in {m.split('/')[1] for m in models}]
for f in files:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); n = os.path.basename(f)[:-4]; ob = [o for o in bpy.data.objects if o.type == 'MESH']; names = {o.name for o in bpy.data.objects}; mats = {s.material.name for o in ob for s in o.material_slots if s.material}
    bad += [f'{n}: unknown material {m}' for m in mats - known]
    if n.startswith('Vehicle_'):
        bad += [f'{n}: no {p}' for p in ('Body', 'Body_LOD1', 'WheelFL', 'WheelFR', 'WheelRL', 'WheelRR') if p not in names]; b = bpy.data.objects['Body']; d = b.dimensions; fl, rr = (bpy.data.objects[k].matrix_world.to_translation() for k in ('WheelFL', 'WheelRR'))
        print('OK' if 3.8 < d.z < 5.5 and d.y < 2 and fl.y < 0 < rr.y and fl.x > 0 > rr.x else 'BAD', n, [round(x, 2) for x in d], 'FL', [round(x, 2) for x in fl], 'scale', [round(x, 3) for x in b.matrix_world.to_scale()], 'tris', tris(b), tris(bpy.data.objects['Body_LOD1']))
    if any(any(abs(s - 1) > .01 for s in o.matrix_world.to_scale()) for o in ob): bad.append(f'{n}: non-unit scale')
print('RESULT', len(files), 'files', len(known), 'materials', 'problems:', bad)
