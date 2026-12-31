"""Salle préparée pour chaque séance de la semaine 6 (barre au rack ou au sol, rameur ou vélo, wall ball, haltères).
python seance6.py <today|past> <vue: wide|rack|rower|rig|sol|velo> <séance 1-4> <kg> <sortie.png> [echelle] [echantillons]"""
import sys, os
state, view, SE, KGB, OUT = sys.argv[1:6]; SE = int(SE); KGB = float(KGB)
SC = int(sys.argv[6]) if len(sys.argv) > 6 else 100; SP = int(sys.argv[7]) if len(sys.argv) > 7 else 44
src = open(os.path.dirname(os.path.abspath(__file__)) + "/gym.py").read()
_a, _b, _m, _c = (src.index("# ---------------------------------------------------------------- " + k) for k in ("barre chargée", "rameur", "tapis", "lumière"))
_d = src.index("bpy.ops.render.render(write_still=True)")
bar = src[_a:_b]; DISC = bar[bar.index("        pr = [(.0255"):bar.index("        x += w + .001")]
sys.argv = ["gym.py", state, view, "x", str(SC), str(SP)]
exec(src[:_a])
M["blue"] = mat("20 kg", (.02,.075,.32), .55, bump=.2, nscale=400, var=.1); M["green"] = mat("10 kg", (.025,.2,.07), .55, bump=.2, nscale=400, var=.1); M["grey"] = mat("1,25 kg", (.3,.3,.31), .5)
KG = {25: ("red",.225,.066), 20: ("blue",.225,.054), 15: ("yellow",.225,.044), 10: ("green",.225,.032), 5: ("white",.115,.026), 2.5: ("red",.095,.019), 1.25: ("grey",.08,.014)}
SOL = SE in (2, 4)
place(*((0, -1.5, .226, .07) if SOL else (-.62, -.1, 1.352)))
cyl("chrome", .0143, 1.31, 0, 0, 0, "x")
for s in (-1, 1):
    cyl("chrome", .0375, .03, s*.67, 0, 0, "x"); cyl("chrome", .025, .415, s*.8925, 0, 0, "x"); x = .686; rest = (KGB-20)/2
    for kg in KG:
        while rest + 1e-9 >= kg:
            rest -= kg; mm, r, w = KG[kg]; exec("if 1:\n" + DISC, globals(), dict(m=mm, kg=kg, r=r, w=w, s=s, x=x)); x += w + .001
    cyl("plastic", .043, .03, s*(x+.017), 0, 0, "x")
place()
if SE in (1, 3): exec(src[_b:_m])
def db(x, y, rz):
    place(x, y, .068, rz); cyl("chrome", .016, .14, 0, 0, 0, "x")
    for s in (-1, 1): lathe("rubber", [(.055,-.055),(.075,-.045),(.075,.045),(.055,.055)], s*.115, 0, 0, (0, math.pi/2, 0), 6); cyl("zinc", .03, .004, s*.171, 0, 0, "x")
    place()
if SE == 1: place(-1.42, -1.1); lathe("rubber", [(max(.001,.175*math.sin(t)), -.175*math.cos(t)) for t in [math.pi*k/32 for k in range(33)]], 0, 0, .175); torus("gold", .1755, .003, 0, 0, .175, (.5,.3,0)); place()
if SE == 3: db(1.02, -2.62, .25); db(1.1, -2.42, .15)
if SE == 4:
    db(-1.12, -2.35, .3)
    place(.98, -.78, 0, math.radians(-8))       # vélo, de profil, volant à gauche
    FX, FZ = -.4, .36
    lathe("plastic", [(.05,-.075),(.17,-.08),(.25,-.072),(.27,-.05),(.275,0),(.27,.05),(.25,.072),(.17,.08),(.05,.075)], FX, 0, FZ, (math.pi/2,0,0), 96)
    for s in (-1, 1):
        lathe("hole", [(.001,-.001),(.19,-.001),(.19,.001),(.001,.001)], FX, s*.0805, FZ, (math.pi/2,0,0))
        for k in range(8): torus("zinc" if k == 7 else "plastic", .05+k*.02, .0034, FX, s*.084, FZ, (math.pi/2,0,0))
        for k in range(12): t = k*math.pi/6; box("plastic", .16, .006, .007, FX+math.cos(t)*.11, s*.083, FZ+math.sin(t)*.11, (0, -t, 0), .001)
        box("plastic", .17, .02, .028, .09-s*.05, s*.1, .32-s*.055, (0, math.radians(48), 0), .005); box("rubber", .1, .09, .022, .09-s*.11, s*.155, .32-s*.115, bev=.006)
    box("coat", .06, .5, .04, -.5, 0, .03, bev=.012); box("coat", .06, .5, .04, .5, 0, .03, bev=.012)
    tube("alu", [(-.5,0,.07),(-.2,0,.13),(.5,0,.07)], .032); lathe("plastic", [(.02,-.05),(.11,-.05),(.115,0),(.11,.05),(.02,.05)], .09, 0, .32, (math.pi/2,0,0))
    tube("alu", [(.09,0,.14),(.09,0,.32),(.24,0,.66)], .034, smooth=False); tube("chrome", [(.22,0,.62),(.33,0,.9)], .02, smooth=False); tube("alu", [(.17,0,.5),(-.18,0,.6)], .03, smooth=False)
    tube("alu", [(-.1,0,.2),(-.18,0,.6),(-.24,0,.84)], .032, smooth=False); tube("chrome", [(-.22,0,.78),(-.28,0,1.02)], .02, smooth=False)
    box("seat", .26, .15, .05, .33, 0, .925, (0, math.radians(-3), 0), .022); box("seat", .13, .07, .04, .18, 0, .92, bev=.018)
    tube("rubber", [(-.5,-.2,1.03),(-.4,-.22,1.05),(-.28,-.2,1.03),(-.28,.2,1.03),(-.4,.22,1.05),(-.5,.2,1.03)], .016)
    box("plastic", .03, .2, .15, -.36, 0, 1.13, (0, math.radians(-24), 0), .012); box("screen", .002, .13, .085, -.343, 0, 1.135, (0, math.radians(-24), 0), .0005); place()
tail = src[_m:_d].replace('on=("rack","rig")', 'on=("rack","rig","rower")')
tail = tail.replace('"rig": ((.12,-2.75,1.3)', '"sol": ((-1.75,-3.05,1.0),(-.5,-1.45,.3),33,5), "velo": ((-.35,-2.75,1.25),(.95,-.8,.62),37,4), "rig": ((.12,-2.75,1.3)')
exec(tail)
R.filepath = OUT; bpy.ops.render.render(write_still=True)
