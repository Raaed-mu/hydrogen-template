"""Assembles the exported art exactly as SceneForge does and renders the chase camera.  -- out.png shot width samples"""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from common import *
import random
out, shot, width, spp = sys.argv[-4], sys.argv[-3], int(sys.argv[-2]), int(sys.argv[-1]); A = os.path.join(ROOT, 'Assets/Art'); L = json.load(open(os.path.join(os.path.dirname(__file__), 'layout.json'))); P = L['path']; N = len(P)
bpy.ops.wm.open_mainfile(filepath=os.path.join(WORK, 'world.blend')); s = bpy.context.scene; lib = {}
def pull(blend, names):
    with bpy.data.libraries.load(os.path.join(WORK, blend)) as (src, dst): dst.objects = [n for n in src.objects if names is None or n in names]
    for o in dst.objects: lib[o.name.split('.')[0]] = o
pull('foliage.blend', None); pull('plants.blend', None); pull('props.blend', None); pull('BeachBungalow.blend', ['BeachBungalow'])
def spot(d, lat): i = int(round(d * N / L['length'])) % N; x, z, rx, rz = P[i][:4]; j = P[(i + 1) % N]; k = P[i - 1]; return x + rx * lat, z + rz * lat, math.atan2(j[0] - k[0], j[1] - k[1])
def inst(o, x, y, z, yaw, sc=1.): n = bpy.data.objects.new(o.name, o.data); s.collection.objects.link(n); n.location = (-x, -z, y); n.rotation_euler = (0, 0, -yaw); n.scale = (sc,) * 3; return n
SHOTS = {   # player distance, lateral, yaw offset; then rivals (car, distance ahead, lateral, yaw offset, paint)
    'straight': (64, .5, .02, [('Vehicle_Thunderbolt', 8.5, 4.3, .04, None), ('Vehicle_Coastline', 7.6, -4.6, -.03, None), ('Vehicle_DuneHopper', 34, 1.2, 0, 0x8A2BE2), ('Vehicle_Coastline', 47, -2.4, .05, 0x19B45A)]),
    'corner': (262, 3, -.05, [('Vehicle_Coastline', 9, -2.6, -.1, None), ('Vehicle_Thunderbolt', 14, 3.8, -.1, None), ('Vehicle_Coastline', 31, 0, -.05, 0x19B45A)]),
    'jungle': (585, -.8, 0, [('Vehicle_Coastline', 9, 3.0, .04, None), ('Vehicle_Thunderbolt', 14, -3.2, 0, None)])}
pd, pl, py, rivals = SHOTS[shot]
for p in json.load(open(f'{A}/Track/Placements.json'))['placements']:
    m = p['model']; o = lib.get(m + '_LOD0') or lib.get(m); inst(o, p['x'], p['y'], p['z'], math.radians(p['yaw']), p['scale'])
for x, z, h, r in L['pickups']: inst(lib['PickupRing'], x, 0, z, h)
cars = {}; COL = [0xFF1733, 0xFFC414, 0x1E8BFF, 0x22D66A, 0xFF4FB4, 0x9B4DFF]; rnd = random.Random(4)
def balloon_mat(c):
    n = f'Balloon_{c:06x}'; m = bpy.data.materials.get(n)
    if m: return m
    m = material(n, (c, 0, .12, 1, 1, .12)); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value = .25; b.inputs['Subsurface Radius'].default_value = (.3, .2, .2); return m
def car(asset, d, lat, dyaw, paint, count, speed):
    if asset not in cars:
        with bpy.data.libraries.load(os.path.join(WORK, asset + '.blend')) as (src, dst): dst.objects = [n for n in src.objects]
        cars[asset] = {o.name.split('.')[0]: o for o in dst.objects if o}
    x, z, h = spot(d, lat); h += dyaw; root = bpy.data.objects.new('car', None); s.collection.objects.link(root); root.location = (-x, -z, .012); root.rotation_euler = (0, 0, -h); parts = cars[asset]
    for n in ('Body', 'WheelFL', 'WheelFR', 'WheelRL', 'WheelRR'):
        q = parts[n]; o = bpy.data.objects.new(n, q.data); s.collection.objects.link(o); o.parent = root; o.location = q.location
        if n[0] == 'W': o.rotation_euler = (rnd.uniform(0, 1), 0, (dyaw * 2.5 if n[5] == 'F' else 0))
        if paint and n == 'Body':
            for i, sl in enumerate(q.data.materials):
                if sl.name.startswith('CarPaint'):
                    mm = sl.copy(); mm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*srgb(paint), 1); o.material_slots[i].link = 'OBJECT'; o.material_slots[i].material = mm
    for i in range(count):                                                       # same rest pose, lean and scale rules as BalloonSystem / BalloonView
        side, row = i % 3 - 1, i // 3; rest = Vector((-side * .36, -(-.62 if row else .16 if side == 0 else -.14), 1)).normalized(); up = (rest + Vector((0, min(1.1, speed * .021), 0)) + Vector((rnd.uniform(-.1, .1), rnd.uniform(-.08, .08), 0))).normalized(); sc = (1.05 + .13 * ((i * 2) % 3)) * 1.02
        for n in ('BalloonEnvelope', 'BalloonString'):
            o = bpy.data.objects.new(n, lib[n].data); s.collection.objects.link(o); o.parent = root; o.location = (-side * .16, 1.72, .98); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(up); o.scale = (sc,) * 3
            if n == 'BalloonEnvelope': o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = balloon_mat(COL[(i + int(d)) % 6])
    return root
car('Vehicle_DuneHopper', pd, pl, py, None, 3, 24)
for k, (a, dd, lat, yw, paint) in enumerate(rivals): car(a, pd + dd, lat, yw, paint, (3, 3, 2, 3)[k], 22)
# camera: RaceCamera.driving at speed
D, HGT, LOOKH, AHEAD, FOV, SIDE = 6.7, 2.35, 1.45, 7., 60., .0; x, z, h = spot(pd, pl); f = Vector((math.sin(h), 0, math.cos(h))); r = Vector((math.cos(h), 0, -math.sin(h))); base = Vector((x, 0, z)); U = lambda v: Vector((-v.x, -v.z, v.y)); eye = U(base - f * D + r * SIDE + Vector((0, HGT, 0))); look = U(base + f * AHEAD + Vector((0, LOOKH, 0)))
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); s.collection.objects.link(cam); s.camera = cam; cam.location = eye; cam.rotation_euler = (look - eye).to_track_quat('-Z', 'Y').to_euler(); cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(FOV); cam.data.clip_end = 2500
# sky + sun, matching Unity's skybox exposure and directional light
sky = json.load(open(f'{A}/Sky/Sky.json')); w = bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True; nt = w.node_tree; e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(f'{A}/Sky/Sky_Tropical.jpg'); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); ROT = math.radians(json.load(open(f'{A}/Sky/Sky.json')).get('rotation', 0)); mp.inputs['Rotation'].default_value = (0, 0, ROT); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = sky['exposure'] * .8
az = math.radians(sky['sunAzimuth'] - 180) - ROT; el = math.radians(sky['sunElevation']); to = Vector((math.cos(el) * math.cos(-az), math.cos(el) * math.sin(-az), math.sin(el))); to = Vector((math.cos(el) * math.cos(math.radians(sky['sunAzimuth']) - math.pi), math.cos(el) * math.sin(math.radians(sky['sunAzimuth']) - math.pi), math.sin(el))); to.rotate(Euler((0, 0, -ROT))); sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); s.collection.objects.link(sun); sun.rotation_euler = to.to_track_quat('Z', 'Y').to_euler(); sun.data.energy = 4.2; sun.data.color = (1, .93, .80); sun.data.angle = .012; print('RESULT sun unity dir', (-to.x, to.z, -to.y))
# distance haze mixed per surface by view distance, as URP linear fog does
FOG0, FOG1, FOGMAX = 70., 1500., .86
for m in bpy.data.materials:
    if not m.use_nodes or m.name.startswith('Car') or m.name.startswith('Balloon'): continue
    n = m.node_tree; o = next((q for q in n.nodes if q.type == 'OUTPUT_MATERIAL' and q.is_active_output), None)
    if not o or not o.inputs[0].links: continue
    c = n.nodes.new('ShaderNodeCameraData'); r_ = n.nodes.new('ShaderNodeMapRange'); r_.inputs[1].default_value = FOG0; r_.inputs[2].default_value = FOG1; r_.inputs[4].default_value = FOGMAX; n.links.new(c.outputs['View Distance'], r_.inputs[0]); lp = n.nodes.new('ShaderNodeLightPath'); mu = n.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; n.links.new(r_.outputs[0], mu.inputs[0]); n.links.new(lp.outputs['Is Camera Ray'], mu.inputs[1])
    al = next((q.inputs['Alpha'] for q in n.nodes if q.type == 'BSDF_PRINCIPLED'), None); e = n.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (.60, .82, 1.05, 1); t = n.nodes.new('ShaderNodeBsdfTransparent'); am = n.nodes.new('ShaderNodeMixShader'); am.inputs[0].default_value = 1
    if al and al.links: n.links.new(al.links[0].from_socket, am.inputs[0])
    n.links.new(t.outputs[0], am.inputs[1]); n.links.new(e.outputs[0], am.inputs[2]); fx = n.nodes.new('ShaderNodeMixShader'); n.links.new(mu.outputs[0], fx.inputs[0]); n.links.new(o.inputs[0].links[0].from_socket, fx.inputs[1]); n.links.new(am.outputs[0], fx.inputs[2]); n.links.new(fx.outputs[0], o.inputs[0])
ng = bpy.data.node_groups.new('Comp', 'CompositorNodeTree'); s.compositing_node_group = ng; ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); rl = ng.nodes.new('CompositorNodeRLayers'); go = ng.nodes.new('NodeGroupOutput'); gl = ng.nodes.new('CompositorNodeGlare'); ng.links.new(rl.outputs['Image'], gl.inputs['Image']); gl.inputs['Type'].default_value = 'Bloom'; gl.inputs['Threshold'].default_value = 1.8; gl.inputs['Strength'].default_value = .1; ng.links.new(gl.outputs['Image'], go.inputs[0])
# motion blur: camera and cars travel at race speed
s.render.use_motion_blur = True; s.render.motion_blur_shutter = .3; s.render.motion_blur_position = 'START'; s.frame_set(1)
for o in [cam] + [o for o in s.objects if o.name.startswith('car') and o.type == 'EMPTY']:
    d = U(f) if o == cam else o.rotation_euler.to_matrix() @ Vector((0, -1, 0)); o.keyframe_insert('location', frame=1); o.location += d * .8; o.keyframe_insert('location', frame=2)
    for c in o.children:
        if c.name.startswith('Wheel'): c.keyframe_insert('rotation_euler', frame=1); c.rotation_euler.x += 1.2; c.keyframe_insert('rotation_euler', frame=2)
s.frame_set(1)
s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 16; s.cycles.use_adaptive_sampling = True; s.view_settings.view_transform = 'Khronos PBR Neutral'; s.view_settings.exposure = .12; s.render.resolution_x = width; s.render.resolution_y = int(width * 9 / 16); s.render.resolution_percentage = 100; s.render.filepath = os.path.abspath(out); s.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
