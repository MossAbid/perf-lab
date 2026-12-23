/* ======================= PERF LAB — SALLE : LA PIÈCE =======================
   Murs, sol, fenêtre, éclairage et équipement. Tout est modélisé en code ; la géométrie
   statique est fusionnée par matière (peu d'appels de dessin).
   Repère : le plateau est à l'origine, le mur du fond en z = -3,6, la fenêtre sur le mur gauche.
   ========================================================================== */
import * as T from "./vendor/three.module.min.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";
import { canvas, colorTex, liveTex, softDisc, rng as rngLite } from "./textures.js";

const FONT = '"Zen Kaku Gothic New",system-ui,sans-serif';
export const STATIONS = {
  platform: { pos: [0, .04, 0], cam: { az: .62, pol: 1.2, r: 4.5, ty: 1.15 } },
  rig: { pos: [0, 0, -1.75], cam: { az: .78, pol: 1.32, r: 5.0, ty: 1.65 } },
  mat: { pos: [2.3, .025, .1], cam: { az: 1.15, pol: 1.0, r: 3.9, ty: .3 } },
  wall: { pos: [0, .04, -.9075], rot: Math.PI, cam: { az: 1.22, pol: 1.44, r: 5.0, ty: 1.6 } },   // wall ball : sur le plateau, face à la cible du rig
  bowl: { pos: [-2.2, 0, -.6], cam: { az: -.25, pol: 1.02, r: 1.5, ty: .84 } },
  board: { pos: [-1.9, 0, -3.5], cam: { az: .12, pol: 1.38, r: 2.6, ty: 1.55 } }
};
export const ROOM = { x0: -5, x1: 5.5, z0: -3.6, z1: 4.5, h: 4.2 };
/* fenêtre (mur gauche) et direction du soleil */
const WIN = { z0: -.9, z1: 2.1, y0: 1.35, y1: 3.25 }, SUN = new T.Vector3(1, -.75, -.25).normalize();
export const BEAM = { o: [ROOM.x0 + .02, WIN.y0, WIN.z0], u: [0, 0, WIN.z1 - WIN.z0], v: [0, WIN.y1 - WIN.y0, 0], d: [SUN.x, SUN.y, SUN.z] };

/* ---------- géométrie : raccourcis et fusion par matière ---------- */
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const cyl = (r, h, seg, r2) => new T.CylinderGeometry(r2 == null ? r : r2, r, h, seg || 20);
const sph = (r, a, b) => new T.SphereGeometry(r, a || 24, b || 16);
const torus = (R, r, arc, a, b) => new T.TorusGeometry(R, r, a || 10, b || 32, arc || Math.PI * 2);
const lathe = (pts, seg) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg || 32);
const tube = (pts, r, seg) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2]))), seg || 24, r, 10, false);
function rbox(w, h, d, r) {   // boîte aux arêtes arrondies
  const g = new T.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, n = g.attributes.normal, hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, a = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); c.set(Math.max(-hx, Math.min(hx, a.x)), Math.max(-hy, Math.min(hy, a.y)), Math.max(-hz, Math.min(hz, a.z)));
    a.sub(c); if (a.lengthSq() < 1e-12) a.fromBufferAttribute(n, i); a.normalize(); n.setXYZ(i, a.x, a.y, a.z); p.setXYZ(i, c.x + a.x * r, c.y + a.y * r, c.z + a.z * r); }
  return g;
}
class Batch {
  constructor() { this.map = new Map(); this.base = new T.Matrix4(); }
  place(x, y, z, ry) { this.base.makeRotationY(ry || 0).setPosition(x, y, z); return this; }
  add(mat, geo, x, y, z, rx, ry, rz) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)).setPosition(x || 0, y || 0, z || 0).premultiply(this.base);
    geo.applyMatrix4(m); if (!this.map.has(mat)) this.map.set(mat, []); this.map.get(mat).push(geo); return this;
  }
  build(parent, cast) {
    const out = [];
    this.map.forEach((list, mat) => { const g = mergeGeometries(list, false); list.forEach(x => x.dispose()); const me = new T.Mesh(g, mat); me.castShadow = cast !== false; me.receiveShadow = true; parent.add(me); out.push(me); });
    this.map.clear(); return out;
  }
}
const scaleUV = (g, su, sv) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; };

export function createRoom(maps, plates, opts) {
  const group = new T.Group(), disposables = [], std = (o) => { const m = new T.MeshStandardMaterial(o); disposables.push(m); return m; };
  const M = {
    floor: std({ map: maps.rubber.map, normalMap: maps.rubber.normalMap, roughnessMap: maps.rubber.roughnessMap, roughness: .92, normalScale: new T.Vector2(.7, .7) }),
    wood: (() => { const m = new T.MeshPhysicalMaterial({ map: maps.wood.map, normalMap: maps.wood.normalMap, roughnessMap: maps.wood.roughnessMap, roughness: .78, clearcoat: .45, clearcoatRoughness: .32, normalScale: new T.Vector2(.5, .5) }); disposables.push(m); return m; })(),
    rubber: std({ color: 0x1c1e21, roughness: .88, normalMap: maps.grain.normalMap, normalScale: new T.Vector2(.5, .5) }),
    iron: std({ color: 0x1a1b1d, roughness: .62, metalness: .35, normalMap: maps.grain.normalMap, normalScale: new T.Vector2(.35, .35) }),
    coat: std({ color: 0x22262a, roughness: .48, metalness: .55 }),
    steel: std({ color: 0xc3c9ce, roughness: 1, metalness: 1, roughnessMap: maps.steel.roughnessMap }),
    chrome: std({ color: 0xe2e5e8, roughness: .14, metalness: 1 }),
    vinyl: std({ color: 0x15171a, roughness: .5, normalMap: maps.grain.normalMap, normalScale: new T.Vector2(.6, .6) }),
    matBlue: std({ color: 0x2d4558, roughness: .78, normalMap: maps.grain.normalMap, normalScale: new T.Vector2(.8, .8) }),
    wallUp: std({ color: 0xcfcbc2, roughness: .9, normalMap: maps.wall.normalMap, normalScale: new T.Vector2(.9, .9) }),
    wallLow: std({ color: 0x3a4249, roughness: .82, normalMap: maps.wall.normalMap, normalScale: new T.Vector2(.9, .9) }),
    ceil: std({ color: 0x2a2d30, roughness: .95 }),
    concrete: std({ color: 0x9a9c9e, normalMap: maps.concrete.normalMap, roughness: .9, normalScale: new T.Vector2(.6, .6) }),
    ringWood: std({ color: 0xc9a06a, roughness: .55 }),
    white: std({ color: 0xeceae4, roughness: .5 }),
    chalk: std({ color: 0xf6f5f1, roughness: 1 }),
    red: std({ color: 0xb8382c, roughness: .55 }), blue: std({ color: 0x1f5db8, roughness: .55 }), yellow: std({ color: 0xe3b325, roughness: .55 }), green: std({ color: 0x27804f, roughness: .55 }),
    strap: std({ color: 0x2b2e31, roughness: .9 }),
    lamp: std({ color: 0x111111, emissive: 0xfff0d8, emissiveIntensity: 2.2, roughness: .6 }),
    screen: std({ color: 0x0b0d0f, emissive: 0x2c6e8a, emissiveIntensity: .7, roughness: .3 })
  };
  const b = new Batch(), nb = new Batch();   // nb : ne projette pas d'ombre (murs, plafond, sol)
  const R = ROOM, W = R.x1 - R.x0, D = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;

  /* ----- sol, murs, plafond ----- */
  nb.add(M.floor, scaleUV(new T.PlaneGeometry(W, D), W / 2, D / 2), cx, 0, cz, -Math.PI / 2);
  const wall = (mat, w, h, x, y, z, ry) => nb.add(mat, scaleUV(new T.PlaneGeometry(w, h), w / 1.6, h / 1.6), x, y, z, 0, ry);
  const LOW = 1.15;
  [[W, cx, R.z0, 0], [W, cx, R.z1, Math.PI], [D, R.x1, cz, -Math.PI / 2]].forEach(([w, x, z, ry]) => { wall(M.wallLow, w, LOW, x, LOW / 2, z, ry); wall(M.wallUp, w, R.h - LOW, x, (R.h + LOW) / 2, z, ry); });
  /* mur gauche, percé de la fenêtre */
  const lw = (z0, z1, y0, y1) => { if (z1 - z0 < .01 || y1 - y0 < .01) return; const seg = (a, c, m) => wall(m, z1 - z0, c - a, R.x0, (a + c) / 2, (z0 + z1) / 2, Math.PI / 2);
    if (y0 < LOW) { seg(y0, Math.min(LOW, y1), M.wallLow); if (y1 > LOW) seg(LOW, y1, M.wallUp); } else seg(y0, y1, M.wallUp); };
  lw(R.z0, WIN.z0, 0, R.h); lw(WIN.z1, R.z1, 0, R.h); lw(WIN.z0, WIN.z1, 0, WIN.y0); lw(WIN.z0, WIN.z1, WIN.y1, R.h);
  nb.add(M.ceil, new T.PlaneGeometry(W, D), cx, R.h, cz, Math.PI / 2);
  for (let i = 0; i < 4; i++) nb.add(M.coat, box(W, .22, .14), cx, R.h - .11, R.z0 + 1.2 + i * 2.0);
  nb.add(M.steel, cyl(.19, W - .6, 24), cx, R.h - .52, R.z0 + .75, 0, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) nb.add(M.coat, torus(.195, .012), R.x0 + 1.2 + i * 2, R.h - .52, R.z0 + .75, 0, Math.PI / 2);
  /* fenêtre : cadre, croisillons, tablette */
  {
    const zc = (WIN.z0 + WIN.z1) / 2, yc = (WIN.y0 + WIN.y1) / 2, ww = WIN.z1 - WIN.z0, wh = WIN.y1 - WIN.y0, x = R.x0 + .02;
    nb.add(M.coat, box(.08, .06, ww + .12), x, WIN.y0 - .03, zc).add(M.coat, box(.08, .06, ww + .12), x, WIN.y1 + .03, zc)
      .add(M.coat, box(.08, wh, .06), x, yc, WIN.z0 - .03).add(M.coat, box(.08, wh, .06), x, yc, WIN.z1 + .03);
    for (let i = 1; i < 4; i++) nb.add(M.coat, box(.04, wh, .035), x, yc, WIN.z0 + i * ww / 4);
    nb.add(M.coat, box(.04, .035, ww), x, yc, zc).add(M.concrete, box(.22, .05, ww + .2), R.x0 + .11, WIN.y0 - .085, zc);
  }
  /* lampes suspendues */
  [[0, .7], [.5, -1.6], [2.4, .3], [-2.6, -2.2], [3.8, -1.2], [3.6, 2.6], [-2.2, 2.9]].forEach(([x, z]) => {
    nb.add(M.coat, cyl(.006, .75, 6), x, R.h - .375, z).add(M.coat, lathe([[.03, .16], [.05, .13], [.2, 0], [.21, 0], [.06, .145], [.03, .17]], 28), x, R.h - .91, z)
      .add(M.lamp, cyl(.05, .02, 16), x, R.h - .80, z);
  });

  /* ----- plateau d'haltérophilie ----- */
  b.place(0, 0, 0);
  b.add(M.rubber, rbox(.75, .04, 2.6, .006), -.925, .02, 0).add(M.rubber, rbox(.75, .04, 2.6, .006), .925, .02, 0);
  b.add(M.wood, scaleUV(box(1.1, .04, 2.6), 1, 2.4), 0, .0205, 0);
  [[-1.31, 0, .02, 2.64], [1.31, 0, .02, 2.64]].forEach(([x, z, w, d]) => b.add(M.steel, box(w, .042, d), x, .021, z));
  [[0, -1.31], [0, 1.31]].forEach(([x, z]) => b.add(M.steel, box(2.64, .042, .02), x, .021, z));

  /* ----- rig : deux travées, barre de traction, anneaux ----- */
  b.place(0, 0, -1.75);
  [-.82, .82, 2.3].forEach(x => [0, -1.0].forEach(z => { b.add(M.coat, box(.075, 2.72, .075), x, 1.36, z).add(M.coat, box(.2, .012, .2), x, .006, z); }));
  [-.82, .82, 2.3].forEach(x => b.add(M.coat, box(.075, .075, 1.0), x, 2.6825, -.5));
  [0, -1.0].forEach(z => b.add(M.coat, box(3.2, .075, .075), .74, 2.6825, z));
  b.add(M.chrome, cyl(.016, 1.6, 20), 0, 2.35, 0, 0, 0, Math.PI / 2).add(M.chrome, cyl(.016, 1.44, 20), 1.56, 2.35, 0, 0, 0, Math.PI / 2);
  [-.8, .8].forEach(x => b.add(M.coat, box(.03, .12, .09), x, 2.35, 0));
  [.84, 2.28].forEach(x => b.add(M.coat, box(.03, .12, .09), x, 2.35, 0));
  /* cible de wall ball : disque à 3,05 m sur un mât, devant la traverse */
  b.add(M.coat, box(.05, .64, .03), 0, 2.97, .0525).add(M.rubber, cyl(.23, .025, 40), 0, 3.05, .08, Math.PI / 2).add(M.steel, torus(.2, .006, 0, 8, 48), 0, 3.05, .093);
  [1.33, 1.83].forEach(x => {   // anneaux
    b.add(M.strap, box(.036, .82, .004), x, 2.26, .02).add(M.strap, box(.036, .82, .004), x, 2.26, -.02).add(M.steel, box(.05, .06, .02), x, 2.15, .026)
      .add(M.ringWood, torus(.105, .016, 0, 12, 40), x, 1.75, 0, 0, Math.PI / 2);
  });

  /* ----- tapis ----- */
  b.place(2.3, 0, .1).add(M.matBlue, rbox(.78, .025, 2.15, .01), 0, .0125, 0);

  /* ----- socle du bol : une plyo box en contreplaqué de bouleau (75 cm), un disque de caoutchouc sous le bol ----- */
  {
    const r = rngLite(77), grain = (g, w, h, n) => { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, len = 60 + r() * 300; g.strokeStyle = `rgba(${r() > .5 ? "112,78,38" : "255,242,214"},${.04 + r() * .09})`; g.lineWidth = .6 + r() * 1.6;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + r() * 8 - 4, y + len * .3, x + r() * 8 - 4, y + len * .6, x + r() * 6 - 3, y + len); g.stroke(); } };
    const plyT = colorTex(canvas(512, 512, (g, w, h) => { g.fillStyle = "#c2a26e"; g.fillRect(0, 0, w, h); grain(g, w, h, 900); }));
    /* habillage d'un côté : chants des panneaux assemblés en queues droites, poignée découpée, hauteur au pochoir */
    const sideT = colorTex(canvas(512, 640, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const edge = (x, y, ww, hh) => { g.fillStyle = "#b08d5c"; g.fillRect(x, y, ww, hh); g.fillStyle = "rgba(70,44,18,.5)"; for (let k = 1; k < 5; k++) g.fillRect(x + ww * k / 5 - .75, y, 1.5, hh); g.strokeStyle = "rgba(50,30,10,.55)"; g.lineWidth = 1.5; g.strokeRect(x, y, ww, hh); };
      for (let k = 0; k < 8; k += 2) { edge(0, k * h / 8, 15, h / 8); edge(w - 15, (k + 1) * h / 8, 15, h / 8); }
      const hx = w / 2 - 78, hy = 118, grd = g.createLinearGradient(0, hy, 0, hy + 50); grd.addColorStop(0, "#0d0b09"); grd.addColorStop(1, "#3a2c1c");
      g.fillStyle = grd; g.beginPath(); g.roundRect(hx, hy, 156, 50, 25); g.fill(); g.strokeStyle = "rgba(255,240,210,.5)"; g.lineWidth = 3; g.beginPath(); g.roundRect(hx - 2, hy - 2, 160, 54, 27); g.stroke();
      g.fillStyle = "rgba(28,24,20,.86)"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.font = "700 150px " + FONT; g.fillText("75", w / 2, 400);
      g.font = "700 30px " + FONT; try { g.letterSpacing = "8px"; } catch (e) { } g.fillText("MOSS LAB", w / 2 + 4, 452);
      g.fillStyle = "rgba(28,24,20,.18)"; for (let i = 0; i < 900; i++) g.clearRect(r() * w, 250 + r() * 220, 2, 2);   // pochoir usé
    }));
    const ply = new T.MeshPhysicalMaterial({ map: plyT, roughness: .62, clearcoat: .25, clearcoatRoughness: .5 }), side = std({ map: sideT, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 });
    disposables.push(ply, plyT, sideT);
    b.place(-2.2, 0, -.6, .22).add(ply, rbox(.5, .75, .6, .006), 0, .375, 0).add(M.rubber, cyl(.2, .012, 48), 0, .756, 0);
    nb.place(-2.2, 0, -.6, .22).add(side, new T.PlaneGeometry(.5, .75), 0, .375, .3012).add(side, new T.PlaneGeometry(.5, .75), 0, .375, -.3012, 0, Math.PI)
      .add(side, new T.PlaneGeometry(.6, .75), .2512, .375, 0, 0, Math.PI / 2).add(side, new T.PlaneGeometry(.6, .75), -.2512, .375, 0, 0, -Math.PI / 2);
  }

  /* ----- rack à squat, J-hooks, barre en attente ----- */
  b.place(-4.05, 0, -2.5, Math.PI / 2);
  [-.6, .6].forEach(x => {
    [0, -1.1].forEach(z => b.add(M.coat, box(.075, 2.3, .075), x, 1.15, z));
    b.add(M.coat, box(.075, .075, 1.3), x, .0375, -.55).add(M.coat, box(.075, .075, 1.1), x, 2.2625, -.55).add(M.chrome, box(.05, .05, 1.1), x, .92, -.55);
    b.add(M.coat, box(.095, .17, .012), x, 1.42, .044).add(M.coat, box(.045, .03, .11), x, 1.375, .1).add(M.coat, box(.045, .075, .014), x, 1.40, .152).add(M.white, box(.047, .008, .09), x, 1.394, .1);
    [.45, .85].forEach(y => b.add(M.chrome, cyl(.024, .24, 16), x + Math.sign(x) * .15, y, -1.1, 0, 0, Math.PI / 2));
  });
  b.add(M.coat, box(1.2, .075, .075), 0, .0375, -1.1).add(M.coat, box(1.2, .075, .075), 0, 2.2625, -1.1).add(M.chrome, cyl(.016, 1.2, 20), 0, 2.2, 0, 0, 0, Math.PI / 2);
  b.add(M.chrome, cyl(.014, 1.31, 20), 0, 1.428, .1, 0, 0, Math.PI / 2);
  [-1, 1].forEach(s => b.add(M.chrome, cyl(.025, .415, 24), s * .89, 1.428, .1, 0, 0, Math.PI / 2).add(M.chrome, cyl(.036, .028, 24), s * .669, 1.428, .1, 0, 0, Math.PI / 2));

  /* ----- banc ----- */
  b.place(-2.95, 0, -2.35, .25);
  b.add(M.vinyl, rbox(.30, .07, 1.22, .022), 0, .425, 0).add(M.coat, box(.06, .06, 1.08), 0, .36, 0).add(M.coat, box(.06, .34, .06), 0, .19, .47).add(M.coat, box(.52, .04, .07), 0, .02, .5)
    .add(M.coat, box(.06, .34, .06), 0, .19, -.44).add(M.coat, box(.34, .04, .07), 0, .02, -.46).add(M.rubber, cyl(.035, .03, 16), -.22, .035, .56, 0, 0, Math.PI / 2).add(M.rubber, cyl(.035, .03, 16), .22, .035, .56, 0, 0, Math.PI / 2);

  /* ----- rangée d'haltères ----- */
  b.place(-4.55, 0, 3.2, Math.PI / 2);
  [-.98, .98].forEach(x => b.add(M.coat, box(.05, .86, .05), x, .43, -.14).add(M.coat, box(.05, .05, .62), x, .025, 0).add(M.coat, box(.05, .05, .36), x, .33, .03).add(M.coat, box(.05, .05, .32), x, .70, -.02));
  [[.35, .03, .36], [.72, -.02, .32]].forEach(([y, z, d], tier) => {
    b.add(M.coat, box(1.96, .03, d), 0, y, z).add(M.coat, box(1.96, .05, .015), 0, y + .025, z + d / 2);
    for (let i = 0; i < 10; i++) {
      const pairI = Math.floor(i / 2), r = tier ? .036 + pairI * .0035 : .056 + pairI * .0045, hl = r * 1.25, hd = .125, x = -.83 + i * .184, yy = y + .015 + r * .866;
      b.add(M.rubber, cyl(r, hl, 6), x, yy, z + (hd + hl) / 2, Math.PI / 2, 0, 0).add(M.rubber, cyl(r, hl, 6), x, yy, z - (hd + hl) / 2, Math.PI / 2, 0, 0).add(M.chrome, cyl(.0145, hd + .01, 12), x, yy, z, Math.PI / 2, 0, 0);
    }
  });

  /* ----- kettlebells ----- */
  [[3.2, -3.05, .8, M.blue], [3.62, -3.05, .92, M.yellow], [4.08, -3.05, 1.04, M.green], [4.58, -3.05, 1.16, M.red]].forEach(([x, z, s, band]) => {
    b.place(x, 0, z, .3);
    b.add(M.iron, lathe([[0, 0], [.066 * s, 0], [.092 * s, .016 * s], [.108 * s, .06 * s], [.108 * s, .11 * s], [.092 * s, .155 * s], [.062 * s, .185 * s], [.04 * s, .195 * s], [0, .198 * s]], 28), 0, 0, 0)
      .add(M.iron, torus(.058 * s, .0165 * s, Math.PI, 10, 24), 0, .225 * s, 0)
      .add(M.iron, cyl(.0165 * s, .05 * s, 12), -.058 * s, .205 * s, 0).add(M.iron, cyl(.0165 * s, .05 * s, 12), .058 * s, .205 * s, 0)
      .add(band, cyl(.0185 * s, .014 * s, 12), -.058 * s, .19 * s, 0).add(band, cyl(.0185 * s, .014 * s, 12), .058 * s, .19 * s, 0);
  });

  /* ----- rameur ----- */
  b.place(4.7, 0, 3.05);
  b.add(M.steel, box(.085, .05, 1.42), 0, .355, -.1).add(M.coat, box(.05, .33, .05), 0, .165, -.78).add(M.coat, box(.42, .035, .06), 0, .018, -.78)
    .add(M.coat, box(.05, .36, .06), -.2, .18, .66).add(M.coat, box(.05, .36, .06), .2, .18, .66).add(M.coat, box(.58, .04, .07), 0, .02, .72)
    .add(M.coat, cyl(.29, .13, 40), 0, .50, .98, 0, 0, Math.PI / 2).add(M.steel, cyl(.235, .136, 40), 0, .50, .98, 0, 0, Math.PI / 2).add(M.coat, cyl(.06, .142, 20), 0, .50, .98, 0, 0, Math.PI / 2)
    .add(M.coat, box(.14, .02, .33), -.125, .33, .55, -.85).add(M.coat, box(.14, .02, .33), .125, .33, .55, -.85)
    .add(M.vinyl, rbox(.27, .05, .25, .02), 0, .415, -.3).add(M.coat, box(.12, .02, .16), 0, .385, -.3)
    .add(M.rubber, cyl(.017, .46, 14), 0, .60, .66, 0, 0, Math.PI / 2).add(M.steel, box(.006, .004, .30), 0, .60, .82)
    .add(M.coat, tube([[0, .76, 1.0], [0, .98, .92], [0, 1.02, .72]], .014, 16), 0, 0, 0).add(M.coat, box(.15, .11, .03), 0, 1.03, .70, .35).add(M.screen, box(.12, .08, .004), 0, 1.036, .683, .35);

  /* ----- assault bike ----- */
  b.place(4.6, 0, -2.0, Math.PI);
  b.add(M.coat, box(.56, .05, .08), 0, .025, .6).add(M.coat, box(.56, .05, .08), 0, .025, -.55).add(M.coat, box(.07, .07, 1.15), 0, .1, .02)
    .add(M.coat, cyl(.30, .085, 40), 0, .46, .42, 0, 0, Math.PI / 2).add(M.steel, cyl(.05, .1, 16), 0, .46, .42, 0, 0, Math.PI / 2)
    .add(M.coat, box(.03, .40, .05), -.06, .28, .42).add(M.coat, box(.03, .40, .05), .06, .28, .42)
    .add(M.coat, box(.05, .62, .06), 0, .42, -.26, -.22).add(M.steel, cyl(.016, .2, 12), 0, .76, -.335, -.22).add(M.vinyl, rbox(.2, .06, .27, .028), 0, .88, -.37)
    .add(M.coat, cyl(.05, .15, 16), 0, .30, -.04, 0, 0, Math.PI / 2).add(M.steel, box(.02, .17, .03), -.085, .22, -.04).add(M.steel, box(.02, .17, .03), .085, .38, -.04)
    .add(M.rubber, box(.1, .022, .075), -.14, .14, -.04).add(M.rubber, box(.1, .022, .075), .14, .46, -.04)
    .add(M.coat, tube([[0, .14, .1], [0, .7, .2], [0, 1.08, .3]], .022, 16), 0, 0, 0).add(M.coat, box(.16, .11, .03), 0, 1.13, .31, -.5).add(M.screen, box(.13, .08, .004), 0, 1.133, .292, -.5);
  [-1, 1].forEach(s => {
    [.33, .24, .14].forEach(R2 => b.add(M.steel, torus(R2, .005, 0, 6, 40), s * .05, .46, .42, 0, Math.PI / 2));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.add(M.steel, box(.004, .30, .004), s * .05, .46 + Math.cos(a) * .18, .42 + Math.sin(a) * .18, a); }
    b.add(M.coat, tube([[s * .17, .36, .16], [s * .2, .8, .06], [s * .23, 1.1, -.02], [s * .23, 1.16, -.1]], .017, 20), 0, 0, 0).add(M.rubber, cyl(.021, .13, 12), s * .23, 1.165, -.13, Math.PI / 2)
      .add(M.steel, cyl(.014, .1, 10), s * .13, .46, .42, 0, 0, Math.PI / 2);
  });

  /* ----- wall balls ----- */
  [[-3.3, -3.38, M.red, 0], [-2.92, -3.38, M.blue, 1], [-3.11, -3.36, M.yellow, 2]].forEach(([x, z, band, k]) => {
    const y = k === 2 ? .485 : .178; b.place(x, y, z, k);
    b.add(M.vinyl, sph(.178, 28, 20), 0, 0, 0).add(band, torus(.1785, .006, 0, 6, 40), 0, 0, 0, Math.PI / 2).add(band, torus(.1785, .006, 0, 6, 40), 0, 0, 0, 0, Math.PI / 2);
  });

  /* ----- seau de craie ----- */
  b.place(1.72, 0, -1.12);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .4; b.add(M.coat, tube([[Math.cos(a) * .26, 0, Math.sin(a) * .26], [Math.cos(a) * .1, .72, Math.sin(a) * .1]], .012, 4), 0, 0, 0); }
  b.add(M.coat, torus(.1, .008, 0, 6, 24), 0, .72, 0, Math.PI / 2).add(M.white, lathe([[0, 0], [.12, 0], [.145, .022], [.158, .13], [.151, .13], [.138, .032], [0, .028]], 32), 0, .705, 0)
    .add(M.chalk, lathe([[0, .05], [.06, .044], [.11, .028], [.136, .012]], 24), 0, .73, 0).add(M.chalk, rbox(.06, .035, .04, .006), .03, .79, -.02, .3, .5, .2).add(M.chalk, rbox(.05, .03, .04, .006), -.05, .778, .03, .1, 1.2, -.2);

  /* ----- arbres à disques ----- */
  const trees = [[-1.72, 1.2, .5], [3.05, -2.55, -.4]];
  trees.forEach(([x, z, ry]) => {
    b.place(x, 0, z, ry);
    b.add(M.coat, rbox(.62, .04, .62, .012), 0, .05, 0).add(M.coat, box(.075, 1.02, .075), 0, .57, 0);
    [-.25, .25].forEach(dx => [-.25, .25].forEach(dz => b.add(M.rubber, cyl(.03, .024, 12), dx, .03, dz, 0, 0, Math.PI / 2)));
    [.3, .62, .94].forEach(y => b.add(M.chrome, cyl(.0235, .66, 16), 0, y, 0, 0, 0, Math.PI / 2));
  });

  /* ----- tableau blanc, horloge ----- */
  b.place(-1.9, 0, R.z0 + .03);
  b.add(M.steel, box(1.96, 1.2, .025), 0, 1.6, 0).add(M.steel, box(1.7, .03, .08), 0, 1.0, .04).add(M.red, cyl(.009, .12, 8), -.3, 1.03, .05, 0, 0, Math.PI / 2).add(M.blue, cyl(.009, .12, 8), -.1, 1.03, .05, 0, 0, Math.PI / 2).add(M.vinyl, box(.12, .03, .05), .25, 1.035, .05);
  b.place(-1.9, 0, R.z0 + .05).add(M.coat, rbox(1.36, .4, .08, .012), 0, 2.52, 0);   // boîtier du timer, au-dessus du tableau
  b.place(-.3, 0, R.z0 + .02).add(M.coat, box(.98, 1.14, .025), 0, 1.62, 0);   // cadre du tableau des max

  const staticMeshes = b.build(group, true).concat(nb.build(group, false));

  /* ----- disques rangés sur les arbres et le rack ----- */
  const stored = new T.Group(); group.add(stored);
  const stack = (base, ry, pegs) => pegs.forEach(([y, side, list]) => { let off = .06; list.forEach(kg => { const m = plates.mesh(kg), th = plates.assets(kg).th; m.position.set(side * (off + th / 2), y, 0); m.rotation.x = kg * 1.7; off += th + .003;
    const g = new T.Group(); g.position.set(base[0], 0, base[1]); g.rotation.y = ry; g.add(m); stored.add(g); }); });
  stack(trees[0], .5, [[.3, 1, [25, 25, 20]], [.3, -1, [25, 20, 20]], [.62, 1, [15, 15, 10]], [.62, -1, [15, 10, 10]], [.94, 1, [5, 5, 2.5, 2.5]], [.94, -1, [5, 2.5, 1.25, 1.25]]]);
  stack(trees[1], -.4, [[.3, 1, [20, 20]], [.3, -1, [25, 15]], [.62, 1, [10, 10]], [.62, -1, [15]], [.94, 1, [5, 5]]]);

  /* ----- vitrage lumineux, faisceau, lettrage, ombres de contact ----- */
  const extra = [];
  const glassT = colorTex(canvas(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#cfe2ff"); gr.addColorStop(.55, "#f3f1e8"); gr.addColorStop(1, "#ffe6bd"); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
  const glassM = new T.MeshBasicMaterial({ map: glassT, toneMapped: false }); glassM.color.setScalar(1.25);
  const glass = new T.Mesh(new T.PlaneGeometry(WIN.z1 - WIN.z0, WIN.y1 - WIN.y0), glassM); glass.position.set(R.x0 - .01, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2); glass.rotation.y = Math.PI / 2; group.add(glass); extra.push(glass);
  /* faisceau : prisme additif de la fenêtre jusqu'au sol */
  const beamGeo = new T.BufferGeometry(); {
    const c = [[WIN.y0, WIN.z0], [WIN.y0, WIN.z1], [WIN.y1, WIN.z1], [WIN.y1, WIN.z0]], pos = [], col = [], idx = [];
    c.forEach(([y, z]) => { const L = y / -SUN.y; pos.push(R.x0 + .03, y, z, R.x0 + .03 + SUN.x * L, .01, z + SUN.z * L); col.push(1, 1, 1, .12, .12, .12); });
    for (let i = 0; i < 4; i++) { const a = i * 2, n = ((i + 1) % 4) * 2; idx.push(a, n, a + 1, n, n + 1, a + 1); }
    beamGeo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); beamGeo.setAttribute("color", new T.Float32BufferAttribute(col, 3)); beamGeo.setIndex(idx);
  }
  const beamM = new T.MeshBasicMaterial({ color: 0xfff1d6, vertexColors: true, transparent: true, opacity: .075, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
  const beam = new T.Mesh(beamGeo, beamM); group.add(beam); extra.push(beam);
  /* tache de soleil peinte (qualité basse, sans projecteur) */
  const patchT = new T.CanvasTexture(canvas(256, 256, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.filter = "blur(3px)"; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) g.fillRect(8 + i * 61, 10 + j * 121, 54, 114); }));
  const patchG = new T.BufferGeometry(); { const q = [[WIN.y0, WIN.z0, 0, 0], [WIN.y0, WIN.z1, 1, 0], [WIN.y1, WIN.z1, 1, 1], [WIN.y1, WIN.z0, 0, 1]], pos = [], uv = [];
    q.forEach(([y, z, u, vv]) => { const L = y / -SUN.y; pos.push(R.x0 + SUN.x * L, .006, z + SUN.z * L); uv.push(u, vv); });
    patchG.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); patchG.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); patchG.setIndex([0, 1, 2, 0, 2, 3]); }
  const patch = new T.Mesh(patchG, new T.MeshBasicMaterial({ map: patchT, color: 0xffe2b0, transparent: true, opacity: .16, blending: T.AdditiveBlending, depthWrite: false })); patch.visible = false; group.add(patch); extra.push(patch);
  /* lettrage peint sur le mur du fond */
  const signT = liveTex(1024, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = "rgba(40,46,52,.82)"; g.font = "700 190px " + FONT; g.textBaseline = "middle"; g.fillText("Moss Lab", 10, h / 2 + 6); });
  const sign = new T.Mesh(new T.PlaneGeometry(3.4, .85), new T.MeshStandardMaterial({ map: signT, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); sign.position.set(2.2, 2.2, R.z0 + .004); group.add(sign); extra.push(sign);
  /* ombres de contact sous l'équipement */
  const blobT = softDisc(128, .1, 1), blobM = new T.MeshBasicMaterial({ map: blobT, color: 0x000000, transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const blobs = new T.Group(); group.add(blobs);
  const blob = (x, z, w, d, y, o) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), o ? blobM.clone() : blobM); if (o) m.material.opacity = o; m.rotation.x = -Math.PI / 2; m.position.set(x, y || .004, z); blobs.add(m); return m; };
  blob(0, 0, 3.3, 3.3); blob(.74, -2.25, 3.9, 1.7); blob(2.3, .1, 1.2, 2.6); blob(-2.2, -.6, 1.1, 1.1); blob(-4.05 + .55, -2.5, 1.9, 1.9); blob(-2.95, -2.35, .9, 1.7); blob(-4.4, 3.2, 1.1, 2.4);
  blob(3.9, -3.05, 2.1, .6); blob(4.7, 3.15, 1.0, 2.6); blob(4.6, -2.0, 1.0, 1.7); blob(-3.1, -3.3, 1.1, .7); blob(1.72, -1.12, .8, .8); trees.forEach(t => blob(t[0], t[1], 1.1, 1.1));

  /* ----- tableau blanc (programme du jour) et horloge ----- */
  let wb = { title: "Perf Lab", sub: "", lines: [], foot: "" };
  const boardT = liveTex(1024, 640, (g, w, h) => {
    g.fillStyle = "#f4f4f0"; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.05)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.textBaseline = "alphabetic"; g.fillStyle = "#1d2a3a"; g.font = "700 64px " + FONT; g.fillText(wb.title, 44, 92, w - 88);
    g.fillStyle = "#b3261e"; g.font = "500 34px " + FONT; g.fillText(wb.sub, 46, 142, w - 90);
    g.strokeStyle = "#1d2a3a"; g.lineWidth = 3; g.beginPath(); g.moveTo(44, 164); g.lineTo(w - 44, 160); g.stroke();
    const n = Math.min(wb.lines.length, 9), lh = Math.min(48, 384 / Math.max(n, 1));
    wb.lines.slice(0, 9).forEach((l, i) => { const y = 214 + i * lh; g.save(); g.translate(46, y); g.rotate((i % 3 - 1) * .004);
      g.fillStyle = l.done ? "#2c7a4b" : "#1d2a3a"; g.font = (l.cur ? "700 " : "500 ") + Math.round(lh * .7) + "px " + FONT; g.fillText((l.done ? "✓ " : l.cur ? "▸ " : "· ") + l.t, 0, 0, w - 330);
      if (l.s) { g.fillStyle = "#1e4f9a"; g.textAlign = "right"; g.fillText(l.s, w - 92, 0, 270); } g.restore(); });
    if (wb.lines.length > 9) { g.fillStyle = "#5a6470"; g.font = "500 26px " + FONT; g.fillText("… et " + (wb.lines.length - 9) + " de plus", 46, 214 + 9 * lh); }
    g.fillStyle = "#5a6470"; g.font = "500 28px " + FONT; g.fillText(wb.foot, 46, h - 30, w - 92);
  });
  const board = new T.Mesh(new T.PlaneGeometry(1.86, 1.1), new T.MeshStandardMaterial({ map: boardT, roughness: .32, metalness: 0 })); board.position.set(-1.9, 1.6, R.z0 + .046); board.receiveShadow = true; group.add(board); extra.push(board);
  /* timer de box : six chiffres à sept segments. Heure en rouge ; pendant un repos, décompte en vert */
  let clockTxt = "", clockRest = false;
  const SEG = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
  const digit = (g, x, y, w, h, ch, on, off) => { const t = w * .17, s = ch === " " ? "" : SEG[+ch], v = h / 2 - 1.5 * t;
    [["a", x + t, y, w - 2 * t, t], ["b", x + w - t, y + t, t, v], ["c", x + w - t, y + h / 2 + t / 2, t, v], ["d", x + t, y + h - t, w - 2 * t, t], ["e", x, y + h / 2 + t / 2, t, v], ["f", x, y + t, t, v], ["g", x + t, y + h / 2 - t / 2, w - 2 * t, t]]
      .forEach(([k, a, b2, c, d]) => { g.fillStyle = s.includes(k) ? on : off; g.beginPath(); g.roundRect(a, b2, c, d, t * .45); g.fill(); }); };
  const clockT = liveTex(768, 200, (g, w, h) => { g.fillStyle = "#060606"; g.fillRect(0, 0, w, h); const on = clockRest ? "#3dff7a" : "#ff3b2f", off = clockRest ? "#0c2414" : "#2a0d0a", dw = 84, dh = 140, y = 30; let x = 40;
    for (let i = 0; i < 6; i++) { digit(g, x, y, dw, dh, clockTxt[i] || " ", on, off); x += dw + 22; if (i === 1 || i === 3) { g.fillStyle = clockTxt[i] === " " ? off : on; g.beginPath(); g.arc(x + 8, y + dh * .32, 9, 0, 7); g.arc(x + 8, y + dh * .68, 9, 0, 7); g.fill(); x += 38; } } });
  const clock = new T.Mesh(new T.PlaneGeometry(1.26, .328), new T.MeshBasicMaterial({ map: clockT, toneMapped: false })); clock.position.set(-1.9, 2.52, R.z0 + .092); group.add(clock); extra.push(clock);
  /* tableau des max (ardoise) : les vrais max de l'athlète, mis à jour après chaque semaine de test */
  let recs = [];
  const recT = liveTex(512, 600, (g, w, h) => { g.fillStyle = "#1b1d20"; g.fillRect(0, 0, w, h); const r = rngLite(5); g.fillStyle = "rgba(255,255,255,.035)"; for (let i = 0; i < 260; i++) g.fillRect(r() * w, r() * h, 30 + r() * 80, 2);
    g.fillStyle = "#f2f0ea"; g.textBaseline = "alphabetic"; g.textAlign = "left"; g.font = "700 58px " + FONT; g.fillText("Tes max", 34, 84); g.fillStyle = "#c9962e"; g.fillRect(34, 104, 96, 6);
    if (!recs.length) { g.fillStyle = "#9aa0a6"; g.font = "500 30px " + FONT; ["Tes max s'affichent ici", "après ta semaine de test."].forEach((l, i) => g.fillText(l, 34, 190 + i * 44)); return; }
    const lh = Math.min(68, 440 / recs.length);
    recs.forEach((e, i) => { const y = 176 + i * lh; g.fillStyle = "#f2f0ea"; g.textAlign = "left"; g.font = "500 " + Math.round(lh * .46) + "px " + FONT; g.fillText(e.name, 34, y, w - 210);
      g.textAlign = "right"; g.font = "700 " + Math.round(lh * .56) + "px " + FONT; g.fillStyle = "#ffd27a"; g.fillText(String(e.kg).replace(".", ",") + " kg", w - 34, y); }); });
  const recBoard = new T.Mesh(new T.PlaneGeometry(.9, 1.055), new T.MeshStandardMaterial({ map: recT, roughness: .85 })); recBoard.position.set(-.3, 1.62, R.z0 + .036); recBoard.receiveShadow = true; group.add(recBoard); extra.push(recBoard);

  /* ----- lumières ----- */
  const hemi = new T.HemisphereLight(0xdde6ff, 0x3a3632, 1.0); group.add(hemi);
  const key = new T.SpotLight(0xffffff, 6, 0, .72, .6, 0); key.position.set(1.4, 3.95, 2.4); key.castShadow = true; key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.camera.near = .8; key.shadow.camera.far = 12;
  group.add(key); group.add(key.target);
  const rim = new T.DirectionalLight(0x9db4ff, .7); rim.position.set(-3, 3.2, -4); group.add(rim);
  const sunT = new T.CanvasTexture(canvas(256, 256, (g, w, h) => { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.filter = "blur(2px)"; g.fillStyle = "#fff"; const x0 = w * .16, ww = w * .68, y0 = h * .34, hh = h * .32; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) g.fillRect(x0 + i * ww / 4 + 3, y0 + j * hh / 2 + 3, ww / 4 - 6, hh / 2 - 6); })); sunT.colorSpace = T.SRGBColorSpace;
  const wc = new T.Vector3(R.x0, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2);
  const sun = new T.SpotLight(0xffe6bd, 3.4, 0, .262, .15, 0); sun.position.copy(wc).addScaledVector(SUN, -8); sun.target.position.copy(wc).addScaledVector(SUN, 4); sun.map = sunT; sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.near = 6; sun.shadow.camera.far = 16; sun.shadow.bias = -.0006; group.add(sun); group.add(sun.target);
  const bowlLight = new T.PointLight(0xffd9a0, 1.6, 3.2, 1.4); bowlLight.position.set(-1.8, 1.7, -.1); group.add(bowlLight);

  return {
    group, M, lights: { hemi, key, rim, sun, bowlLight }, beam, glass, staticMeshes,
    setBoard(data) { wb = Object.assign({ title: "", sub: "", lines: [], foot: "" }, data); boardT.redraw(); },
    redrawText() { boardT.redraw(); signT.redraw(); recT.redraw(); },
    setRecords(list) { recs = (list || []).slice(0, 7); recT.redraw(); },
    tick(now, rest) { const p = n => String(n).padStart(2, "0"), r = Math.ceil(rest || 0), t = r > 0 ? "  " + p(Math.min(99, Math.floor(r / 60))) + p(r % 60) : p(now.getHours()) + p(now.getMinutes()) + p(now.getSeconds());
      if (t !== clockTxt) { clockTxt = t; clockRest = r > 0; clockT.redraw(); } },
    /* q : "high" | "mid" | "low" */
    setQuality(q) {
      const sunOn = q !== "low"; sun.visible = sunOn; sun.castShadow = sunOn; patch.visible = !sunOn;
      key.castShadow = q !== "low"; const s = q === "high" ? 2048 : 1024;
      if (key.shadow.mapSize.x !== s) { key.shadow.mapSize.set(s, s); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
      blobs.visible = true; blobM.opacity = q === "low" ? .55 : .42;
    },
    dispose() {
      staticMeshes.forEach(m => m.geometry.dispose()); extra.forEach(m => { m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); });
      blobs.children.forEach(m => m.geometry.dispose()); blobT.dispose(); blobM.dispose(); sunT.dispose(); disposables.forEach(m => m.dispose());
      [key, sun].forEach(l => { if (l.shadow.map) l.shadow.map.dispose(); });
    }
  };
}
