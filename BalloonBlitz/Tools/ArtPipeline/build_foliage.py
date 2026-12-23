"""Models real leaflets and blades, renders them to alpha cards (albedo + tangent normal), then builds light palms from those cards."""
import sys, os, random, shutil; sys.path.insert(0, os.path.dirname(__file__))
from common import *
import numpy as np
from common import resize
OUT = os.path.join(ROOT, 'Assets/Art/Vegetation'); os.makedirs(OUT, exist_ok=True)

def leaf(vs, fs, cs, base, direction, up, length, width, color, droop=0., seg=5, fold=.25):
    side = direction.cross(up).normalized(); p = base.copy(); d = direction.normalized(); k = len(vs)
    for i in range(seg + 1):
        t = i / seg; w = width * (math.sin(math.pi * min(1, .18 + t * .82)) ** .7) * (1 - t ** 5) + .0006
        for s in (-1, 0, 1): vs.append(p + side * s * w * .5 - up * (fold * w * .5 * (s == 0))); cs.append((color[0] * (.82 + .3 * t), color[1] * (.82 + .3 * t), color[2] * (.82 + .3 * t), 1))
        p = p + d * (length / seg); d = (d - up * droop / seg).normalized()
    for i in range(seg):
        for j in (0, 1): a = k + i * 3 + j; fs.append((a, a + 1, a + 4, a + 3))

def card_scene(name, vs, fs, cs, width, height, px, py):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    m = bpy.data.meshes.new(name); m.from_pydata(vs, [], fs); a = m.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array(cs, dtype='f').ravel())
    m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); o = new_object(name, m)
    cam = bpy.data.objects.new('C', bpy.data.cameras.new('C')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(width, height); cam.location = (0, height / 2, 5)
    s.render.resolution_x, s.render.resolution_y = px, py; s.render.resolution_percentage = 100; s.render.film_transparent = True; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '8'
    res = []
    for kind in ('Albedo', 'Normal'):
        mt = bpy.data.materials.new(kind); mt.use_nodes = True; nt = mt.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], out.inputs[0])
        if kind == 'Albedo':
            c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; ao = nt.nodes.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .06; ao.samples = 8; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .7
            nt.links.new(c.outputs[0], mx.inputs[6]); nt.links.new(ao.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], e.inputs[0])
        else:
            g = nt.nodes.new('ShaderNodeNewGeometry'); v = nt.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = v.inputs[2].default_value = (.5, .5, .5); nt.links.new(g.outputs['Normal'], v.inputs[0]); nt.links.new(v.outputs[0], e.inputs[0])
        m.materials.clear(); m.materials.append(mt); p = os.path.join(OUT, f'{name}_{kind}.png'); s.render.filepath = p; bpy.ops.render.render(write_still=True); res.append(p)
    for p, fill in zip(res, (None, (.5, .5, 1.))):   # bleed colour under the alpha edge so mipmaps never show a dark fringe
        im = bpy.data.images.load(p, check_existing=False); im.alpha_mode = 'CHANNEL_PACKED'; b = np.empty(px * py * 4, 'f'); im.pixels.foreach_get(b); b = b.reshape(py, px, 4); mask = b[..., 3:] > .5
        mean = (b[..., :3] * mask).sum((0, 1)) / max(1, mask.sum()) if fill is None else np.array(fill); rgb = np.where(mask, b[..., :3], 0.); w = mask.astype('f')
        for _ in range(24):
            sw = sum(np.roll(w, d, ax) for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1))); sr = sum(np.roll(rgb * w, d, ax) for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1))); grow = (w == 0) & (sw > 0); rgb = np.where(grow, sr / np.maximum(sw, 1), rgb); w = np.where(grow, 1., w)
        b[..., :3] = np.where(w > 0, rgb, mean)
        if fill is not None: b[..., 3] = 1
        else: b[..., :3] = np.where(b[..., :3] <= .0031308, b[..., :3] * 12.92, 1.055 * np.maximum(b[..., :3], 1e-6) ** (1 / 2.4) - .055)
        out = bpy.data.images.new('o', px, py, alpha=True); out.alpha_mode = 'CHANNEL_PACKED'; out.colorspace_settings.name = 'Non-Color'; out.pixels.foreach_set(b.ravel()); out.filepath_raw = p; out.file_format = 'PNG'; out.save()

def frond():
    r = random.Random(4); vs, fs, cs = [], [], []; up = Vector((0, 0, 1)); n = 74
    leaf(vs, fs, cs, Vector((0, 0, .01)), Vector((0, 1, 0)), up, 3.98, .055, (.26, .30, .06), 0, 12, 0)
    for i in range(n):
        t = i / (n - 1); y = .32 + 3.55 * t; L = .47 * (math.sin(math.pi * (.16 + .80 * t)) ** .6)
        for s in (-1, 1):
            a = math.radians(62 - 40 * t + r.uniform(-5, 5)); g = r.uniform(.78, 1.12); dry = r.random() < .035; col = (.33 * g, .27 * g, .08) if dry else (.085 * g + .05 * t, .235 * g + .04 * t, .022 * g)
            leaf(vs, fs, cs, Vector((s * .012, y + r.uniform(-.012, .012), r.uniform(-.015, .015))), Vector((s * math.sin(a), math.cos(a), r.uniform(.02, .2))), up, L * r.uniform(.92, 1.06) / max(.75, math.sin(a) + .1), .043, col, .28)
    card_scene('PalmFrond', vs, fs, cs, 1.0, 4.0, 512, 2048)

def grass():
    r = random.Random(9); vs, fs, cs = [], [], []; out = Vector((0, 0, 1))
    for i in range(170):
        x = r.gauss(0, .2); x = max(-.42, min(.42, x)); g = r.uniform(.7, 1.25); d = Vector((x * 1.1 + r.uniform(-.3, .3), 1, 0)).normalized(); warm = r.random() < .12
        leaf(vs, fs, cs, Vector((x, 0, r.uniform(-.1, .1))), d, Vector((r.choice((-.5, .5)), 0, 1)).normalized(), r.uniform(.4, .93) * (1 - abs(x)), r.uniform(.011, .021), (.30 * g, .27 * g, .07) if warm else (.105 * g, .235 * g, .025 * g), r.uniform(.1, .5), 6)
    card_scene('GrassTuft', vs, fs, cs, 1.0, 1.0, 512, 512)

def banana():
    r = random.Random(2); vs, fs, cs = [], [], []; up = Vector((0, 0, 1)); n = 60
    leaf(vs, fs, cs, Vector((0, 0, .02)), Vector((0, 1, 0)), up, 1.98, .035, (.42, .48, .14), 0, 8, 0)
    for i in range(n):
        t = i / (n - 1); y = .22 + 1.68 * t; L = .25 * (math.sin(math.pi * (.1 + .86 * t)) ** .5)
        for s in (-1, 1):
            g = r.uniform(.92, 1.08); a = math.radians(72 - 22 * t); leaf(vs, fs, cs, Vector((s * .004, y, 0)), Vector((s * math.sin(a), math.cos(a), .06)), up, L, .052 if r.random() > .05 else .03, (.10 * g, .30 * g, .035 * g), .3, 4, .12)
    card_scene('BroadLeaf', vs, fs, cs, .5, 2.0, 256, 1024)

def cluster(name, flowers):
    r = random.Random(6); vs, fs, cs = [], [], []; up = Vector((0, 0, 1))
    for i in range(9): a = math.radians(r.uniform(-70, 70)); leaf(vs, fs, cs, Vector((0, .04, 0)), Vector((math.sin(a), math.cos(a), 0)), up, r.uniform(.5, .8), .012, (.16, .12, .05), 0, 5, 0)
    for i in range(150):
        a = r.uniform(0, 6.283); q = .43 * math.sqrt(r.random()); p = Vector((q * math.cos(a), .5 + q * math.sin(a), r.uniform(-.1, .1))); d = Vector((p.x * 1.4 + r.uniform(-.3, .3), p.y - .2 + r.uniform(-.2, .3), r.uniform(-.1, .5))).normalized(); g = r.uniform(.65, 1.25)
        leaf(vs, fs, cs, p, d, Vector((r.uniform(-.4, .4), r.uniform(-.4, .4), 1)).normalized(), r.uniform(.10, .16), r.uniform(.05, .075), (.075 * g, .22 * g, .03 * g), .5, 5, .3)
    for i in range(34 if flowers else 0):
        a = r.uniform(0, 6.283); q = .4 * math.sqrt(r.random()); p = Vector((q * math.cos(a), .5 + q * math.sin(a), .22)); g = r.uniform(.8, 1.15)
        for k in range(5): b = a + k * 1.2566; leaf(vs, fs, cs, p, Vector((math.cos(b), math.sin(b), .35)), up, .058, .05, (.80 * g, .035, .24 * g), .8, 4, .1)
        leaf(vs, fs, cs, p + Vector((0, 0, .03)), Vector((.4, .6, 1)).normalized(), Vector((1, 0, 0)), .03, .012, (.9, .7, .1), 0, 3, 0)
    card_scene(name, vs, fs, cs, 1.0, 1.0, 512, 512)

def foliage_mat(name, tex):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; i = nt.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.join(OUT, tex + '_Albedo.png'))
    g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .4; nt.links.new(i.outputs[0], b.inputs['Base Color']); nt.links.new(i.outputs[1], g.inputs[0]); nt.links.new(g.outputs[0], b.inputs['Alpha'])
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.join(OUT, tex + '_Normal.png')); n.image.colorspace_settings.name = 'Non-Color'; nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = .8; nt.links.new(n.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .48; b.inputs['Transmission Weight'].default_value = 0; b.inputs['Subsurface Weight'].default_value = .0; return m

class Builder:
    def __init__(s): s.v, s.f, s.uv, s.m, s.n = [], [], [], [], []
    def card(s, base, yaw, pitch, length, width, bend, mat, seg=8, fold=.35, hub=None, roll=0.):
        p = Vector(base); a = pitch; k = len(s.v); right = Vector((math.cos(yaw), math.sin(yaw), 0)); fwd = Vector((-math.sin(yaw), math.cos(yaw), 0))
        for i in range(seg + 1):
            t = i / seg; d = fwd * math.cos(a) + Vector((0, 0, math.sin(a))); u = right.cross(d).normalized(); r2 = (right * math.cos(roll) + u * math.sin(roll)).normalized()
            for x in (-1, 0, 1):
                q = p + r2 * x * width / 2 - u * (abs(x) * fold * width / 2) ; s.v.append(q); s.uv.append(((x + 1) / 2 * .98 + .01, t * .995 + .003)); c = Vector(hub or base) - Vector((0, 0, .9)); s.n.append(((q - c).normalized() * .65 + u * .6).normalized())
            p = p + d * (length / seg); a -= bend / seg * (.5 + t)
        for i in range(seg):
            for j in (0, 1): q = k + i * 3 + j; s.f.append((q, q + 1, q + 4, q + 3)); s.m.append(mat)
    def tube(s, pts, rad, mat, sides=10, vscale=1.):
        k = len(s.v); h = 0
        for i, (p, r) in enumerate(zip(pts, rad)):
            if i: h += (pts[i] - pts[i - 1]).length
            for j in range(sides + 1): a = 2 * math.pi * j / sides; d = Vector((math.cos(a), math.sin(a), 0)); s.v.append(p + d * r); s.n.append(d); s.uv.append((2 * j / sides, h * vscale))
        for i in range(len(pts) - 1):
            for j in range(sides): a = k + i * (sides + 1) + j; s.f.append((a, a + 1, a + sides + 2, a + sides + 1)); s.m.append(mat)
    def ball(s, c, r, mat):
        k = len(s.v); 
        for i in range(6):
            for j in range(9): a, b = math.pi * i / 5, 2 * math.pi * j / 8; d = Vector((math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a))); s.v.append(Vector(c) + Vector((d.x * r, d.y * r, d.z * r * 1.2))); s.n.append(d); s.uv.append((j / 8, i / 5))
        for i in range(5):
            for j in range(8): a = k + i * 9 + j; s.f.append((a, a + 9, a + 10, a + 1)); s.m.append(mat)
    def build(s, name, mats):
        m = bpy.data.meshes.new(name); m.from_pydata(s.v, [], s.f); [m.materials.append(x) for x in mats]; m.polygons.foreach_set('material_index', s.m); u = m.uv_layers.new(name='UVMap'); li = np.empty(len(m.loops), 'i'); m.loops.foreach_get('vertex_index', li); u.data.foreach_set('uv', np.array(s.uv, 'f')[li].ravel()); m.normals_split_custom_set_from_vertices(s.n); return new_object(name, m)

def palms():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bark = bpy.data.materials.new('PalmBark'); bark.use_nodes = True; b = bark.node_tree.nodes['Principled BSDF']; t = bark.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(OUT, 'PalmBark_Albedo.jpg')); bark.node_tree.links.new(t.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = .85
    nut = material('Coconut', (0x6B4A22, 0, .6, 0, 1, 0)); f = foliage_mat('PalmFrond', 'PalmFrond'); bl = foliage_mat('BroadLeaf', 'BroadLeaf'); gr = foliage_mat('GrassTuft', 'GrassTuft'); objs = []
    for k, (h, lean, n, L, seed) in enumerate([(8.5, 1.6, 26, 4.1, 1), (11.5, 2.6, 28, 4.3, 2), (6.2, .5, 24, 3.9, 3), (13.5, 1.2, 28, 4.4, 5)]):
      pair = []
      for lod in (0, 1):
        r = random.Random(seed); s = Builder(); pts = []; rad = []; step = 1 if lod == 0 else 2
        for i in range(15): t = i / 14; pts.append(Vector((lean * t ** 1.8 + .12 * math.sin(t * 5 + seed), .25 * math.sin(t * 3.4 + seed), h * t - .15))); rad.append((.21 + .16 * (1 - t) ** 7) * (1 - .34 * t) * (1.05 if i % 2 else .98))
        s.tube(pts if lod == 0 else pts[::7], rad if lod == 0 else rad[::7], 0, 10 if lod == 0 else 5, .45); top = pts[-1] + Vector((0, 0, .05))
        for i in range(n):
            ring = i / n
            if i % step: continue
            yaw = i * 2.39996 + r.uniform(-.2, .2); pitch = math.radians(74 - 92 * ring ** .8 + r.uniform(-6, 6)); s.card(top + Vector((0, 0, .18 * (1 - ring))), yaw, pitch, L * r.uniform(.88, 1.06), 1.18 * (1 if lod == 0 else 1.45), 1.25 + .5 * r.random() - .35 * ring, 1, 8 if lod == 0 else 4, .42, top, r.uniform(-.25, .25))
        for i in range(7 if lod == 0 else 0): a = i * .9; s.ball(top + Vector((math.cos(a) * .27, math.sin(a) * .27, -.2 - .12 * (i % 2))), .13, 2)
        pair.append(s.build(f'Palm_{"ABCD"[k]}_LOD{lod}', [bark, f, nut]))
      root = bpy.data.objects.new(f'Palm_{"ABCD"[k]}', None); bpy.context.scene.collection.objects.link(root)
      for o in pair: o.parent = root
      objs.append(root)
    for k, seed in enumerate((3, 8)):   # banana / bird-of-paradise clumps
        r = random.Random(seed); s = Builder()
        for i in range(13): yaw = i * 2.4 + r.uniform(-.3, .3); p = Vector((r.uniform(-.25, .25), r.uniform(-.25, .25), -.05)); s.card(p, yaw, math.radians(r.uniform(58, 86)), r.uniform(1.5, 2.6) * (1 + .15 * k), .56, r.uniform(.9, 1.7), 0, 6, .3, p + Vector((0, 0, .8)))
        objs.append(s.build(f'BroadPlant_{"AB"[k]}', [bl]))
    r = random.Random(5); s = Builder()           # young palm bush: fronds straight from the ground
    for i in range(15): s.card(Vector((0, 0, .05)), i * 2.4, math.radians(80 - 3.6 * i + r.uniform(-5, 5)), r.uniform(1.9, 2.7), .85, 1.5, 0, 6, .4, Vector((0, 0, .6)))
    objs.append(s.build('PalmBush', [f]))
    for name, tex, seed in (('Bush', 'LeafCluster', 1), ('BushFlower', 'FlowerCluster', 2)):
        r = random.Random(seed); s = Builder(); lm = foliage_mat(tex, tex); c = Vector((0, 0, .45))
        for i in range(30):
            z = -.25 + 1.2 * (i + .5) / 30; q = math.sqrt(max(.05, 1 - min(1, z) ** 2)); a = i * 2.39996; d = Vector((q * math.cos(a), q * math.sin(a), max(z, -.1))); s.card(c + Vector((d.x * .42, d.y * .42, d.z * .5 - .35)), a - math.pi / 2, math.radians(34 + 48 * max(0, z)), .95 * r.uniform(.85, 1.15), 1.0, .5, 0, 2, .12, Vector((0, 0, .9)), r.uniform(-.4, .4))
        objs.append(s.build(name, [lm]))
    for o in objs: print('RESULT', o.name, [tris(c) for c in ([o] if o.type == 'MESH' else o.children)]); export_fbx(os.path.join(OUT, o.name + '.fbx'), [o])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, 'foliage.blend'))

for a, b in (('Diffuse', 'Albedo'), ('nor_gl', 'Normal')): resize(os.path.join(SRC, '..', 'ph', 'palm_tree_bark', a + '.jpg'), os.path.join(OUT, f'PalmBark_{b}.jpg'), 1024)
job = sys.argv[-1]
{'frond': frond, 'grass': grass, 'banana': banana, 'palms': palms, 'leaves': lambda: cluster('LeafCluster', False), 'flowers': lambda: cluster('FlowerCluster', True)}[job]()
