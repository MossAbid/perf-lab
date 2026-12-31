"""Salle Perf Lab, modélisée en code pour Blender (Cycles).
Usage : python gym.py <etat: past|today|next> <vue: wide|rack|rower|rig> <sortie.png> [echelle%] [echantillons]
Repère : x vers la droite, y vers le fond, z vers le haut, en mètres."""
import bpy, sys, math, random
from mathutils import Vector, Matrix
state, view, out = sys.argv[1:4]
scale = int(sys.argv[4]) if len(sys.argv) > 4 else 100
spp = int(sys.argv[5]) if len(sys.argv) > 5 else 96
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
random.seed(4)

# ---------------------------------------------------------------- matières
def mat(name, col=(.1,.1,.1), rough=.5, metal=0, noise=0, nscale=300, bump=0, emit=None, coat=0, var=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    if emit: b.inputs["Emission Color"].default_value = (*emit[0], 1); b.inputs["Emission Strength"].default_value = emit[1]
    geo = n.new("ShaderNodeNewGeometry")
    if bump:
        t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = nscale; t.inputs["Detail"].default_value = 3
        l.new(geo.outputs["Position"], t.inputs["Vector"])
        bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .002
        l.new(t.outputs["Fac"], bp.inputs["Height"]); l.new(bp.outputs["Normal"], b.inputs["Normal"])
    if var:   # usure : la rugosité varie, traces de doigts et de magnésie
        t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 6; t.inputs["Detail"].default_value = 8; t.inputs["Roughness"].default_value = .7
        l.new(geo.outputs["Position"], t.inputs["Vector"])
        r = n.new("ShaderNodeMapRange"); r.inputs["From Min"].default_value = .3; r.inputs["From Max"].default_value = .7
        r.inputs["To Min"].default_value = max(0, rough - var); r.inputs["To Max"].default_value = min(1, rough + var)
        l.new(t.outputs["Fac"], r.inputs["Value"]); l.new(r.outputs["Result"], b.inputs["Roughness"])
    return m

def wall_mat():
    m = mat("mur", rough=.85); n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]
    tc = n.new("ShaderNodeTexCoord"); br = n.new("ShaderNodeTexBrick")
    br.inputs["Scale"].default_value = 1; br.inputs["Brick Width"].default_value = .4; br.inputs["Row Height"].default_value = .2
    br.inputs["Mortar Size"].default_value = .006; br.inputs["Mortar Smooth"].default_value = .4
    br.inputs["Color1"].default_value = (.115,.108,.1,1); br.inputs["Color2"].default_value = (.085,.08,.075,1); br.inputs["Mortar"].default_value = (.045,.043,.04,1)
    l.new(tc.outputs["UV"], br.inputs["Vector"])
    nz = n.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.3; nz.inputs["Detail"].default_value = 9; nz.inputs["Roughness"].default_value = .68
    l.new(tc.outputs["UV"], nz.inputs["Vector"])
    rg = n.new("ShaderNodeMapRange"); rg.inputs["From Min"].default_value = .3; rg.inputs["From Max"].default_value = .72; rg.inputs["To Min"].default_value = .55; rg.inputs["To Max"].default_value = 1.5
    l.new(nz.outputs["Fac"], rg.inputs["Value"])
    mx = n.new("ShaderNodeVectorMath"); mx.operation = "SCALE"; l.new(br.outputs["Color"], mx.inputs[0]); l.new(rg.outputs["Result"], mx.inputs["Scale"])
    l.new(mx.outputs["Vector"], b.inputs["Base Color"])
    n2 = n.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 60; n2.inputs["Detail"].default_value = 6; l.new(tc.outputs["UV"], n2.inputs["Vector"])
    ad = n.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; ad.inputs[1].default_value = -1.0; l.new(br.outputs["Fac"], ad.inputs[0])
    sc = n.new("ShaderNodeMath"); sc.operation = "MULTIPLY"; sc.inputs[1].default_value = .35; l.new(n2.outputs["Fac"], sc.inputs[0]); l.new(sc.outputs[0], ad.inputs[2])
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .8; bp.inputs["Distance"].default_value = .012
    l.new(ad.outputs[0], bp.inputs["Height"]); l.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

def floor_mat():
    m = mat("sol", rough=.7); n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]
    geo = n.new("ShaderNodeNewGeometry"); P = geo.outputs["Position"]
    br = n.new("ShaderNodeTexBrick"); br.offset = 0; br.inputs["Scale"].default_value = 1; br.inputs["Brick Width"].default_value = 1; br.inputs["Row Height"].default_value = 1
    br.inputs["Mortar Size"].default_value = .004; br.inputs["Mortar Smooth"].default_value = .3; l.new(P, br.inputs["Vector"])
    sp = n.new("ShaderNodeTexNoise"); sp.inputs["Scale"].default_value = 170; sp.inputs["Detail"].default_value = 2; l.new(P, sp.inputs["Vector"])
    r = n.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position = .60; r.color_ramp.elements[0].color = (.021,.021,.022,1); r.color_ramp.elements[1].position = .70; r.color_ramp.elements[1].color = (.15,.15,.155,1)
    l.new(sp.outputs["Fac"], r.inputs["Fac"])
    ch = n.new("ShaderNodeTexNoise"); ch.inputs["Scale"].default_value = 1.7; ch.inputs["Detail"].default_value = 12; ch.inputs["Roughness"].default_value = .74; l.new(P, ch.inputs["Vector"])
    cr = n.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = .55; cr.color_ramp.elements[0].color = (0,0,0,1); cr.color_ramp.elements[1].position = .85; cr.color_ramp.elements[1].color = (.42,.42,.42,1)
    l.new(ch.outputs["Fac"], cr.inputs["Fac"])
    mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; l.new(cr.outputs["Color"], mx.inputs["Factor"]); l.new(r.outputs["Color"], mx.inputs[6]); mx.inputs[7].default_value = (.2,.195,.185,1)
    m2 = n.new("ShaderNodeMix"); m2.data_type = "RGBA"; l.new(br.outputs["Fac"], m2.inputs["Factor"]); l.new(mx.outputs[2], m2.inputs[6]); m2.inputs[7].default_value = (.006,.006,.006,1)
    l.new(m2.outputs[2], b.inputs["Base Color"])
    rr = n.new("ShaderNodeMapRange"); rr.inputs["From Min"].default_value = .32; rr.inputs["From Max"].default_value = .68; rr.inputs["To Min"].default_value = .32; rr.inputs["To Max"].default_value = .66
    l.new(ch.outputs["Fac"], rr.inputs["Value"]); l.new(rr.outputs["Result"], b.inputs["Roughness"])
    h = n.new("ShaderNodeMath"); h.operation = "MULTIPLY_ADD"; h.inputs[1].default_value = -3; l.new(br.outputs["Fac"], h.inputs[0]); l.new(sp.outputs["Fac"], h.inputs[2])
    bp = n.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .35; bp.inputs["Distance"].default_value = .002; l.new(h.outputs[0], bp.inputs["Height"]); l.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

M = dict(
    wall=wall_mat(), floor=floor_mat(),
    coat=mat("acier laqué", (.013,.013,.014), .42, .2, bump=.25, nscale=420, var=.12),
    hole=mat("trou", (.001,.001,.001), .9), chrome=mat("chrome", (.72,.73,.75), .2, 1, var=.08),
    zinc=mat("zinc", (.5,.51,.53), .34, 1, var=.1), alu=mat("rail", (.42,.43,.45), .36, .9, var=.08),
    rubber=mat("caoutchouc", (.014,.014,.015), .68, bump=.3, nscale=500, var=.1),
    red=mat("25 kg", (.36,.022,.018), .55, bump=.2, nscale=400, var=.1), yellow=mat("15 kg", (.58,.33,.03), .55, bump=.2, nscale=400, var=.1),
    white=mat("lettrage", (.75,.73,.68), .6), plastic=mat("plastique", (.02,.02,.021), .38, bump=.12, nscale=700),
    seat=mat("assise", (.012,.012,.013), .5), wood=mat("anneau", (.5,.27,.1), .45, coat=.3, var=.1), ply=mat("contreplaqué", (.47,.3,.15), .6, var=.1),
    strap=mat("sangle", (.03,.03,.032), .9), gold=mat("or", (.56,.34,.1), .5, .1), mat=mat("tapis", (.09,.065,.035), .8, bump=.4, nscale=260),
    iron=mat("fonte", (.02,.02,.021), .5, .3, bump=.4, nscale=200), slate=mat("ardoise", (.012,.0125,.013), .55, var=.15),
    screen=mat("écran", (.01,.01,.01), .2, emit=((.75,.85,.7), .55)),
)

# ---------------------------------------------------------------- formes
root = Matrix.Identity(4)
def place(x=0, y=0, z=0, rz=0):
    global root; root = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, "Z")
def finish(o, m, bev=0, smooth=False, rot=(0,0,0), loc=(0,0,0)):
    from mathutils import Euler
    o.matrix_world = root @ Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*o.scale, 1))
    o.data.materials.append(M[m])
    if smooth: 
        for p in o.data.polygons: p.use_smooth = True
    if bev:
        b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 3; b.limit_method = "ANGLE"; b.harden_normals = False
        for p in o.data.polygons: p.use_smooth = True
        w = o.modifiers.new("w", "WEIGHTED_NORMAL"); w.keep_sharp = True
    return o
def box(m, w, d, h, x, y, z, rot=(0,0,0), bev=.004):
    me = bpy.data.meshes.new("b"); v = [(sx*w/2, sy*d/2, sz*h/2) for sx in (-1,1) for sy in (-1,1) for sz in (-1,1)]
    me.from_pydata(v, [], [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); me.update()
    o = bpy.data.objects.new("b", me); S.collection.objects.link(o); return finish(o, m, bev, rot=rot, loc=(x,y,z))
def lathe(m, prof, x, y, z, rot=(0,0,0), seg=64):
    """prof : [(rayon, hauteur)], axe z local"""
    v, f = [], []
    for r, h in prof:
        for i in range(seg): a = 2*math.pi*i/seg; v.append((r*math.cos(a), r*math.sin(a), h))
    for j in range(len(prof)-1):
        for i in range(seg): k = (i+1) % seg; f.append((j*seg+i, j*seg+k, (j+1)*seg+k, (j+1)*seg+i))
    if prof[0][0] > 1e-5: f.append(tuple(reversed(range(seg))))
    if prof[-1][0] > 1e-5: f.append(tuple((len(prof)-1)*seg+i for i in range(seg)))
    me = bpy.data.meshes.new("l"); me.from_pydata(v, [], f); me.validate(); me.update()
    o = bpy.data.objects.new("l", me); S.collection.objects.link(o); finish(o, m, rot=rot, loc=(x,y,z))
    for p in me.polygons: p.use_smooth = True
    e = o.modifiers.new("e", "EDGE_SPLIT"); e.split_angle = math.radians(32); return o
def cyl(m, r, h, x, y, z, axis="z", seg=48, bev=.002):
    rot = {"z": (0,0,0), "x": (0, math.pi/2, 0), "y": (-math.pi/2, 0, 0)}[axis]; b = min(bev, r*.4, h*.3)
    return lathe(m, [(r-b,-h/2),(r,-h/2+b),(r,h/2-b),(r-b,h/2)], x, y, z, rot, seg)
def tube(m, pts, r, cyclic=False, smooth=True):
    c = bpy.data.curves.new("t", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = 12
    s = c.splines.new("BEZIER" if smooth else "POLY")
    if smooth:
        s.bezier_points.add(len(pts)-1)
        for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"
    else:
        s.points.add(len(pts)-1)
        for p, q in zip(s.points, pts): p.co = (*q, 1)
    s.use_cyclic_u = cyclic; c.use_fill_caps = True
    o = bpy.data.objects.new("t", c); S.collection.objects.link(o); o.matrix_world = root.copy(); c.materials.append(M[m]); return o
def torus(m, R, r, x, y, z, rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=72, minor_segments=18)
    return finish(bpy.context.object, m, smooth=True, rot=rot, loc=(x,y,z))
def text(m, s, size, x, y, z, rot, depth=.0006, align="CENTER"):
    c = bpy.data.curves.new("x", "FONT"); c.body = s; c.size = size; c.extrude = depth; c.align_x = align; c.align_y = "CENTER"
    o = bpy.data.objects.new("x", c); S.collection.objects.link(o); from mathutils import Euler
    o.matrix_world = root @ Matrix.Translation((x,y,z)) @ Euler(rot).to_matrix().to_4x4(); c.materials.append(M[m]); return o
def plane(m, corners, uv):
    me = bpy.data.meshes.new("p"); me.from_pydata(corners, [], [(0,1,2,3)]); u = me.uv_layers.new()
    for i, c in enumerate(uv): u.data[i].uv = c
    o = bpy.data.objects.new("p", me); S.collection.objects.link(o); me.materials.append(M[m]); return o

# ---------------------------------------------------------------- pièce
X0, X1, Y0, Y1, H = -2.42, 4.2, -9, 1.75, 4.75
plane("floor", [(X0-1,Y0,0),(X1+1,Y0,0),(X1+1,Y1,0),(X0-1,Y1,0)], [(0,0)]*4)
plane("wall", [(X0,Y1,0),(X1,Y1,0),(X1,Y1,H),(X0,Y1,H)], [(X0,0),(X1,0),(X1,H),(X0,H)])
plane("wall", [(X1,Y1,0),(X1,Y0,0),(X1,Y0,H),(X1,Y1,H)], [(0,0),(10,0),(10,H),(0,H)])
plane("coat", [(X0,Y0,H),(X0,Y1,H),(X1,Y1,H),(X1,Y0,H)], [(0,0)]*4)
plane("wall", [(X1,Y0,0),(X0,Y0,0),(X0,Y0,H),(X1,Y0,H)], [(0,0),(6,0),(6,H),(0,H)])
WZ0, WZ1, wins = 1.6, 4.1, [(-1.7,.7),(-5.0,-2.5)]
def lw(a, b, c, d): plane("wall", [(X0,a,c),(X0,b,c),(X0,b,d),(X0,a,d)], [(a,c),(b,c),(b,d),(a,d)])
lw(Y0,Y1,0,WZ0); lw(Y0,Y1,WZ1,H); lw(.7,Y1,WZ0,WZ1); lw(-2.5,-1.7,WZ0,WZ1); lw(Y0,-5.0,WZ0,WZ1)
for a, b in wins:
    for k in range(5): box("coat", .05, .035, WZ1-WZ0, X0, a+(b-a)*k/4, (WZ0+WZ1)/2)
    for k in range(6): box("coat", .05, b-a, .03, X0, (a+b)/2, WZ0+(WZ1-WZ0)*k/5)
    box("coat", .2, b-a+.1, .04, X0+.04, (a+b)/2, WZ0-.02)
box("coat", X1-X0, .03, .12, (X0+X1)/2, Y1-.015, .06)
for y in (-4.6, -2.7, -.8, 1.1):   # poutrelles
    box("coat", X1-X0, .12, .02, (X0+X1)/2, y, H-.32); box("coat", X1-X0, .02, .3, (X0+X1)/2, y, H-.16)
tube("zinc", [(X0,.4,H-.52),(X1,.4,H-.52)], .03, smooth=False); tube("zinc", [(X0,.52,H-.5),(X1,.52,H-.5)], .015, smooth=False)

# ---------------------------------------------------------------- tableau (le texte est posé par l'app)
BX, BW, BZ0, BZ1 = -.0, 3.1, 3.0, 4.18
box("slate", BW, .02, BZ1-BZ0, BX, Y1-.05, (BZ0+BZ1)/2)
for z in (BZ0, BZ1): box("coat", BW+.08, .05, .045, BX, Y1-.05, z)
for x in (-1, 1): box("coat", .045, .05, BZ1-BZ0, BX+x*(BW/2+.018), Y1-.05, (BZ0+BZ1)/2)

# ---------------------------------------------------------------- rig : baie du rack et baie de traction
RX = [-1.22, -.02, 1.62]; RH = 2.62
for x in RX:
    for y in (0, 1.1):
        box("coat", .075, .075, RH, x, y, RH/2, bev=.008); box("coat", .17, .17, .01, x, y, .005)
        if y == 0:
            for k in range(47): cyl("hole", .0125, .004, x, -.0372, .22+k*.05, "y", 20, .0004)
            for k in range(4, 24): text("white", str(k*2-6), .017, x-.026, -.0381, .22+(k*2-1)*.05, (math.pi/2,0,0), .0002)
        for (bx, by) in ((.06,.06),(-.06,.06),(.06,-.06),(-.06,-.06)): cyl("zinc", .009, .012, x+bx, y+by, .015, seg=6)
    box("coat", .075, 1.02, .075, x, .55, RH-.04, bev=.008); box("coat", .075, 1.02, .075, x, .55, .3, bev=.008)
for y in (0, 1.1):
    box("coat", 1.12, .075, .075, -.62, y, RH-.04, bev=.008)
    if y: box("coat", 1.56, .075, .075, .8, y, RH-.04, bev=.008)
box("coat", 1.12, .06, .12, -.62, 1.1, 1.2, bev=.006); 
tube("chrome", [(-.0,0,2.5),(1.6,0,2.5)], .0165, smooth=False)
for x in (.03, 1.57): box("coat", .02, .1, .14, x, 0, 2.5)
for x in RX[:2]:   # crochets et bras de sécurité
    box("coat", .092, .014, .2, x, -.046, 1.4); box("coat", .05, .12, .03, x, -.105, 1.315); box("coat", .05, .014, .1, x, -.165, 1.35); box("white", .052, .1, .008, x, -.1, 1.334, bev=.001)
    box("coat", .055, .62, .075, x, -.35, .82, bev=.006); box("white", .057, .6, .008, x, -.35, .861, bev=.001); box("coat", .092, .014, .18, x, -.046, .86)
for x in (.62, 1.06):   # anneaux
    for dy in (-.012, .012): box("strap", .032, .002, .86, x, dy, 2.1, bev=0)
    box("strap", .036, .05, .004, x, 0, 2.525); torus("wood", .102, .0145, x, 0, 1.575, (math.pi/2, 0, .25 if x < .8 else -.3)); box("zinc", .042, .012, .05, x, -.02, 1.95)

# ---------------------------------------------------------------- barre chargée selon la séance
LOAD = {"past": [("red", 25, .225, .066), ("red", 2.5, .095, .019)], "today": [("red", 25, .225, .066), ("yellow", 15, .225, .044)], "next": [("yellow", 15, .225, .044)]}[state]
place(-.62, -.1, 1.352)
cyl("chrome", .0143, 1.31, 0, 0, 0, "x")
for s in (-1, 1):
    cyl("chrome", .0375, .03, s*.67, 0, 0, "x"); cyl("chrome", .025, .415, s*.8925, 0, 0, "x")
    x = .686
    for (m, kg, r, w) in LOAD:
        pr = [(.0255,-w/2),(.052,-w/2),(.056,-w/2+.004),(.075,-w/2+.004)] if r > .2 else [(.0255,-w/2),(.03,-w/2)]
        pr += ([(.085,-w/2+w*.22),(r-.04,-w/2+w*.22),(r-.03,-w/2+.002),(r-.004,-w/2),(r,-w/2+.004)] if r > .2 else [(r-.004,-w/2),(r,-w/2+.004)])
        full = pr + [(a, -b) for a, b in reversed(pr)]
        lathe(m, full, s*(x+w/2), 0, 0, (0, math.pi/2, 0), 96)
        if r > .2:
            for side in (-1, 1):
                xx = s*(x+w/2)+side*(w/2-w*.22+.0006); lathe("zinc", [(.03,-.001),(.053,-.001),(.053,.001),(.03,.001)], s*(x+w/2)+side*(w/2+.0008), 0, 0, (0, math.pi/2, 0))
                for (zz, tx, sz) in ((.125, str(kg), .07), (-.125, "KG", .042)): text("white", tx, sz, xx, 0, zz, (math.pi/2, 0, side*math.pi/2))
        x += w + .001
    cyl("plastic", .043, .03, s*(x+.017), 0, 0, "x"); box("gold", .024, .02, .035, s*(x+.017), -.03, .035)
place()

# ---------------------------------------------------------------- rameur (axe local x, volant à gauche)
place(-.02, -1.72, 0, math.radians(-13))
box("alu", 1.42, .062, .1, .52, 0, .375, (0, math.radians(1.2), 0), .012); box("chrome", 1.36, .034, .01, .54, 0, .43, (0, math.radians(1.2), 0), .003)
box("plastic", .06, .11, .13, 1.24, 0, .36); box("coat", .05, .06, .34, 1.19, 0, .18); box("coat", .06, .5, .035, 1.19, 0, .03, bev=.01)
for s in (-1, 1): cyl("rubber", .03, .03, 1.19, s*.25, .03, "y")
FX, FZ = -.62, .42
lathe("plastic", [(.05,-.085),(.17,-.09),(.262,-.082),(.284,-.06),(.29,0),(.284,.06),(.262,.082),(.17,.09),(.05,.085)], FX, 0, FZ, (math.pi/2,0,0), 96)
for s in (-1, 1):   # grille du volant
    lathe("hole", [(.001,-.001),(.2,-.001),(.2,.001),(.001,.001)], FX, s*.0905, FZ, (math.pi/2,0,0))
    for k in range(9): torus("zinc" if k == 8 else "plastic", .04+k*.02, .0034, FX, s*.094, FZ, (math.pi/2,0,0))
    for k in range(12): a = k*math.pi/6; box("plastic", .17, .006, .007, FX+math.cos(a)*.115, s*.093, FZ+math.sin(a)*.115, (0, -a, 0), .001)
    cyl("plastic", .036, .014, FX, s*.095, FZ, "y")
    box("coat", .045, .03, .4, FX-.1, s*.1, .2, (0, math.radians(14), 0)); box("coat", .045, .03, .36, FX+.24, s*.1, .2, (0, math.radians(-14), 0))
    lathe("rubber", [(.02,-.013),(.045,-.013),(.045,.013),(.02,.013)], FX-.2, s*.12, .046, (math.pi/2,0,0))
box("coat", .05, .44, .035, FX-.15, 0, .03, bev=.01); box("coat", .05, .34, .035, FX+.28, 0, .03, bev=.01); box("plastic", .34, .1, .14, FX+.4, 0, .4, bev=.02)
T = math.radians(42); ux, uz = math.cos(T), -math.sin(T); nx, nz = math.sin(T), math.cos(T)   # le long du pied (vers le talon) et normale
def foot(m, w, d, h, along, up, y, bev): box(m, w, d, h, .03+ux*along+nx*up, y, .37+uz*along+nz*up, (0, T, 0), bev)
box("coat", .05, .34, .04, .03, 0, .35)
for s in (-1, 1):   # cale-pieds : pointes vers le volant, talons bas
    foot("plastic", .32, .12, .016, 0, 0, s*.115, .006); foot("plastic", .1, .11, .012, .1, .014, s*.115, .005); foot("plastic", .014, .11, .06, .155, .034, s*.115, .005)
    foot("strap", .035, .135, .004, -.045, .062, s*.115, .001)
    for e in (-1, 1): foot("strap", .035, .004, .06, -.045, .032, s*.115+e*.066, .001)
box("seat", .25, .32, .04, .72, 0, .5, bev=.018); box("plastic", .16, .1, .05, .72, 0, .455)
tube("alu", [(FX+.2,0,.6),(FX+.36,0,.86),(FX+.42,0,1.02)], .015); box("plastic", .035, .2, .16, FX+.44, 0, 1.07, (0, math.radians(-14), 0), .012); box("screen", .002, .13, .085, FX+.4595, 0, 1.08, (0, math.radians(-14), 0), .0005)
tube("zinc", [(FX+.26,0,.6),(-.14,0,.6)], .005, smooth=False); tube("rubber", [(-.1,-.24,.605),(-.12,-.1,.6),(-.12,.1,.6),(-.1,.24,.605)], .016); box("plastic", .05, .06, .035, -.13, 0, .6)
place()

# ---------------------------------------------------------------- tapis et rouleau
place(.24, -2.98, 0, math.radians(-10))
box("mat", 1.5, .6, .014, 0, 0, .007, bev=.005)
lathe("rubber", [(.045,-.17),(.07,-.17),(.074,-.165),(.074,.165),(.07,.17),(.045,.17)], .42, .02, .089, (math.pi/2, 0, .25))
lathe("gold", [(.04,-.171),(.046,-.171),(.046,.171),(.04,.171)], .42, .02, .089, (math.pi/2, 0, .25))
place()

# ---------------------------------------------------------------- vie de la salle, au fond
def kb(x, y, s, band):
    place(x, y, 0, random.uniform(-.5,.5)); lathe("iron", [(.066*s,0),(.092*s,.016*s),(.108*s,.06*s),(.108*s,.11*s),(.092*s,.155*s),(.062*s,.185*s),(.02*s,.198*s)], 0,0,0)
    tube("iron", [(-.05*s,0,.16*s),(-.062*s,0,.225*s),(-.035*s,0,.27*s),(.035*s,0,.27*s),(.062*s,0,.225*s),(.05*s,0,.16*s)], .0165*s); lathe(band, [(.1085*s,.075*s),(.1095*s,.077*s),(.1095*s,.093*s),(.1085*s,.095*s)], 0,0,0); place()
for i, (s, b) in enumerate([(.95,"gold"),(1.05,"white"),(1.15,"red"),(1.25,"gold")]): kb(.35+i*.31, 1.42, s, b)
def bumpers(x, y, n):
    place(x, y); box("coat", .1+n*.075, .34, .03, 0, 0, .05)
    for k in range(n): lathe("rubber", [(.03,-.03),(.19,-.024),(.2,-.03),(.222,-.03),(.225,-.026),(.225,.026),(.222,.03),(.2,.03),(.19,.024),(.03,.03)], -(n-1)*.0375+k*.075, 0, .285, (0,math.pi/2,0), 72)
    place()
bumpers(-.72, 1.45, 8); bumpers(2.35, 1.35, 6)
for i in range(4): lathe("rubber", [(max(.001,.175*math.sin(a)), -.175*math.cos(a)) for a in [math.pi*k/24 for k in range(25)]], 2.2+(i%2)*.4, 1.4, .8+(i//2)*.42)
for z in (.6, 1.02): box("coat", 1.0, .34, .03, 2.4, 1.4, z)
box("ply", .5, .6, .75, 2.75, -.7, .375, (0,0,.3), .006)
place(-2.05, .55); lathe("coat", [(.12,0),(.12,.015),(.02,.02),(.02,.68),(.16,.8),(.165,.8),(.03,.67)], 0, 0, 0); lathe("white", [(.001,.765),(.08,.77),(.13,.775)], 0,0,0); place()

if view.startswith("g_"):   # guide de posture : mannequin sur la barre, sans barre chargée, rameur ni tapis
    M["shirt"] = mat("t-shirt", (.3,.3,.31), .9); M["leg"] = mat("legging", (.02,.02,.022), .8); M["skin"] = mat("peau", (.5,.3,.2), .6)
    for o in list(S.objects):
        c = sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector()) / 8
        if c.y < -.055 and c.z < 2 and c.y > -4: bpy.data.objects.remove(o)
    for x in (.62, 1.06):
        for o in list(S.objects):
            c = sum((o.matrix_world @ Vector(v) for v in o.bound_box), Vector()) / 8
            if abs(c.x-x) < .06 and abs(c.y) < .06 and c.z > 1.3: bpy.data.objects.remove(o)
    BZ = 2.5; cx = .8; mu = view == "g_mu"
    ctb, dh, tb = view == "g_cb", view == "g_dh", view == "g_tb"
    sh, hip, ft, hand, by = (BZ+.55, BZ+.03, BZ-.9, .27, .13) if mu else (BZ+.17, BZ-.36, BZ-1.26, .33, .205) if ctb else (BZ-.52, BZ-1.04, BZ-1.94, .24, .02) if dh else (BZ-.5, BZ-.98, 0, .3, .34) if tb else (BZ-.13, BZ-.65, BZ-1.55, .32, .12)
    def limb(m, a, b, r0, r1):
        a, b = Vector(a), Vector(b); d = b-a; q = d.to_track_quat("Z","Y").to_euler(); lathe(m, [(r0*.6,-r0*.7),(r0,0),(r1,d.length),(r1*.6,d.length+r1*.7)], *a, rot=q)
    lathe("shirt", [(.05,-.03),(.155,0),(.15,.18),(.165,.33),(.19,.47),(.1,.55),(.05,.57)], cx, by, hip) ; 
    lathe("skin", [(.05,0),(.05,.08),(.075,.12),(.09,.2),(.075,.29),(.02,.32)], cx, by, sh+.02)
    for s in (-1,1):
        ex, ez, ey = (cx+s*.25, (sh+BZ)/2, .06) if mu else (cx+s*.36, BZ-.2, .27) if ctb else (cx+s*.22, BZ-.27, .01) if dh else (cx+s*.27, BZ-.26, .17) if tb else (cx+s*.34, BZ-.32, .1)
        limb("shirt", (cx+s*.18,by,sh-.03), (ex,ey,ez), .06, .05); limb("skin", (ex,ey,ez), (cx+s*hand,0,BZ), .042, .03); lathe("skin", [(.02,-.05),(.04,-.03),(.04,.03),(.02,.05)], cx+s*hand, 0, BZ, (0,math.pi/2,0))
        if tb:
            limb("leg", (cx+s*.08,by-.02,hip+.04), (cx+s*.08,by-.42,hip+.44), .09, .06); limb("leg", (cx+s*.08,by-.42,hip+.44), (cx+s*.07,-.09,BZ-.1), .06, .038); limb("rubber", (cx+s*.07,-.1,BZ-.09), (cx+s*.07,-.03,BZ+.06), .045, .035); continue
        limb("leg", (cx+s*.08,by,hip+.02), (cx+s*.065,by,(hip+ft)/2), .09, .06); limb("leg", (cx+s*.065,by,(hip+ft)/2), (cx+s*.055,by,ft+.08), .06, .038); limb("rubber", (cx+s*.055,by+.03,ft+.07), (cx+s*.06,by-.1,ft-.03), .045, .035)
# ---------------------------------------------------------------- lumière
def area(loc, look, w, h, power, col, spread=180):
    d = bpy.data.lights.new("a", "AREA"); d.shape = "RECTANGLE"; d.size = w; d.size_y = h; d.energy = power; d.color = col; d.spread = math.radians(spread)
    o = bpy.data.objects.new("a", d); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat("-Z","Y").to_euler(); o.visible_camera = False; return o
def spot(loc, look, power, col, deg=48, blend=.7, r=.08):
    d = bpy.data.lights.new("s", "SPOT"); d.energy = power; d.color = col; d.spot_size = math.radians(deg); d.spot_blend = blend; d.shadow_soft_size = r
    o = bpy.data.objects.new("s", d); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat("-Z","Y").to_euler()
WARM, COOL = (1,.76,.5), (.5,.68,1)
L = dict(past=dict(sun=None, sky=((.16,.27,.55), 60), amb=.012, fill=22, on=("rack","rig")),
         today=dict(sun=((1,.86,.68), 7.5, (1,.42,-.8)), sky=((.8,.9,1), 230), amb=.035, fill=40, on=("rack","rig","rower")),
         next=dict(sun=((1,.45,.2), 7, (1,.1,-.72)), sky=((.62,.55,.85), 130), amb=.025, fill=32, on=("rack","rower")))[state]
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (*L["sky"][0], 1); w.node_tree.nodes["Background"].inputs[1].default_value = L["amb"]*8
for a, b in wins: area((X0-.25,(a+b)/2,(WZ0+WZ1)/2), (3,(a+b)/2-.3,.8), 2.4, 2.4, L["sky"][1], L["sky"][0])
if L["sun"]:
    c, e, dr = L["sun"]; d = bpy.data.lights.new("sun","SUN"); d.energy = e; d.color = c; d.angle = .012
    o = bpy.data.objects.new("sun", d); S.collection.objects.link(o); o.rotation_euler = Vector(dr).to_track_quat("-Z","Y").to_euler()
area((.6,-6.5,4.4), (0,0,1), 3, 1, L["fill"], (1,.9,.8))
P = {"rack": [((-.62,-1.9,4.35),(-.62,-.05,1.2),950,44)], "rig": [((.95,-1.7,4.35),(.85,0,1.9),700,40)], "rower": [((.35,-2.9,4.35),(.1,-1.75,.3),800,42)]}
for k, ls in P.items():
    if k in L["on"]:
        for (lo, lk, pw, dg) in ls: spot(lo, lk, pw, WARM, dg)
for x in (-1.0, 1.0): spot((BX+x, Y1-1.0, 4.45), (BX+x*.8, Y1, 3.45), 26, WARM, 80, 1)
M["tubeon"] = mat("tube", emit=((1,.8,.56), 9)); M["tubeoff"] = mat("tube off", (.2,.2,.2), .4)
box("tubeon", X1-X0-1, .03, .02, .9, 1.62, 2.86, bev=.002)      # réglette sous le tableau : lèche le mur et dessine le rig

# ---------------------------------------------------------------- caméras
cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); S.collection.objects.link(co); S.camera = co
cam.sensor_fit = "HORIZONTAL"; cam.sensor_width = 36
R = S.render
if view.startswith("g_"):
    pos, tgt = ((2.75,-3.9,1.75), (.8,-.05,1.72)) if view == "g_tb" else ((-1.5,-5.0,1.75), (.8,0,1.62 if view == "g_dh" else 1.78)); co.location = pos; co.rotation_euler = (Vector(tgt)-Vector(pos)).to_track_quat("-Z","Y").to_euler(); cam.lens = 50; R.resolution_x = R.resolution_y = 1024
elif view == "wide":   # vue frontale stricte (décentrement) : le mur reste parallèle à l'écran, l'app peut écrire sur le tableau
    co.location = (0,-7,1.9); co.rotation_euler = (math.pi/2,0,0); cam.lens = 36*7/4.5; R.resolution_x, R.resolution_y = 1120, 1800
    hh = 4.5*1800/1120; cam.shift_y = ((-2.3+hh/2)-1.9)/4.5
else:
    pos, tgt, lens, f = {"rack": ((-2.12,-2.05,1.66),(-.86,-.1,1.3),34,3.2), "rower": ((1.62,-3.3,1.02),(-.02,-1.72,.46),37,4), "rig": ((.12,-2.75,1.3),(.84,0,1.92),34,4)}[view]
    co.location = pos; co.rotation_euler = (Vector(tgt)-Vector(pos)).to_track_quat("-Z","Y").to_euler(); cam.lens = lens
    cam.dof.use_dof = True; cam.dof.aperture_fstop = f; cam.dof.focus_distance = (Vector(tgt)-Vector(pos)).length - (.45 if view == "rack" else 0); R.resolution_x, R.resolution_y = 1000, 940
R.resolution_percentage = scale; R.engine = "CYCLES"; C = S.cycles; C.device = "CPU"; C.samples = spp; C.use_adaptive_sampling = True; C.adaptive_threshold = .02
C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"; C.max_bounces = 7; C.diffuse_bounces = 4; C.glossy_bounces = 4; C.sample_clamp_indirect = 4; C.caustics_reflective = False
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = {"past": .95, "today": .35, "next": .55}[state]
R.image_settings.file_format = "PNG"; R.filepath = out
bpy.ops.render.render(write_still=True)
