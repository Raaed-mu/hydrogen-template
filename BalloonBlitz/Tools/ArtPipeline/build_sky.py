"""Grades a CC0 Poly Haven sky into an LDR panorama (skybox exposure restores range) and reports the sun direction for the directional light."""
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from common import *
import numpy as np
k = 'kloofendal_48d_partly_cloudy_puresky'; i = bpy.data.images.load(os.path.join(os.environ['BB_PH'], k, k + '_4k.hdr')); w, h = i.size; a = np.empty(w * h * 4, 'f'); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]
lum = a.mean(2); y, x = np.unravel_index(np.argmax(lum), lum.shape); el = (y + .5) / h * 180 - 90; az = (x + .5) / w * 360
E = 1.7; el_map = ((np.arange(h) + .5) / h * 180 - 90)[:, None]; g = np.minimum(a * 1.25, 12); L = g @ np.array([.2126, .7152, .0722]); sat = 1.22; g = np.maximum(L[..., None] + (g - L[..., None]) * sat, 0); blue = np.clip((g[..., 2] - g[..., 0]) / np.maximum(g[..., 2], 1e-4), 0, 1)[..., None]; g = g * (1 - blue * np.array([.22, .0, -.12]))
haze = np.array([.62, .84, 1.0]); t = np.clip((10 - el_map) / 13, 0, 1)[..., None] ** 1.4; g = g * (1 - t * .85) + haze * t * .85; g[el_map[:, 0] < -1] = haze * .95
g = g / (1 + np.maximum(g - 1.1, 0) * .55); g = np.clip(g / E, 0, 1); s = np.where(g <= .0031308, g * 12.92, 1.055 * g ** (1 / 2.4) - .055)
o = bpy.data.images.new('s', w, h); o.pixels.foreach_set(np.dstack([s, np.ones((h, w))]).astype('f').ravel()); o.filepath_raw = os.path.join(ROOT, 'Assets/Art/Sky/Sky_Tropical.jpg'); o.file_format = 'JPEG'; o.save(quality=92); json.dump(dict(sunElevation=round(el, 1), sunAzimuth=round(az, 1), exposure=E), open(os.path.join(ROOT, 'Assets/Art/Sky/Sky.json'), 'w')); print('RESULT sun el', el, 'az', az, 'peak', lum.max())
