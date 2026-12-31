"""Calques transparents de la Salle à partir des rendus de salle.py. Pour chaque élément, l'alpha minimal qui redonne
exactement le rendu une fois posé sur son fond (I = a*C + (1-a)*B), ombres comprises. Le fond est le même cadre rendu
sans l'élément (base@<élément>.png) ; pour une charge de barre, c'est la barre de référence (rack=20 : barre nue ;
sol=40 : barre et premier disque), que l'app empile dessous. Un masque (écart flouté) écarte le bruit du rendu.
python calques.py <dossier des rendus> <dossier de sortie> [qualité] [fichier .js des cadres]"""
import sys, os, json, numpy as np
from PIL import Image, ImageFilter
SRC, DST = sys.argv[1:3]; Q = int(sys.argv[3]) if len(sys.argv) > 3 else 78
os.makedirs(DST, exist_ok=True)
base = Image.open(f"{SRC}/base.png").convert("RGB"); W, H = base.size; K = W / 1120
rects = json.load(open(f"{SRC}/rects.json")); out = {}
REF = {"rack": "rack=20", "sol": "sol=40"}
img = lambda n: np.asarray(Image.open(f"{SRC}/{n}.png").convert("RGB"), np.float32) / 255
blur = lambda a, r: np.asarray(Image.fromarray(np.clip(a * 1530, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 1530   # écarts jusqu'à 1/6
kgof = lambda n: float(n.split("=")[1])
names = [f[:-4] for f in os.listdir(SRC) if f.endswith(".png") and f != "base.png" and not f.startswith("base@") and "_" not in f]
for name in sorted(names):
    pos = name.split("=")[0] if "=" in name else None; key = pos or name
    plates = pos and name != REF[pos] and not (pos == "sol" and kgof(name) < 40)
    ref = REF[pos] if plates else "base@" + key
    if key not in rects or not os.path.exists(f"{SRC}/{ref}.png"): print("fond absent", name); continue
    I, b = img(name), img(ref); r = rects[key]; x0, y0 = round(r[0]*K), round(r[1]*K); h, w = min(I.shape[0], b.shape[0]), min(I.shape[1], b.shape[1]); I, b = I[:h, :w], b[:h, :w]
    d = I - b; a = np.where(d < 0, -d / np.maximum(b, 1e-3), d / np.maximum(1 - b, 1e-3)).max(axis=2)
    D = blur(np.abs(d).max(axis=2), 2.2 * K); m = np.clip((D - .008) / .010, 0, 1)
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * int(2 * K) + 1)).filter(ImageFilter.GaussianBlur(1.5 * K)), np.float32) / 255
    a = np.clip(a * 1.03, 0, 1) * m
    e = max(2, int(8 * K)); ramp = np.ones((h, w), np.float32)                                    # fondu sur le bord du cadre
    for k in range(e):
        v = (k + .5) / e; ramp[k, :] = np.minimum(ramp[k, :], v); ramp[h-1-k, :] = np.minimum(ramp[h-1-k, :], v); ramp[:, k] = np.minimum(ramp[:, k], v); ramp[:, w-1-k] = np.minimum(ramp[:, w-1-k], v)
    a *= ramp; a[a < .012] = 0; aa = np.maximum(a, 1e-3)[..., None]; C = np.clip((I - (1 - aa) * b) / aa, 0, 1); C[a == 0] = 0
    ys, xs = np.where(a > 0)
    if not len(ys): print("vide", name); continue
    u0, u1, v0, v1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    fn = name.replace("=", "-").replace(".", "_") + ".webp"
    Image.fromarray((np.dstack([C, a])[v0:v1, u0:u1] * 255 + .5).astype(np.uint8), "RGBA").save(f"{DST}/{fn}", quality=Q, method=6, alpha_quality=85)
    out[name] = [round((x0 + u0) / W * 100, 3), round((y0 + v0) / H * 100, 3), round((u1 - u0) / W * 100, 3), round((v1 - v0) / H * 100, 3)]
base.save(f"{DST}/jour.webp", quality=Q + 4, method=6)
night = f"{SRC}/../n/rack=20.png"
if os.path.exists(night): Image.open(night).convert("RGB").save(f"{DST}/nuit.webp", quality=Q + 4, method=6)
JS = sys.argv[4] if len(sys.argv) > 4 else f"{DST}/calques.js"
num = lambda k: (0 if "=" not in k else 1, k.split("=")[0], kgof(k) if "=" in k else 0, k)
open(JS, "w").write("/* Cadres des calques de la Salle en image, en % de l'image : [gauche, haut, largeur, hauteur]. Écrit par l'outil de rendu\n   (tools/salle-image/calques.py) : ne pas modifier à la main. Images : img/salle/v1/. */\nwindow.SALLE_CALQUES = " + json.dumps({k: out[k] for k in sorted(out, key=num)}, separators=(",", ":")) + ";\n")
sizes = {f: os.path.getsize(f"{DST}/{f}") // 1024 for f in os.listdir(DST) if f.endswith(".webp")}
print(len(out), "calques", sum(sizes.values()), "Ko ; les plus lourds :", sorted(sizes.items(), key=lambda x: -x[1])[:6])
