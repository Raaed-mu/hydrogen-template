"""Builds the circuit from Tools/ArtPipeline/layout.json (exported from TrackLayout.CoconutCove, so art and gameplay share one path).
Unity (x, y, z) == Blender (-x, -z, y). Outputs: Track.fbx, heightmap, splat map, placements.json and a preview .blend."""
import sys, os, json, random; sys.path.insert(0, os.path.dirname(__file__))
from common import *
import numpy as np
A = os.path.join(ROOT, 'Assets/Art'); L = json.load(open(os.path.join(os.path.dirname(__file__), 'layout.json'))); P = np.array(L['path'], 'f8'); N = len(P); C, R, HW, K = P[:, :2], P[:, 2:4], P[:, 4], P[:, 5]
SIZE, RES, CENTRE, LOW, HIGH, SEA = 640., 513, (-10., 0.), -8., 52., -1.25
bpy.ops.wm.read_factory_settings(use_empty=True); rng = np.random.default_rng(11); rnd = random.Random(11)
W = lambda x, y, z: (-x, -z, y)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fbm(x, z, f, oct=5):
    v = np.zeros_like(x); k = 1.; tot = 0
    for o in range(oct):
        g = np.random.default_rng(100 + o).random((64, 64)); u, w = x * f % 64, z * f % 64; i, j = u.astype(int), w.astype(int); a, b = u - i, w - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b); i2, j2 = (i + 1) % 64, (j + 1) % 64; i %= 64; j %= 64
        v += k * ((g[i, j] * (1 - a) + g[i2, j] * a) * (1 - b) + (g[i, j2] * (1 - a) + g[i2, j2] * a) * b); tot += k; k *= .5; f *= 2.03
    return v / tot
def edge(x, z):
    """distance outside the barrier line (negative on the road) and whether the point is inside the loop"""
    x, z = np.atleast_1d(x), np.atleast_1d(z); d = np.full(x.shape, 1e9)
    for i in range(0, N, 2): d = np.minimum(d, np.hypot(x - C[i, 0], z - C[i, 1]) - HW[i])
    ins = np.zeros(x.shape, bool); q = C[::3]
    for a, b in zip(q, np.roll(q, -1, 0)): c = (a[1] > z) != (b[1] > z); ins ^= c & (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    return d, ins
def height(x, z, full=False):
    d, ins = edge(x, z); n = fbm(x + 500, z + 500, .013); n2 = fbm(x + 900, z + 300, .05, 3); s = (x + 10) * .5 - z * .87; beach = ss(28, 62, s + (n - .5) * 24) * ~ins
    hill = .1 + ss(3, 16, d) * (1.1 + 2.2 * n2) + ss(18, 130, d) * (8 + 46 * np.clip(n - .3, 0, 1) * 1.5); inner = .1 + ss(2, 13, d) * (.7 + 3.4 * n2 * n)
    shore = 22 + 16 * n; sand = .12 + ss(2, 7, d) * .55 * n2 - ss(shore - 14, shore + 34, d) * 6.5; h = np.where(ins, inner, hill * (1 - beach) + sand * beach); far = ss(200, 300, np.hypot(x + 10, z)); h = h * (1 - far * .0) - far * ((1 - beach) * h * .85); h = np.where(d < 1.6, np.where(d < .2, -.16, -.02), h)
    return (h, d, ins, beach) if full else h
# ---- terrain ----
g = np.linspace(-SIZE / 2, SIZE / 2, RES); X, Z = np.meshgrid(g + CENTRE[0], g + CENTRE[1]); H, D, INS, B = height(X.ravel(), Z.ravel(), True); H, D, INS, B = (a.reshape(RES, RES) for a in (H, D, INS, B))
np.round(np.clip((H - LOW) / (HIGH - LOW), 0, 1) * 65535).astype('<u2').tofile(os.path.join(A, 'Terrain/Heights.bytes'))     # row = z, column = x
gx, gz = np.gradient(H, SIZE / (RES - 1)); slope = np.hypot(gx, gz); nn = fbm(X.ravel() + 77, Z.ravel() + 33, .09, 4).reshape(RES, RES)
sand = np.clip(ss(.15, .55, B + (nn - .5) * .7) * ss(3.5, 8, D + (nn - .5) * 5) + ss(1.0, .1, H) * (B > .3) * ss(4, 9, D), 0, 1); forest = np.clip(ss(.50, .62, nn) * ss(5, 11, D) + ss(.45, .9, slope), 0, 1) * (1 - sand); grass = 1 - sand - forest
sp = bpy.data.images.new('Splat', RES, RES, alpha=False); sp.colorspace_settings.name = 'Non-Color'; sp.pixels.foreach_set(np.dstack([grass, sand, forest, np.ones_like(H)]).astype('f').ravel()); sp.filepath_raw = os.path.join(A, 'Terrain/Splat.png'); sp.file_format = 'PNG'; sp.save()
json.dump(dict(size=SIZE, resolution=RES, centreX=CENTRE[0], centreZ=CENTRE[1], low=LOW, high=HIGH, sea=SEA), open(os.path.join(A, 'Terrain/Terrain.json'), 'w'))
def tex(nt, path, uv, colour=True):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True); nt.links.new(uv, t.inputs[0])
    if not colour: t.image.colorspace_settings.name = 'Non-Color'
    return t
def pbr(name, albedo, normal=None, rough=.8, scale=(1, 1), alpha=False, metal=0, nstr=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; u = nt.nodes.new('ShaderNodeUVMap'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs[3].default_value = (*scale, 1); nt.links.new(u.outputs[0], mp.inputs[0]); t = tex(nt, albedo, mp.outputs[0]); nt.links.new(t.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = rough
    if alpha: t.image.alpha_mode = 'CHANNEL_PACKED'; nt.links.new(t.outputs[1], b.inputs['Alpha'])
    if normal: n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = nstr; nt.links.new(tex(nt, normal, mp.outputs[0], False).outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], b.inputs['Normal'])
    return m
vs = [W(x, h, z) for x, h, z in zip(X.ravel(), H.ravel(), Z.ravel())]; idx = np.arange(RES * RES).reshape(RES, RES); q = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
tm = bpy.data.meshes.new('Terrain'); tm.from_pydata(vs, [], q.tolist()); tm.polygons.foreach_set('use_smooth', [True] * len(q)); uv = tm.uv_layers.new(name='UVMap'); li = np.empty(len(tm.loops), 'i'); tm.loops.foreach_get('vertex_index', li); U = np.stack([(X.ravel() - CENTRE[0]) / SIZE + .5, (Z.ravel() - CENTRE[1]) / SIZE + .5], 1); uv.data.foreach_set('uv', U[li].astype('f').ravel())
mt = bpy.data.materials.new('Terrain'); mt.use_nodes = True; nt = mt.node_tree; bs = nt.nodes['Principled BSDF']; uvn = nt.nodes.new('ShaderNodeUVMap'); st = tex(nt, sp.filepath_raw, uvn.outputs[0], False); sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(st.outputs[0], sep.inputs[0]); prev = pn = None
for k, (n, tile) in enumerate((('Grass', 5.), ('Sand', 6.), ('Forest', 5.))):
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs[3].default_value = (SIZE / tile,) * 2 + (1,); nt.links.new(uvn.outputs[0], mp.inputs[0]); c, nr = tex(nt, f'{A}/Terrain/{n}_Albedo.jpg', mp.outputs[0]), tex(nt, f'{A}/Terrain/{n}_Normal.jpg', mp.outputs[0], False)
    if prev is None: prev, pn = c.outputs[0], nr.outputs[0]; continue
    for which in (0, 1):
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; nt.links.new(sep.outputs[k], mx.inputs[0]); nt.links.new((prev, pn)[which], mx.inputs[6]); nt.links.new((c, nr)[which].outputs[0], mx.inputs[7])
        if which == 0: a0 = mx.outputs[2]
        else: b0 = mx.outputs[2]
    prev, pn = a0, b0
nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(pn, nm.inputs[1]); nt.links.new(prev, bs.inputs[0]); nt.links.new(nm.outputs[0], bs.inputs['Normal']); bs.inputs['Roughness'].default_value = .95; tm.materials.append(mt); new_object('Terrain', tm)
# ---- sea: depth-tinted colour map baked from the terrain ----
SR = 1024; g2 = np.linspace(-1500, 1500, SR); SX, SZ = np.meshgrid(g2, g2); inside = (np.abs(SX - CENTRE[0]) < 315) & (np.abs(SZ - CENTRE[1]) < 315); dep = np.full((SR, SR), -9.); dep[inside] = height(SX[inside], SZ[inside]); depth = np.clip(SEA - dep, 0, 9); shallow, mid, deep = np.array([.40, .86, .80]), np.array([.05, .62, .70]), np.array([.015, .27, .47]); t1, t2 = ss(.05, 1.6, depth)[..., None], ss(1.2, 6.5, depth)[..., None]; col = shallow * (1 - t1) + mid * t1; col = col * (1 - t2) + deep * t2; foam = (ss(.34, .02, depth) * (dep > -8))[..., None]; col = col * (1 - foam) + .97 * foam
im = bpy.data.images.new('Sea', SR, SR, alpha=False); im.pixels.foreach_set(np.dstack([col, np.ones((SR, SR))]).astype('f').ravel()); im.filepath_raw = f'{A}/Terrain/Sea_Albedo.png'; im.file_format = 'PNG'; im.save()
sm = bpy.data.meshes.new('Sea'); sm.from_pydata([W(x, SEA, z) for z in (-1500, 1500) for x in (-1500, 1500)], [], [(0, 2, 3, 1)]); u = sm.uv_layers.new(name='UVMap')
for i, v in enumerate((0, 2, 3, 1)): u.data[i].uv = ((v % 2), (v // 2))
sea = pbr('Sea', im.filepath_raw, None, .07); nt = sea.node_tree; mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs[3].default_value = (230, 230, 1); nt.links.new(next(n for n in nt.nodes if n.type == 'UVMAP').outputs[0], mp.inputs[0]); n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = .35; nt.links.new(tex(nt, f'{A}/Terrain/Sea_Normal.png', mp.outputs[0], False).outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], nt.nodes['Principled BSDF'].inputs['Normal']); sm.materials.append(sea)
# ---- road, kerbs, paint, barriers in 16 chunks ----
MAT = {'Asphalt': pbr('Asphalt', f'{A}/Track/Asphalt_Albedo.jpg', f'{A}/Track/Asphalt_Normal.jpg', .82), 'Barrier': pbr('Barrier', f'{A}/Track/Barrier_Albedo.jpg', None, .62), 'RoadPaint': pbr('RoadPaint', f'{A}/Track/RoadPaint.png', None, .6, alpha=True), 'Rubber': pbr('Rubber', f'{A}/Track/Rubber.png', None, .7, alpha=True), 'StartLine': pbr('StartLine', f'{A}/Track/StartLine.png', None, .6, alpha=True)}
dist = np.arange(N) * L['length'] / N
class Strip:
    def __init__(s): s.v, s.f, s.uv, s.m, s.mats = [], [], [], [], []
    def slot(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def row(s, pts, uvs): s.v += [W(*p) for p in pts]; s.uv += uvs
    def skin(s, rows, cols, base, mat, flip=False):
        k = s.slot(mat)
        for i in range(rows - 1):
            for j in range(cols - 1): a = base + i * cols + j; f = (a, a + cols, a + cols + 1, a + 1); s.f.append(f[::-1] if flip else f); s.m.append(k)
    def build(s, name, angle=30):
        m = bpy.data.meshes.new(name); m.from_pydata(s.v, [], s.f); [m.materials.append(MAT[x]) for x in s.mats]; m.polygons.foreach_set('material_index', s.m); u = m.uv_layers.new(name='UVMap'); li = np.empty(len(m.loops), 'i'); m.loops.foreach_get('vertex_index', li); u.data.foreach_set('uv', np.array(s.uv, 'f')[li].ravel()); o = new_object(name, m); smooth(o, angle); return o
def at(i, lat, y): i %= N; return (C[i, 0] + R[i, 0] * lat, y, C[i, 1] + R[i, 1] * lat)
ks = np.convolve(np.r_[K[-20:], K, K[:20]], np.ones(21) / 21, 'same')[20:-20]; line = np.clip(ks * 260, -1, 1); line = np.convolve(np.r_[line[-30:], line, line[:30]], np.ones(41) / 41, 'same')[30:-30]
CH = 16; objs = []; b = [round(i * N / CH) for i in range(CH + 1)]
for c in range(CH):
    ids = list(range(b[c], b[c + 1] + 1)); s = Strip(); n = len(ids)
    cols = 7; base = len(s.v)
    for i in ids: h = HW[i % N] + .25; s.row([at(i, h * (j / 3 - 1), 0) for j in range(cols)], [(h * (j / 3 - 1) / 5, i * L['length'] / N / 5) for j in range(cols)])
    s.skin(n, cols, base, 'Asphalt')
    base = len(s.v)
    for i in ids: o = -line[i % N] * (HW[i % N] - 4.2) * .8; s.row([at(i, o - 3.1, .006), at(i, o + 3.1, .006)], [(0, i / 34.), (1, i / 34.)])
    s.skin(n, 2, base, 'Rubber')
    for sd in (-1, 1):
        base = len(s.v)
        for i in ids: e = HW[i % N] - 1.18; s.row([at(i, sd * (e - .09), .009), at(i, sd * (e + .09), .009)], [(.2, i / 3.), (.8, i / 3.)])
        s.skin(n, 2, base, 'RoadPaint', sd < 0)
        run = [i for i in ids if abs(ks[i % N]) > .006]                         # kerbs only through corners
        for a0 in [i for i in run if i - 1 not in run]:
            e0 = a0
            while e0 + 1 in run: e0 += 1
            if e0 - a0 < 3: continue
            base = len(s.v); rows = range(a0, e0 + 1)
            for i in rows: e = HW[i % N]; s.row([at(i, sd * (e - 1.05), .004), at(i, sd * (e - .9), .028), at(i, sd * (e + .1), .05)], [(i / 3., .55), (i / 3., .7), (i / 3., .9)])
            s.skin(len(rows), 3, base, 'Barrier', sd < 0)
        prof = [(.02, 0), (.05, .10), (.2, .30), (.27, .86), (.30, .90), (.50, .90), (.53, .86), (.60, .30), (.75, .10), (.78, -.3)]; vv = [0, .1, .32, .95, .98, 1., .95, .32, .1, 0]; base = len(s.v)
        for i in ids: e = HW[i % N]; s.row([at(i, sd * (e + x), y) for x, y in prof], [(i / 4., v) for v in vv])
        s.skin(n, len(prof), base, 'Barrier', sd < 0)
    if c in (0, 15):
        for k0 in range(5):                                                     # grid boxes
            if c == 15:
                gd = -9 - k0 * 6.5 + 3.1; la = -3.4 if k0 % 2 == 0 else 3.4; i = int(round(gd * N / L['length'])) % N; base = len(s.v); s.row([at(i, la - 1.35, .010), at(i, la + 1.35, .010)], [(0, 0), (0, 1)]); s.row([at(i + 1, la - 1.35, .010), at(i + 1, la + 1.35, .010)], [(.15, 0), (.15, 1)]); s.skin(2, 2, base, 'RoadPaint')
    if c == 0: base = len(s.v); h = HW[0] - 1.1; s.row([at(0, -h, .012), at(0, h, .012)], [(0, 0), (1.4, 0)]); s.row([at(2, -h, .012), at(2, h, .012)], [(0, 1), (1.4, 1)]); s.skin(2, 2, base, 'StartLine')
    for i in ids[:-1]:                                                          # centre dashes: 3 m on, 5 m off
        if i % 8 == 0 and 14 < i < N - 48 and i + 3 <= ids[-1]: base = len(s.v); [s.row([at(i + k, -.075, .009), at(i + k, .075, .009)], [(.3, k / 3.), (.7, k / 3.)]) for k in range(4)]; s.skin(4, 2, base, 'RoadPaint')
    objs.append(s.build(f'Track_{c:02d}'))
# island obstacles become planted kerbed islands
# ---- grass tufts, merged per chunk ----
gm = pbr('GrassTuft', f'{A}/Vegetation/GrassTuft_Albedo.png', None, .7, alpha=True); t = gm.node_tree; gt = t.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .4; al = next(n for n in t.nodes if n.type == 'TEX_IMAGE'); t.links.new(al.outputs[1], gt.inputs[0]); t.links.new(gt.outputs[0], t.nodes['Principled BSDF'].inputs['Alpha']); MAT['GrassTuft'] = gm; grassobjs = []
def splat_at(x, z): i = int(np.clip((z - CENTRE[1] + SIZE / 2) / SIZE * (RES - 1), 0, RES - 1)); j = int(np.clip((x - CENTRE[0] + SIZE / 2) / SIZE * (RES - 1), 0, RES - 1)); return grass[i, j], sand[i, j]
for c in range(CH):
    cand = [(rnd.uniform(b[c], b[c + 1]), sd, 1.15 + 15 * rnd.random() ** 1.7) for _ in range(620) for sd in (-1, 1)]; x = np.array([at(int(i), sd * (HW[int(i) % N] + o), 0)[0::2] for i, sd, o in cand]); h, d, _, _ = height(x[:, 0], x[:, 1], True); v, f, u, nr = [], [], [], []
    for (px, pz), hh, dd in zip(x, h, d):
        if dd < 1.0 or rnd.random() > splat_at(px, pz)[0] * .95 + .04: continue
        sc = rnd.uniform(.5, .95) * (1.15 if dd < 4 else 1); a = rnd.uniform(0, math.pi)
        for k in range(2):
            q = a + k * math.pi / 2 + rnd.uniform(-.3, .3); dx, dz = math.cos(q) * sc * .62, math.sin(q) * sc * .62; i = len(v); v += [W(px - dx, hh - .04, pz - dz), W(px + dx, hh - .04, pz + dz), W(px + dx, hh + sc * .8, pz + dz), W(px - dx, hh + sc * .8, pz - dz)]; f.append((i, i + 1, i + 2, i + 3)); u += [(0, .01), (1, .01), (1, .98), (0, .98)]; nr += [(0, 0, 1)] * 4
    if not v: continue
    m = bpy.data.meshes.new(f'Grass_{c:02d}'); m.from_pydata(v, [], f); m.materials.append(gm); ul = m.uv_layers.new(name='UVMap'); ul.data.foreach_set('uv', np.array(u, 'f').ravel()); m.normals_split_custom_set_from_vertices(nr); grassobjs.append(new_object(f'Grass_{c:02d}', m))
# distant volcanic islands on the horizon
rockm = pbr('Horizon', f'{A}/Terrain/Forest_Albedo.jpg', None, 1., (9, 9)); far = []
for k, (cx, cz, rad, ht) in enumerate(((760, 90, 260, 170), (560, -330, 120, 62), (980, -260, 300, 220), (120, -900, 330, 200), (-560, -700, 240, 130), (640, 330, 150, 95))):
    n = 72; gg = np.linspace(-1, 1, n); xx, zz = np.meshgrid(gg, gg); r = np.hypot(xx, zz); nz = fbm(xx.ravel() * 9 + k * 7 + 20, zz.ravel() * 9 + 20, .33, 5).reshape(n, n); ridge = 1 - np.abs(nz * 2 - 1); y = ss(1, .05, r + (nz - .5) * .5) ** 1.35 * (.45 + .75 * ridge) * ht - 6; i = np.arange(n * n).reshape(n, n); m = bpy.data.meshes.new('Horizon'); m.from_pydata([W(cx + a * rad, yy, cz + c * rad) for a, yy, c in zip(xx.ravel(), y.ravel(), zz.ravel())], [], np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4).tolist()); m.materials.append(rockm); ul = m.uv_layers.new(name='UVMap'); li = np.empty(len(m.loops), 'i'); m.loops.foreach_get('vertex_index', li); ul.data.foreach_set('uv', (np.stack([xx.ravel(), zz.ravel()], 1) * .5 + .5)[li].astype('f').ravel()); m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); far.append(new_object(f'Horizon_{k}', m))
root = bpy.data.objects.new('Track', None); bpy.context.scene.collection.objects.link(root); so = new_object('Sea', sm)
for o in objs + grassobjs + far + [so]: o.parent = root
print('RESULT track', sum(tris(o) for o in objs), 'grass', sum(tris(o) for o in grassobjs), 'far', sum(tris(o) for o in far)); export_fbx(f'{A}/Track/Track.fbx', [root])
# ---- scatter ----
PL = []; taken = []
def put(model, x, z, yaw=None, scale=1., clear=0., sink=0., y=None):
    if clear and any((x - a) ** 2 + (z - c) ** 2 < (clear + r) ** 2 for a, c, r in taken): return False
    if clear: taken.append((x, z, clear))
    h = float(height(np.array([x]), np.array([z]))[0]) if y is None else y; PL.append(dict(model=model, x=round(float(x), 3), y=round(h - sink, 3), z=round(float(z), 3), yaw=round(rnd.uniform(0, 360) if yaw is None else math.degrees(yaw), 1), scale=round(scale, 3))); return True
head = lambda i: math.atan2(-R[i % N, 1], R[i % N, 0]) if False else math.atan2(C[(i + 1) % N, 0] - C[(i - 1) % N, 0], C[(i + 1) % N, 1] - C[(i - 1) % N, 1])
fr = lambda f: int(f * N) % N
gx, _, gz = at(1, 0, 0); put('Gantry', gx, gz, head(1), 1, 0, 0, 0)
for f, lat, r in ((.335, 0, 3.2), (.352, 0, 3.6), (.369, 0, 3.2), (.76, 6, 1.5), (.865, -6.5, 1.5)):
    x, _, z = at(fr(f), lat, 0); put('PlantedIsland', x, z, 0, r, r, 0, 0); put('Palm_' + 'ABCB'[int(f * 1000) % 4], x, z, None, .85, 0, -.35, 0.)
    for k in range(int(r * 3.2)): a = k * 2.4; q = r * .62; put(rnd.choice(('BushFlower', 'Bush', 'Fern', 'BroadPlant_A')), x + q * math.cos(a), z + q * math.sin(a), None, .62, 0, -.35, 0.)
for f, sd, row in ((.045, 1, 0), (.06, 1, 2), (.075, 1, 3), (.16, 1, 1), (.175, 1, 0), (.19, 1, 3), (.205, 1, 2), (.10, -1, 1), (.115, -1, 3), (.30, 1, 0), (.42, 1, 2), (.55, -1, 1), (.63, 1, 3), (.72, 1, 0), (.80, 1, 2), (.93, 1, 1), (.945, 1, 0), (.96, -1, 3), (.975, -1, 2)):
    i = fr(f); x, _, z = at(i, sd * (HW[i] + 1.9), 0); put('SponsorBoard_' + 'ABCD'[row], x, z, head(i) - (math.pi / 2 if sd > 0 else -math.pi / 2), 1, 3.1, 0, 0)
for f, sd in ((.012, 1), (.024, 1), (.036, 1), (.012, -1), (.024, -1), (.036, -1), (.13, 1), (.14, 1), (.235, 1), (.245, 1), (.5, 1), (.51, 1), (.68, -1), (.69, -1), (.985, 1), (.985, -1)): i = fr(f); x, _, z = at(i, sd * (HW[i] + 1.5), 0); put('FeatherFlag_' + 'ABC'[int(f * 1000) % 3], x, z, head(i), 1, .5)
for f, sd, o in ((.085, 1, 15), (.125, 1, 17), (.215, 1, 16), (.275, 1, 14), (.055, -1, 15), (.145, -1, 14), (.60, 1, 13), (.67, 1, 14), (.70, -1, 13), (.78, 1, 14), (.91, 1, 15), (.955, 1, 14)):
    i = fr(f); x, _, z = at(i, sd * (HW[i] + o), 0)
    if edge(x, z)[0][0] > 8: put('BeachBungalow', x, z, head(i) - (math.pi / 2 if sd > 0 else -math.pi / 2), 1.05, 7.4, .5)
for _ in range(7600):                                                           # palms: dense belt near the track, thinning on sand
    x, z = rnd.uniform(-240, 200), rnd.uniform(-175, 190); h, d, ins, be = height(np.array([x]), np.array([z]), True); h, d, be = h[0], d[0], be[0]
    if d < 2.6 or h < -.55 or d > 105 or rnd.random() > (.95 if d < 14 else .5 if d < 35 else .28) * (.62 if be > .5 else 1): continue
    k = rnd.choice('AABBCCD'); put('Palm_' + k, x, z, None, rnd.uniform(.82, 1.15), 1.9 if d < 16 else 2.7, .1)
n0 = len(PL)
for i in range(N):                                                              # hedge of mixed planting right behind the barrier
    for sd in (-1, 1):
        for o, pr in ((1.55, .5), (2.7, .5), (4.4, .42), (6.5, .3)):
            if rnd.random() > pr: continue
            x, _, z = at(i, sd * (HW[i] + o + rnd.uniform(-.5, .5)), 0); h, d, ins, be = height(np.array([x]), np.array([z]), True)
            if d[0] < 1.25 or any((x - a) ** 2 + (z - c) ** 2 < (r + .1) ** 2 for a, c, r in taken if r > 3): continue
            sandy = splat_at(x, z)[1] > .5; m = rnd.choices(('Bush', 'BushFlower', 'Fern', 'PalmBush', 'BroadPlant_A', 'BroadPlant_B', 'Calathea', 'Anthurium', 'Gazania'), (2, 1, 1, 4, 1, 1, 0, 0, 1) if sandy else (7, 3.2, 3, 2, 2, 2, 1.2, 1.2, 1.6))[0]
            if sandy and rnd.random() < .5: continue
            put(m, x, z, None, rnd.uniform(.75, 1.25) * (1.2 if o > 4 else .92) * (1.5 if m == 'Gazania' else 1))
for _ in range(2600):                                                            # deeper undergrowth
    x, z = rnd.uniform(-230, 190), rnd.uniform(-150, 175); h, d, ins, be = height(np.array([x]), np.array([z]), True)
    if 8 < d[0] < 95 and be[0] < .5: put(rnd.choice(('Bush', 'Bush', 'Bush', 'PalmBush', 'BroadPlant_B')), x, z, None, rnd.uniform(1.4, 2.4) * (1 + d[0] / 90), 1.)
for _ in range(420):                                                            # beach life and rocks
    x, z = rnd.uniform(-190, 190), rnd.uniform(-150, 60); h, d, ins, be = height(np.array([x]), np.array([z]), True)
    if be[0] > .8 and -.5 < h[0] < .75 and d[0] > 9: put(rnd.choice(('Parasol', 'Parasol', 'Boulder')), x, z, None, 1. if rnd.random() < .7 else .85, 3.4)
    elif be[0] > .8 and -2.4 < h[0] < -.6 and rnd.random() < .5: put('Boulder', x, z, None, rnd.uniform(1.0, 2.4), 3, .2)
for f, sd in ((.255, 1), (.262, 1), (.40, 1), (.408, 1), (.575, 1), (.583, 1), (.735, -1), (.742, -1), (.835, 1), (.842, 1)): i = fr(f); x, _, z = at(i, sd * (HW[i] + 1.35), 0); put('TyreWall', x, z, head(i) + math.pi / 2, 1.25, 0, 0, 0)
for x, z, h, r in L['pads']: put('NitroPad', x, z, h, 1, 0, 0, .012)
json.dump(dict(placements=PL), open(f'{A}/Track/Placements.json', 'w'), separators=(',', ':'))
from collections import Counter; print('RESULT placements', len(PL), Counter(p['model'] for p in PL))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, 'world.blend'))
