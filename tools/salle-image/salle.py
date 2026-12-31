"""Salle de l'app Perf Lab : une base sans matériel au sol, puis un calque par élément (rameur, vélo, SkiErg, ballon,
haltères, kettlebell, box, banc) et par charge de barre (au rack ou au sol). Les calques sont des rendus recadrés ;
calques.py en tire des images transparentes que l'app empile.
python salle.py <day|night> <dossier> <echelle%> <echantillons> <elements...>
  elements : base | vue:<a>+<b>+rack=100 (image entière, pour régler la disposition) | rower bike ski ball db kb box bench | rack=<kg> | sol=<kg>
  Chaque élément est rendu deux fois dans le même cadre, sans lui (base@<élément>.png) puis avec lui."""
import sys, os, json
state, DST, SC, SP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); ELS = sys.argv[5:]
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(HERE + "/gym.py").read(); s6 = open(HERE + "/seance6.py").read()
sec = lambda k: src.index("# ---------------------------------------------------------------- " + k)
_bar, _row, _mat, _lum = sec("barre chargée"), sec("rameur"), sec("tapis et rouleau"), sec("lumière")
_guide, _end = src.index('if view.startswith("g_"):'), src.index("bpy.ops.render.render(write_still=True)")
bar = src[_bar:_row]; DISC = bar[bar.index("        pr = [(.0255"):bar.index("        x += w + .001")]
ROWER = src[_row:_mat].replace("place(-.02, -1.72, 0, math.radians(-13))", "place(*AT['rower'])", 1); assert "AT['rower']" in ROWER
a = s6.index("    FX, FZ = -.4, .36"); b = s6.index("tail = src[_m:_d]"); BIKE = "\n".join(l[4:] for l in s6[a:b].split("\n")).replace("; place()", "")
sys.argv = ["gym.py", {"day": "today", "night": "past"}[state], "wide", "x", str(SC), str(SP)]
exec(src[:_bar])
M["blue"] = mat("20 kg", (.02,.075,.32), .55, bump=.2, nscale=400, var=.1); M["green"] = mat("10 kg", (.025,.2,.07), .55, bump=.2, nscale=400, var=.1); M["grey"] = mat("1,25 kg", (.3,.3,.31), .5)
KG = {25: ("red",.225,.066), 20: ("blue",.225,.054), 15: ("yellow",.225,.044), 10: ("green",.225,.032), 5: ("white",.115,.026), 2.5: ("red",.095,.019), 1.25: ("grey",.08,.014)}
exec(src[_mat:_guide].replace("box(\"ply\", .5, .6, .75, 2.75, -.7, .375, (0,0,.3), .006)", ""))   # tapis, kettlebells et disques du fond, craie

# ---------------------------------------------------------------- disposition (x, y, z, rotation)
AT = {"rower": (-1.6, -.5, 0, math.radians(-80)), "bike": (1.3, -.55, 0, math.radians(-8)), "ski": (-1.78, 1.2, 0, math.radians(38)), "ball": (.4, -.42),
      "db": (1.0, -2.25), "kb": (-1.02, -2.15), "box": (1.98, .3, 0, -.2), "bench": (-.62, -.62, 0, math.pi/2), "rack": (-.62, -.1, 1.352), "sol": (0, -1.5, 0, .07)}

def barre(pos, kg):
    disks, rest = [], (kg-20)/2
    for k in KG:
        while rest + 1e-9 >= k: disks.append(k); rest -= k
    x, y, z, *r = AT[pos]
    if pos == "sol": z = max([KG[k][1] for k in disks] + [.025]) + .001
    place(x, y, z, *r); cyl("chrome", .0143, 1.31, 0, 0, 0, "x")
    for s in (-1, 1):
        cyl("chrome", .0375, .03, s*.67, 0, 0, "x"); cyl("chrome", .025, .415, s*.8925, 0, 0, "x"); x = .686
        for kg in disks: mm, r, w = KG[kg]; exec("if 1:\n" + DISC, globals(), dict(m=mm, kg=kg, r=r, w=w, s=s, x=x)); x += w + .001
        if disks: cyl("plastic", .043, .03, s*(x+.017), 0, 0, "x")
    place()
def halt(x, y, rz):
    place(x, y, .068, rz); cyl("chrome", .016, .14, 0, 0, 0, "x")
    for s in (-1, 1): lathe("rubber", [(.055,-.055),(.075,-.045),(.075,.045),(.055,.055)], s*.115, 0, 0, (0, math.pi/2, 0), 6); cyl("zinc", .03, .004, s*.171, 0, 0, "x")
    place()
def fan(FX, FY, FZ, R):   # carter et grille d'un volant à air, axe y
    k = R/.275
    lathe("plastic", [(.05*k,-.075*k),(.17*k,-.08*k),(.25*k,-.072*k),(.27*k,-.05*k),(.275*k,0),(.27*k,.05*k),(.25*k,.072*k),(.17*k,.08*k),(.05*k,.075*k)], FX, FY, FZ, (math.pi/2,0,0), 96)
    for s in (-1, 1):
        lathe("hole", [(.001,-.001),(.19*k,-.001),(.19*k,.001),(.001,.001)], FX, FY+s*.0805*k, FZ, (math.pi/2,0,0))
        for n in range(8): torus("zinc" if n == 7 else "plastic", (.05+n*.02)*k, .0034*k, FX, FY+s*.084*k, FZ, (math.pi/2,0,0))
        for n in range(12): t = n*math.pi/6; box("plastic", .16*k, .006, .007, FX+math.cos(t)*.11*k, FY+s*.083*k, FZ+math.sin(t)*.11*k, (0, -t, 0), .001)
def el_rower(): exec(ROWER, globals())
def el_bike(): place(*AT["bike"]); exec(BIKE, globals()); place()
def el_ball():
    place(*AT["ball"]); lathe("rubber", [(max(.001,.175*math.sin(t)), -.175*math.cos(t)) for t in [math.pi*k/32 for k in range(33)]], 0, 0, .175); torus("gold", .1755, .003, 0, 0, .175, (.5,.3,0)); place()
def el_db(): x, y = AT["db"]; halt(x, y, .25); halt(x+.1, y+.24, -.12)
def el_kb(): x, y = AT["kb"]; random.seed(7); kb(x, y, 1.05, "red")
def el_box():
    place(*AT["box"]); box("ply", .5, .6, .75, 0, 0, .375, bev=.006)
    for z in (.2, .55): cyl("hole", .045, .004, 0, -.3, z, "y", 32, .0005)
    place()
def el_bench():
    place(*AT["bench"]); box("seat", 1.2, .29, .07, 0, 0, .435, bev=.02); box("coat", 1.0, .06, .05, 0, 0, .375, bev=.008)
    for x, w in ((-.48, .46), (.5, .3)):
        box("coat", .05, .05, .37, x, 0, .19, bev=.006); box("coat", .06, w, .04, x, 0, .02, bev=.008)
    place()
def el_ski():   # SkiErg : socle, mât, volant en haut, moniteur, deux poignées au bout de leurs cordes
    place(*AT["ski"]); box("coat", .6, .56, .025, 0, -.2, .0125, bev=.006); box("rubber", .5, .42, .006, 0, -.24, .028, bev=.002)
    box("coat", .09, .065, 2.05, 0, 0, 1.03, bev=.008); fan(0, .0, 1.93, .215)
    box("coat", .46, .06, .05, 0, -.06, 2.17, bev=.01)
    for s in (-1, 1):
        cyl("plastic", .035, .03, s*.2, -.075, 2.13, "x"); tube("rubber", [(s*.2,-.11,2.12),(s*.2,-.13,1.74)], .004, smooth=False)
        tube("rubber", [(s*.2-.06,-.13,1.72),(s*.2+.06,-.13,1.72)], .017, smooth=False); box("coat", .03, .03, .05, s*.2, -.11, 1.7, bev=.004)
    tube("coat", [(0,-.03,1.5),(0,-.2,1.6)], .014, smooth=False); box("plastic", .16, .03, .12, 0, -.21, 1.63, (math.radians(-20),0,0), .01); box("screen", .12, .002, .075, 0, -.227, 1.636, (math.radians(-20),0,0), .0005)
    place()
BUILD = dict(rower=el_rower, bike=el_bike, ski=el_ski, ball=el_ball, db=el_db, kb=el_kb, box=el_box, bench=el_bench)
def build(name):
    before = set(S.objects)
    if "=" in name: p, kg = name.split("="); barre(p, float(kg))
    else: BUILD[name]()
    return [o for o in S.objects if o not in before]

exec(src[_lum:_end].replace('past=dict(sun=None, sky=((.16,.27,.55), 60), amb=.012, fill=22, on=("rack","rig"))', 'past=dict(sun=None, sky=((.16,.27,.55), 60), amb=.012, fill=22, on=("rig",))'))
R.use_persistent_data = True; os.makedirs(DST, exist_ok=True); C.seed = 4
from bpy_extras.object_utils import world_to_camera_view as wcv
W, H = R.resolution_x, R.resolution_y
SUN = Vector((1, .42, 0)) / .8
def rect(objs):   # cadre de l'élément dans l'image entière (pixels à 100 %), ombre portée comprise
    bpy.context.view_layer.update(); pts = []
    for o in objs:
        for c in o.bound_box:
            p = o.matrix_world @ Vector(c); pts.append(p)
            if p.z < 1: q = p + SUN * min(p.z, .8); q.z = 0; pts.append(q); pts.append(Vector((p.x, p.y, 0)))
    q = [wcv(S, co, p) for p in pts]; m = 26
    return [max(0, int(min(p.x for p in q)*W) - m), max(0, int((1-max(p.y for p in q))*H) - m), min(W, int(max(p.x for p in q)*W) + m), min(H, int((1-min(p.y for p in q))*H) + m)]
def shot(name, r=None):
    R.use_border = R.use_crop_to_border = bool(r)
    if r: R.border_min_x, R.border_max_x, R.border_min_y, R.border_max_y = r[0]/W, r[2]/W, 1-r[3]/H, 1-r[1]/H
    R.filepath = f"{DST}/{name}.png"; bpy.ops.render.render(write_still=True)
MAN = f"{DST}/rects.json"; rects = json.load(open(MAN)) if os.path.exists(MAN) else {}
def drop(objs):
    for o in objs: bpy.data.objects.remove(o)
def fond(key, r):   # le même cadre sans l'élément : le calque se calcule contre lui, bruit du rendu compris
    rects[key] = r; json.dump(rects, open(MAN, "w"))
    if not os.path.exists(f"{DST}/base@{key}.png"): shot("base@" + key, r)
for el in ELS:
    if el == "base": shot("base"); continue
    if el.startswith("vue:"):
        objs = sum((build(n) for n in el[4:].split("+") if n), []); shot(el[4:].replace("+", "_") or "vue"); drop(objs); continue
    if "=" in el:   # barre : un cadre par position, celui de la plus lourde, pour que toutes les charges se comparent
        pos = el.split("=")[0]
        if pos not in rects or not os.path.exists(f"{DST}/base@{pos}.png"): objs = build(pos + "=200"); r = rect(objs); drop(objs); fond(pos, r)
        objs = build(el); shot(el, rects[pos]); drop(objs)
    else:
        objs = build(el); r = rect(objs); drop(objs); fond(el, r); objs = build(el); shot(el, r); drop(objs)
