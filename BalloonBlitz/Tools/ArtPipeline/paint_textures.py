"""Paint layers over CC0 concrete: barrier, road paint, rubbered racing line, fictional sponsor boards, sea normal."""
import os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); PH = os.environ['BB_PH']; T = os.path.join(ROOT, 'Assets/Art/Track'); G = os.path.join(ROOT, 'Assets/Art/Terrain'); rng = np.random.default_rng(3)
def load(k, m, s): return np.asarray(Image.open(f'{PH}/{k}/{m}.jpg').convert('RGB').resize((s, s), Image.LANCZOS), 'f') / 255
def noise(h, w, cells):
    a = np.zeros((h, w), 'f'); k = 1.
    for c in cells: a += k * np.asarray(Image.fromarray(rng.random((max(2, c * h // w), c)).astype('f')).resize((w, h), Image.BICUBIC)); k *= .55
    return (a - a.min()) / (a.max() - a.min())
def save(a, p, **k): Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).save(p, **k)
# barrier: u = one red + one white block, v = 0 foot .. 1 top
c = load('concrete_wall_008', 'Diffuse', 1024)[:512]; lum = c.mean(2, keepdims=True); lum = lum / lum.mean(); h, w = 512, 1024
red, white = np.array([.80, .055, .05]), np.array([.90, .90, .87]); u = np.arange(w) / w; paint = np.where((u < .5)[None, :, None], red, white) * np.clip(.82 + .18 * lum, .6, 1.15)
v = 1 - np.arange(h)[:, None] / h; n = noise(h, w, (8, 24, 80, 240)); chip = (n + .34 * np.exp(-v * 7) + .16 * np.exp(-(1 - v) * 22)) > .97; a = np.where(chip[..., None], c * .8, paint)
dirt = np.clip(np.exp(-v * 4.5) * .75 * (.5 + noise(h, w, (12, 50))), 0, .75)[..., None]; a = a * (1 - dirt) + np.array([.16, .14, .115]) * dirt
rub = (noise(h, w, (5, 9)) > .62) & (np.abs(v - .42) < .16 * noise(h, w, (4, 60))); a = np.where(rub[..., None], a * .35, a); j = np.minimum(np.abs(((u * 2) % 1)), 1 - ((u * 2) % 1)); a *= np.clip(j / .012, .12, 1)[None, :, None]; save(a, f'{T}/Barrier_Albedo.jpg', quality=90)
# road paint: worn white with alpha, tiled along v
n = noise(512, 128, (6, 20, 64)); al = np.clip((.86 - n) * 9, 0, 1) * .93; save(np.dstack([np.full((512, 128, 3), .93) * (.86 + .14 * noise(512, 128, (20, 60)))[..., None], al]), f'{T}/RoadPaint.png')
# rubber: soft dark strands along the driving direction
x = np.linspace(-1, 1, 256); st = np.zeros((1024, 256), 'f')
for _ in range(46): cx = rng.choice((-.36, .36)) + rng.normal(0, .17); wd = rng.uniform(.008, .045); st += np.exp(-((x[None] - cx - .02 * np.sin(np.linspace(0, 2 * np.pi, 1024) + rng.uniform(0, 6))[:, None]) / wd) ** 2) * rng.uniform(.05, .17)
save(np.dstack([np.full((1024, 256, 3), .035), np.clip(st, 0, .42) * np.clip((1 - np.abs(x)) * 5, 0, 1)[None] * (.8 + .2 * noise(1024, 256, (4, 9)))]), f'{T}/Rubber.png')
# checker start line
k = np.indices((64, 512)).sum(0) if False else ((np.arange(64)[:, None] // 32 + np.arange(512)[None] // 32) % 2); n = noise(64, 512, (30, 90)); save(np.dstack([np.repeat(np.where(k, .92, .04)[..., None], 3, 2), np.clip((.9 - n) * 8, 0, 1) * .95]), f'{T}/StartLine.png')
# sponsor boards: 4 rows, all invented
F = os.path.join(ROOT, 'Assets/Art/Fonts/LilitaOne.ttf'); B = Image.new('RGB', (2048, 1024)); d = ImageDraw.Draw(B)
for i, (txt, bg, fg, ac) in enumerate((('BALLOON BLITZ', (18, 60, 190), (255, 255, 255), (255, 200, 30)), ('COCONUT COVE GRAND PRIX', (250, 190, 20), (120, 20, 30), (255, 255, 255)), ('TIKI TYRES', (20, 22, 28), (255, 120, 20), (255, 255, 255)), ('POP! SODA', (225, 25, 60), (255, 255, 255), (90, 230, 240)))):
    y = i * 256; d.rectangle((0, y, 2048, y + 256), fill=bg); d.polygon([(0, y), (150, y), (60, y + 256), (0, y + 256)], fill=ac); d.polygon([(2048, y), (1960, y), (1870, y + 256), (2048, y + 256)], fill=ac); f = ImageFont.truetype(F, 178); b = d.textbbox((0, 0), txt, font=f)
    if b[2] > 1640: f = ImageFont.truetype(F, int(178 * 1640 / b[2])); b = d.textbbox((0, 0), txt, font=f)
    d.text((1010 - (b[0] + b[2]) / 2, y + 128 - (b[1] + b[3]) / 2), txt, font=f, fill=fg)
B.save(f'{T}/Banners.jpg', quality=92)
# sea normal from summed periodic waves
s = 512; yy, xx = np.mgrid[0:s, 0:s] / s * 2 * np.pi; H = sum(rng.uniform(.4, 1) / (abs(a) + abs(b)) * np.sin(a * xx + b * yy + rng.uniform(0, 6)) for a in range(-9, 10) for b in range(-9, 10) if 4 < abs(a) + abs(b) < 15)
gx, gy = np.roll(H, -1, 1) - np.roll(H, 1, 1), np.roll(H, -1, 0) - np.roll(H, 1, 0); q = 2.2; N = np.dstack([-gx * q, gy * q, np.ones_like(H)]); N /= np.linalg.norm(N, axis=2, keepdims=True); save(N * .5 + .5, f'{G}/Sea_Normal.png')
for k, o, z in (('asphalt_track', 'Asphalt', 2048), ('leafy_grass', 'Grass', 1024), ('coast_sand_01', 'Sand', 1024), ('leaves_forest_ground', 'Forest', 1024)):
    D = T if o == 'Asphalt' else G; a = load(k, 'Diffuse', z)
    if o == 'Asphalt': a = np.clip((a - a.mean()) * 1.15 + np.array([.385, .388, .395]), 0, 1)
    if o == 'Grass': a = np.clip(a * np.array([.86, 1.16, .55]) * 1.06, 0, 1)
    if o == 'Forest': g = a.mean(2, keepdims=True); a = np.clip((g * .75 + a * .25) * np.array([.62, .66, .36]), 0, 1)
    if o == 'Sand': a = np.clip(a / a.mean((0, 1)) * np.array([.80, .70, .53]), 0, 1)
    save(a, f'{D}/{o}_Albedo.jpg', quality=88); save(load(k, 'nor_gl', z), f'{D}/{o}_Normal.jpg', quality=88)
