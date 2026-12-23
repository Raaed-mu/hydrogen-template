from common import *

def tyre(radius, width, rim):
    """Lathed tyre with shoulder, sidewall bead and real circumferential tread grooves."""
    h = width / 2; g = .008
    prof = [(rim, -h * .82), (rim + .012, -h * .93), ((radius + rim) / 2, -h), (radius - .028, -h * .97), (radius - .007, -h * .84)]
    for x in (-.52, 0, .52):
        a = h * x
        prof += [(radius, a - .012), (radius - g, a - .009), (radius - g, a + .009), (radius, a + .012)]
    prof += [(radius - .007, h * .84), (radius - .028, h * .97), ((radius + rim) / 2, h), (rim + .012, h * .93), (rim, h * .82)]
    n = 40; vs = []; fs = []
    for i in range(n):
        a = 2 * math.pi * i / n
        vs += [(x, r * math.cos(a), r * math.sin(a)) for r, x in prof]
    k = len(prof)
    for i in range(n):
        for j in range(k - 1): fs.append((i * k + j, i * k + j + 1, (i + 1) % n * k + j + 1, (i + 1) % n * k + j))
    m = bpy.data.meshes.new('tyre'); m.from_pydata(vs, [], fs); m.materials.append(material('CarTyre', CAR_MATERIALS['CarTyre']))
    bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(m); return m
