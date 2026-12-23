"""Downloads the licensed source art listed in CREDITS.md.  python3 -I fetch_sources.py <target folder>"""
import json, os, sys, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor
OUT = os.path.abspath(sys.argv[1]); H = {'User-Agent': 'asset-pipeline'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=120).read()
def put(path, data):
    path = os.path.join(OUT, path); os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(data); return path
def blendkit(asset, name, kind):
    r = json.loads(get('https://www.blendkit.com/api/v1/assets/' + asset + '/')); f = next(x for x in r['files'] if x['fileType'] == kind)
    return put(f'src/{name}/{name}.blend', get(json.loads(get(f['downloadUrl'] + '?scene_uuid=' + str(uuid.uuid4())))['filePath']))
def haven(key, kind):
    f = json.loads(get('https://api.polyhaven.com/files/' + key))
    if kind == 'hdri': return put(f'ph/{key}/{key}_4k.hdr', get(f['hdri']['4k']['hdr']['url']))
    if kind == 'texture':
        for m in ('Diffuse', 'nor_gl'): put(f'ph/{key}/{m}.jpg', get(f[m]['2k']['jpg']['url']))
        return key
    g = f['gltf']['1k']['gltf']; put(f'ph/{key}/{key}.gltf', get(g['url']))
    for n, v in g['include'].items(): put(f'ph/{key}/{n}', get(v['url']))
    if 'Alpha' in f: put(f'ph/{key}/alpha.png', get(f['Alpha']['1k']['png']['url']))
    return key
jobs = [(blendkit, '506c9a94-762b-4e09-b866-17216bc439b4', 'sportscarB', 'resolution_2K'), (blendkit, 'a86896cc-f4be-4faa-a033-78e7cfe64602', 'muscleB', 'resolution_1K'), (blendkit, '26e25cbd-4747-4afc-8011-1407720d86da', 'bungalow', 'resolution_2K'),
        (lambda: put('src/concept/concept.glb', get('https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb')),), (haven, 'kloofendal_48d_partly_cloudy_puresky', 'hdri')]
jobs += [(haven, k, 'texture') for k in ('asphalt_track', 'leafy_grass', 'coast_sand_01', 'leaves_forest_ground', 'concrete_wall_008', 'palm_tree_bark')] + [(haven, k, 'model') for k in ('fern_02', 'calathea_orbifolia_01', 'anthurium_botany_01', 'flower_gazania', 'rock_07', 'namaqualand_boulder_02')]
with ThreadPoolExecutor(6) as pool:
    for r in pool.map(lambda j: j[0](*j[1:]), jobs): print(r)
