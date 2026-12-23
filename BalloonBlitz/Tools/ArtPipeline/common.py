import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.environ.get('BB_SOURCES', os.path.join(ROOT, 'Tools', 'ArtPipeline', 'sources'))
WORK = os.environ.get('BB_WORK', os.path.join(ROOT, 'Tools', 'ArtPipeline', 'work'))

# name: rgb(sRGB hex), metallic, roughness, coat, alpha, emission
CAR_MATERIALS = {
    'CarPaint': (0xD9101C, .35, .28, 1, 1, 0), 'CarGloss': (0x08090B, .1, .14, 1, 1, 0), 'CarPlastic': (0x15171A, 0, .55, 0, 1, 0),
    'CarCarbon': (0x1B1D21, .3, .32, .8, 1, 0), 'CarGlass': (0x0B1014, 0, .04, 1, .55, 0), 'CarLens': (0xE8F2FA, 0, .05, 1, .28, 0), 'CarChrome': (0xD5D9DE, 1, .12, 0, 1, 0),
    'CarRim': (0x9A9EA6, .95, .24, .3, 1, 0), 'CarRimDark': (0x24262B, .8, .3, .3, 1, 0), 'CarTyre': (0x121314, 0, .82, 0, 1, 0), 'CarInterior': (0x2A2420, 0, .7, 0, 1, 0),
    'CarHeadlight': (0xEAF6FF, 0, .2, 0, 1, 5), 'CarTaillight': (0xFF1408, 0, .2, 0, 1, 5), 'CarIndicator': (0xFF8A10, 0, .25, 0, 1, .6), 'CarCaliper': (0xE8B010, .2, .35, .5, 1, 0)}

def srgb(h):
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(((h >> s) & 255) / 255) for s in (16, 8, 0))

def material(name, spec=None):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    if spec:
        rgb, metal, rough, coat, alpha, glow = spec; b = m.node_tree.nodes['Principled BSDF']; c = (*srgb(rgb), 1)
        b.inputs['Base Color'].default_value = c; b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
        b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .03; b.inputs['Alpha'].default_value = alpha
        b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = glow; m.diffuse_color = c
    return m

def new_object(name, mesh, parent=None):
    o = bpy.data.objects.new(name, mesh); bpy.context.scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o

def tris(o):
    o.data.calc_loop_triangles(); return len(o.data.loop_triangles)

def activate(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def decimate(o, target):
    n = tris(o)
    if n <= target: return
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / n; m.use_collapse_triangulate = True
    activate(o); bpy.ops.object.modifier_apply(modifier=m.name)

def smooth(o, angle=32):
    activate(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

def export_fbx(path, objs):
    activate(*objs)
    for o in objs:
        for c in o.children_recursive: c.select_set(True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.fbx(filepath=path, use_selection=True, object_types={'MESH', 'EMPTY'}, apply_scale_options='FBX_SCALE_ALL', axis_forward='-Z', axis_up='Y',
        bake_space_transform=True, use_mesh_modifiers=True, mesh_smooth_type='OFF', use_tspace=False, add_leaf_bones=False, bake_anim=False, path_mode='STRIP')

def resize(src, dst, size, quality=86):
    i = bpy.data.images.load(src, check_existing=False); i.scale(size, int(size * i.size[1] / i.size[0])); i.filepath_raw = dst; i.file_format = 'JPEG'; i.save(quality=quality); bpy.data.images.remove(i)
