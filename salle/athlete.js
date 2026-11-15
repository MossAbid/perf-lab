/* ======================= PERF LAB — SALLE : ATHLÈTE =======================
   Humanoïde à maillage skinné, généré en code (aucun modèle externe, aucune licence).
   - Le corps est une suite de « lofts » (anneaux elliptiques le long des segments) construits
     dans la pose de repos de kin.js, avec des poids de peau lissés autour des articulations.
   - Le squelette est à plat (tous les os sont enfants du groupe) : chaque os reçoit sa position
     et son orientation directement de la cinématique inverse. Des os d'appoint à mi-rotation
     (épaule, coude, hanche, genou) et de torsion (avant-bras) gardent le volume aux articulations.
   - Personnalisation (« Ton athlète », look de salle-data.js) : largeurs seulement (carrure, musculature,
     taille), jamais les longueurs de segments, pour que la cinématique et les contacts restent exacts ;
     teint, coupe et couleur de cheveux, barbe, couleurs de tenue, bandeau, ceinture, genouillères.
   ========================================================================== */
import * as T from "./vendor/three.module.min.js";
import { solve, REST, BODY as B, v } from "./kin.js";

const SIDES = ["L", "R"];
const HELPERS = [   // [nom, os dont il prend l'origine, os a, os b, part de b]
  ["shH", "uarm", "chest", "uarm", .5], ["elbH", "farm", "uarm", "farm", .5],
  ["tw1", "farm", "farm", "wtw", .34], ["tw2", "farm", "farm", "wtw", .67],
  ["hipH", "thigh", "pelvis", "thigh", .5], ["kneeH", "shin", "thigh", "shin", .5]
];

/* ---------- constructeur de géométrie skinnée ---------- */
class Geo {
  constructor(index) { this.index = index; this.p = []; this.si = []; this.sw = []; this.col = []; this.idx = []; }
  vert(pos, W, col) {
    let w = W.filter(x => x[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = w.reduce((a, x) => a + x[1], 0);
    this.p.push(pos[0], pos[1], pos[2]);
    for (let k = 0; k < 4; k++) { this.si.push(w[k] ? this.index[w[k][0]] : 0); this.sw.push(w[k] ? w[k][1] / sum : 0); }
    const c = col || [1, 1, 1]; this.col.push(c[0], c[1], c[2]);
    return this.p.length / 3 - 1;
  }
  /* rings : { c, u, w, ru, rw, n, W, col } ; W et col peuvent être des fonctions de la position */
  tube(rings, o) {
    const R = o.radial || 20, starts = [], ph = o.phase || 0;
    rings.forEach(r => {
      starts.push(this.p.length / 3);
      for (let j = 0; j < R; j++) {
        const th = (j / R) * Math.PI * 2 + ph, e = 2 / (r.n || 2), cs = Math.cos(th), sn = Math.sin(th);
        const a = Math.sign(cs) * Math.pow(Math.abs(cs), e) * r.ru, b = Math.sign(sn) * Math.pow(Math.abs(sn), e) * r.rw;
        const pos = v.add(r.c, v.add(v.mul(r.u, a), v.mul(r.w, b)));
        this.vert(pos, typeof r.W === "function" ? r.W(pos) : r.W, typeof r.col === "function" ? r.col(pos) : r.col);
      }
    });
    let sign = 1;
    for (let i = 0; i < rings.length - 1; i++) {
      const d = v.sub(rings[i + 1].c, rings[i].c);
      if (v.len(d) > 1e-6) { sign = v.dot(v.cross(rings[i].u, rings[i].w), d) > 0 ? 1 : -1; break; }
    }
    if (o.flip) sign = -sign;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < R; j++) {
      const a = starts[i] + j, a2 = starts[i] + (j + 1) % R, b = starts[i + 1] + j, b2 = starts[i + 1] + (j + 1) % R;
      if (sign > 0) this.idx.push(a, a2, b, a2, b2, b); else this.idx.push(a, b, a2, a2, b, b2);
    }
    const cap = (ri, end) => {
      const r = rings[ri], cI = this.vert(r.c, typeof r.W === "function" ? r.W(r.c) : r.W, typeof r.col === "function" ? r.col(r.c) : r.col);
      for (let j = 0; j < R; j++) { const a = starts[ri] + j, a2 = starts[ri] + (j + 1) % R;
        if ((sign > 0) === end) this.idx.push(cI, a, a2); else this.idx.push(cI, a2, a); }
    };
    if (o.capA) cap(0, false);
    if (o.capB) cap(rings.length - 1, true);
  }
  /* copie miroir (x → -x) : côté gauche → côté droit */
  mirrored(index, swap) {
    const g = new Geo(index); g.p = this.p.map((x, i) => i % 3 === 0 ? -x : x); g.sw = this.sw.slice(); g.col = this.col.slice();
    g.si = this.si.map(i => swap[i]);
    for (let i = 0; i < this.idx.length; i += 3) g.idx.push(this.idx[i], this.idx[i + 2], this.idx[i + 1]);
    return g;
  }
  static build(list) {
    const g = new T.BufferGeometry(); let p = [], si = [], sw = [], col = [], idx = [], off = 0;
    list.forEach(x => { p = p.concat(x.p); si = si.concat(x.si); sw = sw.concat(x.sw); col = col.concat(x.col); x.idx.forEach(i => idx.push(i + off)); off += x.p.length / 3; });
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new T.Float32BufferAttribute(sw, 4));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
}
const sm = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
/* mélange de poids autour d'une articulation : a → (appoint) → b, centré en s0, demi-largeur hw */
function jointW(s, s0, hw, a, h, b) {
  const t = sm((s - (s0 - hw)) / (2 * hw)), wh = .55 * 4 * t * (1 - t);
  return [[a, (1 - t) * (1 - wh)], [h, wh], [b, t * (1 - wh)]];
}

export function createAthlete(look) {
  const L0 = Object.assign({ skin: "#e2b596", hair: "#1f1a17", hairStyle: "court", beard: "non", build: .5, muscle: .5, waist: .5,
    tee: "#2b3138", shorts: "#16181b", shoe: "#b8382c", band: false, belt: false, sleeves: false }, look || {});
  const C = { skin: L0.skin, hair: L0.hair, tee: L0.tee, shorts: L0.shorts, shoe: L0.shoe, sole: 0xEDEAE2, strap: 0x1B1D20, band: L0.shoe, belt: 0x2C221B, knee: 0x15171A };
  /* largeurs : musculature (bras, jambes, poitrine), carrure (haut du tronc), taille (bas du tronc, bassin) */
  const kM = .87 + .26 * L0.muscle, kB = .91 + .18 * L0.build, kW = .88 + .24 * L0.waist;
  const kTorso = y => { const a = 1 + (kW - 1) + ((kB - 1) - (kW - 1)) * sm((y - .16) / .2), neck = 1 - sm((y - .49) / .05); return [1 + (a - 1) * neck, 1 + ((1 + (kW - 1) * .8 + (kM - 1) * .5 * sm((y - .16) / .2)) - 1) * neck]; };
  const S0 = solve(REST), R0 = S0.bones, J0 = S0.J;

  /* ---------- os ---------- */
  const names = Object.keys(R0); SIDES.forEach(s => HELPERS.forEach(h => names.push(h[0] + s)));
  const index = {}; names.forEach((n, i) => index[n] = i);
  const group = new T.Group();
  const bones = names.map(n => { const b = new T.Bone(); b.name = n; group.add(b); return b; });
  const m4 = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();
  const basisQ = (bx, by, q) => {
    Y.set(by[0], by[1], by[2]).normalize(); X.set(bx[0], bx[1], bx[2]); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y);
    return q.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
  };
  const restInv = {}, restO = {};
  Object.keys(R0).forEach(n => { restInv[n] = basisQ(R0[n].x, R0[n].y, new T.Quaternion()).invert(); restO[n] = R0[n].o; });
  SIDES.forEach(s => HELPERS.forEach(h => { restO[h[0] + s] = R0[h[1] + s].o; }));
  const inverses = names.map(n => new T.Matrix4().makeTranslation(-restO[n][0], -restO[n][1], -restO[n][2]));
  const skeleton = new T.Skeleton(bones, inverses);

  /* ---------- maillage (côté gauche + axe, puis miroir) ---------- */
  const swap = names.map((n, i) => { const m = /^(.*)([LR])$/.exec(n); return m ? index[m[1] + (m[2] === "L" ? "R" : "L")] : i; });
  const frame = n => { const b = R0[n], y = v.norm(b.y), x = v.norm(v.mad(b.x, y, -v.dot(b.x, y))); return { o: b.o, x, y, z: v.cross(x, y) }; };
  const skinL = new Geo(index), teeL = new Geo(index), shortsL = new Geo(index), shoeL = new Geo(index);
  const skinC = new Geo(index), teeC = new Geo(index), shortsC = new Geo(index);
  const kneeL = new Geo(index), beltC = new Geo(index), bandC = new Geo(index);
  const P0 = J0.P, UX = [1, 0, 0], UY = [0, 1, 0], UZ = [0, 0, 1];

  /* jambe gauche */
  {
    const f = frame("thighL"), at = (s, off) => v.mad(v.mad(f.o, f.y, s), f.z, off || 0);
    const W = s => s < .16 ? (s < .03 ? [["pelvis", .5 - s * 6], ["hipHL", .5 + s * 3], ["thighL", Math.max(0, s * 3)]] : [["hipHL", sm((.16 - s) / .13) * .6], ["thighL", 1 - sm((.16 - s) / .13) * .6]])
      : s > .78 ? [["shinL", 1 - .5 * sm((s - .78) / .09)], ["footL", .5 * sm((s - .78) / .09)]] : jointW(s, B.thigh, .085, "thighL", "kneeHL", "shinL");
    const fL = s => 1 + (kM - 1) * (1 - sm((s - .62) / .18));
    const ring = (s, ru, rw, off, k) => { const m = k == null ? fL(s) : k; return { c: at(s, off), u: f.x, w: f.z, ru: ru * m, rw: rw * m, W: W(s) }; };
    const kS = 1 + (kM - 1) * .8;
    shortsL.tube([ring(-.04, .050, .056, .004), ring(-.035, .090, .098, .004), ring(.02, .096, .103, .004), ring(.08, .094, .100, .003), ring(.14, .090, .095, .002), ring(.19, .088, .092), ring(.222, .090, .094),
      ring(.224, .082, .086), ring(.20, .078, .082)].map(r => ({ ...r, ru: r.ru / fL(0) * kS, rw: r.rw / fL(0) * kS })), { radial: 22 });
    skinL.tube([ring(.17, .074, .078), ring(.24, .074, .078, .001), ring(.32, .067, .070), ring(.39, .058, .061), ring(.44, .054, .057, -.006), ring(.49, .049, .052, .001),
      ring(.56, .051, .058, .012), ring(.63, .048, .055, .012), ring(.72, .040, .043, .007), ring(.80, .034, .037, .003), ring(.85, .032, .035), ring(.885, .032, .035)], { radial: 20 });
    /* genouillères (manchons de 7 mm) */
    if (L0.sleeves) { const kn = (s, ru, rw, off, d) => ring(s, ru + d / fL(s), rw + d / fL(s), off);
      kneeL.tube([kn(.375, .059, .062, 0, .002), kn(.38, .059, .062, 0, .007), kn(.44, .054, .057, -.006, .007), kn(.49, .049, .052, .001, .007), kn(.535, .050, .056, .008, .007), kn(.54, .050, .056, .008, .002)], { radial: 20 }); }
  }
  /* chaussure gauche (haltérophilie : talon surélevé, sangle) */
  {
    const f = frame("footL"), up = v.cross(f.y, f.x);
    const col = p => { const y = v.dot(v.sub(p, f.o), up), z = v.dot(v.sub(p, f.o), f.y);
      const soleTop = z < .03 ? -.040 : z < .06 ? -.040 - (z - .03) * .4 : -.052;
      return y < soleTop ? hexA(C.sole) : (z > .035 && z < .068 && y > -.035) ? hexA(C.strap) : hexA(C.shoe); };
    const W = z => { const t = sm((z - .095) / .05); return [["footL", 1 - t], ["toeL", t]]; };
    const ring = (z, hx, yb, yt) => ({ c: v.mad(v.mad(f.o, f.y, z), up, (yb + yt) / 2), u: f.x, w: up, ru: hx, rw: (yt - yb) / 2, n: 3.2, W: W(z), col });
    shoeL.tube([ring(-.066, .020, -.064, -.02), ring(-.058, .035, -.07, .006), ring(-.035, .041, -.07, .03), ring(0, .044, -.07, .038), ring(.035, .046, -.07, .03),
      ring(.075, .048, -.07, .008), ring(.115, .050, -.07, -.014), ring(.155, .048, -.07, -.027), ring(.19, .039, -.07, -.037), ring(.206, .022, -.067, -.046)], { radial: 24, capA: true, capB: true, phase: Math.PI / 24 });
  }
  /* bras gauche : manche du tee, puis peau */
  {
    /* les cotes des anneaux sont données pour un bras 0,29 + 0,33 : ramenées aux longueurs réelles */
    const map = s => s <= .29 ? s * B.ua / .29 : B.ua + (s - .29) * B.fa / .33;
    const f = frame("uarmL"), at = (s, off) => v.mad(v.mad(f.o, f.y, map(s)), f.z, off || 0);
    const W = s => s < .1 ? [["chest", Math.max(0, .4 - s * 5)], ["shHL", .6 - Math.max(0, s) * 2], ["uarmL", Math.max(0, s) * 7]]
      : s < .35 ? jointW(s, .29, .07, "uarmL", "elbHL", "farmL")
      : (() => { const q = Math.min(1, (s - .35) / .25) * 3, i = Math.min(2, Math.floor(q)), k = q - i, n = ["farmL", "tw1L", "tw2L", "wtwL"];
        const hw = sm((s - .585) / .05) * .5; return [[n[i], (1 - k) * (1 - hw)], [n[i + 1], k * (1 - hw)], ["handL", hw]]; })();
    const fA = s => 1 + (kM - 1) * (1 - sm((s - .40) / .18));
    const ring = (s, ru, rw, off) => ({ c: at(s, off), u: f.x, w: f.z, ru: ru * fA(s), rw: rw * fA(s), W: W(s) });
    teeL.tube([ring(-.06, .028, .034), ring(-.04, .052, .058), ring(0, .059, .063), ring(.05, .058, .060), ring(.10, .056, .057), ring(.138, .055, .056), ring(.14, .050, .051)], { radial: 20, capA: true });
    skinL.tube([ring(.10, .045, .046), ring(.17, .047, .049, .004), ring(.24, .042, .043), ring(.29, .039, .041), ring(.33, .043, .042), ring(.38, .042, .040),
      ring(.46, .035, .034), ring(.54, .027, .030), ring(.60, .022, .028), ring(.625, .021, .028)], { radial: 18 });
  }
  /* main gauche : paume, pouce, quatre doigts à trois phalanges */
  {
    const f = frame("handL"), Pn = f.z, pt = (a, b, c) => v.add(f.o, v.add(v.mul(f.x, a), v.add(v.mul(f.y, b), v.mul(Pn, c))));
    const Wp = b => b < .012 ? [["wtwL", .5], ["handL", .5]] : [["handL", 1]];
    const pr = (b, hw, ht, c) => ({ c: pt(0, b, c || 0), u: f.x, w: Pn, ru: hw, rw: ht, n: 3, W: Wp(b) });
    skinL.tube([pr(-.012, .026, .020), pr(.02, .034, .0145, .001), pr(.06, .041, .014, .002), pr(.092, .042, .012, .004), pr(.104, .038, .009, .005)], { radial: 16, capA: true, capB: true });
    const cap = (pts, r, W) => {   // capsule le long d'une ligne brisée
      const rings = []; pts.forEach((p, i) => { const d = v.norm(v.sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
        let u = v.norm(v.cross(d, Pn)); if (!isFinite(u[0])) u = f.x; const w = v.cross(u, d);
        const rr = r * (i === pts.length - 1 ? .72 : 1); rings.push({ c: p, u, w, ru: rr, rw: rr, W: W(i) }); });
      skinL.tube(rings, { radial: 8, capA: true, capB: true });
    };
    cap([pt(.030, .030, .004), pt(.050, .058, .016), pt(.056, .082, .034), pt(.047, .098, .046)], .0105, () => [["handL", 1]]);
    [[.031, .96, .0088], [.0103, 1.06, .0092], [-.0105, 1, .0088], [-.031, .82, .0078]].forEach(([a, k, r]) => {
      const L = [0, .018, .040, .053, .066, .078, .0885].map(x => x * k), ws = [[["handL", .5], ["f1L", .5]], [["f1L", 1]], [["f1L", .5], ["f2L", .5]], [["f2L", 1]], [["f2L", .5], ["f3L", .5]], [["f3L", 1]], [["f3L", 1]]];
      const rings = L.map((b, i) => ({ c: pt(a, B.mcp + b, .006), u: f.x, w: Pn, ru: r * (i === 6 ? .7 : 1), rw: r * (i === 6 ? .7 : 1), W: ws[i] }));
      skinL.tube(rings, { radial: 8, capA: true, capB: true });
    });
  }
  /* bassin (short) */
  {
    const W = p => { const y = p[1] - P0[1], side = p[0] < 0 ? "hipHL" : "hipHR", k = sm((Math.abs(p[0]) - .03) / .09) * sm((.03 - y) / .09) * .5;
      const wa = sm((y - .04) / .1) * .5; return [["pelvis", 1 - k - wa], [side, k], ["waist", wa]]; };
    const kP = 1 + (kW - 1) * .6;
    const ring = (y, rx, rz, zo) => ({ c: [0, P0[1] + y, zo || 0], u: UX, w: UZ, ru: rx * kP, rw: rz * kP, n: 2.6, W });
    /* l'avant du bassin reste en retrait des cuisses : sinon il dessine un « slip » entre les jambes du short */
    shortsC.tube([ring(-.112, .05, .05, -.012), ring(-.09, .122, .092, -.016), ring(-.04, .166, .110, -.016), ring(.02, .170, .122, -.008), ring(.07, .162, .116, -.004), ring(.11, .150, .106)], { radial: 28, capA: true, capB: true });
  }
  /* tronc (tee) */
  {
    const W = p => { const y = p[1] - P0[1], a = sm((y - .04) / .12), b = sm((y - .17) / .14);
      const sh = sm((Math.abs(p[0]) - .12) / .07) * sm((y - .38) / .08) * .4, side = p[0] < 0 ? "shHL" : "shHR";
      const nk = sm((y - .50) / .05) * .3;
      return [["pelvis", (1 - a)], ["waist", a * (1 - b)], ["chest", a * b * (1 - sh - nk)], [side, a * b * sh], ["neck", a * b * nk]]; };
    const ring = (y, rx, rz, zo, n) => { const k = kTorso(y); return { c: [0, P0[1] + y, zo || 0], u: UX, w: UZ, ru: rx * k[0], rw: rz * k[1], n: n || 2.5, W }; };
    /* ceinture de force (cuir, 7 cm) */
    if (L0.belt) beltC.tube([ring(.042, .178, .129, -.004), ring(.046, .185, .136, -.004), ring(.112, .176, .128, -.001), ring(.116, .169, .121, -.001)], { radial: 32 });
    teeC.tube([ring(.022, .176, .127, -.004), ring(.06, .174, .125, -.002), ring(.10, .168, .120), ring(.16, .160, .114), ring(.22, .166, .117, .002), ring(.30, .184, .126, .006), ring(.37, .198, .131, .008),
      ring(.42, .206, .126, .004, 2.4), ring(.455, .206, .116, .002, 2.3), ring(.485, .196, .104, 0, 2.2), ring(.51, .168, .092, -.004, 2.1), ring(.53, .122, .080, -.006, 2.05), ring(.546, .082, .068, -.005, 2), ring(.556, .058, .058, -.004, 2)], { radial: 32 });
  }
  /* cou, tête, oreilles ; cheveux par couleur de sommet */
  {
    const skinA = hexA(C.skin), hairA = hexA(C.hair), hairRel = [hairA[0] / skinA[0], hairA[1] / skinA[1], hairA[2] / skinA[2]];
    const mix = (a, k) => [1 + (a[0] - 1) * k, 1 + (a[1] - 1) * k, 1 + (a[2] - 1) * k];
    const HAIR = {
      court: (y, z) => y > .792 - Math.max(0, z) * .22 || (z < -.012 && y > .70 - z * .35),
      degrade: (y, z) => y > .80 - Math.max(0, z) * .2 || (z < -.03 && y > .765 - z * .3),
      ras: (y, z) => y > .792 - Math.max(0, z) * .22 || (z < -.012 && y > .70 - z * .35),
      chignon: (y, z) => y > .788 - Math.max(0, z) * .22 || (z < -.012 && y > .70 - z * .35)
    };
    const hairK = L0.hairStyle === "ras" ? .35 : 1, inHair = HAIR[L0.hairStyle] || HAIR.court;
    const beardK = { non: 0, courte: .55, pleine: 1 }[L0.beard] || 0;
    const inBeard = (x, y, z) => (y > .642 && y < .714 && z > .028 - (y - .642) * .2 && !(y > .69 && y < .708 && z > .085 && Math.abs(x) < .02)) || (y >= .708 && y < .718 && z > .088 && Math.abs(x) < .032);
    const col = p => { const y = p[1] - P0[1], z = p[2];
      if (inHair(y, z)) return mix(hairRel, hairK);
      if (beardK && inBeard(p[0], y, z)) return mix(hairRel, beardK);
      return [1, 1, 1]; };
    const W = p => { const y = p[1] - P0[1]; if (y < .54) return [["chest", 1 - .5 * sm((y - .50) / .04)], ["neck", .5 * sm((y - .50) / .04)]];
      const t = sm((y - .57) / .08); return [["neck", 1 - t], ["head", t]]; };
    const ring = (y, rx, rz, zo) => ({ c: [0, P0[1] + y, zo || 0], u: UX, w: UZ, ru: rx, rw: rz, n: 2.15, W, col });
    skinC.tube([ring(.49, .050, .052, -.004), ring(.55, .050, .052, -.002), ring(.60, .048, .051, 0), ring(.628, .050, .058, .008), ring(.648, .060, .074, .014), ring(.672, .070, .087, .012),
      ring(.70, .076, .095, .007), ring(.73, .079, .100, .002), ring(.76, .080, .101, -.002), ring(.79, .077, .097, -.004), ring(.815, .069, .087, -.005), ring(.835, .055, .069, -.005), ring(.849, .033, .042, -.005)], { radial: 28, capB: true });
    /* nez, arcades et sourcils (couleur des cheveux) : des traits sobres, pas un visage détaillé */
    const HW = [["head", 1]], one = [1, 1, 1];
    skinC.tube([[.745, .099, .006], [.728, .108, .010], [.712, .114, .012], [.703, .110, .010], [.699, .102, .006]].map(([y, z, r]) => ({ c: [0, P0[1] + y, z], u: UX, w: [0, 1, 0], ru: r * .9, rw: r, W: HW, col: one })), { radial: 10, capA: true, capB: true });
    [-1, 1].forEach(sx => {
      /* arcade : un relief couleur de peau à peine teinté, au-dessus de l'œil (pas un trait qui ferait des yeux fermés) */
      const pts = [.014, .026, .038, .048].map(x => { const zz = .101 * Math.sqrt(Math.max(0, 1 - (x / .081) ** 2)) - .002; return [sx * x, P0[1] + .766 - (x - .028) * (x - .028) * 5, zz]; });
      skinC.tube(pts.map((c, i) => ({ c, u: [0, 1, 0], w: UZ, ru: .0065, rw: .0045 * (i === 0 || i === 3 ? .6 : 1), W: HW, col: mix(hairRel, .22) })), { radial: 8, capA: true, capB: true });
    });
    if (L0.hairStyle === "chignon") skinC.tube([[-.092, .012], [-.098, .026], [-.112, .033], [-.128, .030], [-.142, .020], [-.149, .006]].map(([z, r]) => ({ c: [0, P0[1] + .80, z], u: UX, w: [0, 1, 0], ru: r, rw: r, W: HW, col: hairRel })), { radial: 14, capA: true, capB: true });
    if (L0.band) bandC.tube([[.742, .001], [.745, .006], [.769, .006], [.772, .001]].map(([y, d]) => ({ c: [0, P0[1] + y, -.002], u: UX, w: UZ, ru: .080 + d, rw: .101 + d, n: 2.15, W: HW })), { radial: 28 });
    [-1, 1].forEach(sx => skinC.tube([.708, .716, .735, .752, .760].map((y, i) => ({ c: [sx * .079, P0[1] + y, -.004], u: UX, w: UZ, ru: [.004, .011, .013, .010, .004][i], rw: [.006, .016, .019, .015, .006][i], W: [["head", 1]] })), { radial: 8, capA: true, capB: true }));
  }

  const mat = (hex, rough, vc) => new T.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0, vertexColors: !!vc });
  const MAT = { skin: mat(C.skin, .62, true), tee: mat(C.tee, .92), shorts: mat(C.shorts, .86), shoe: mat(0xffffff, .55, true),
    band: mat(C.band, .9), belt: mat(C.belt, .5), knee: mat(C.knee, .8) };
  const BASE = {}; for (const k in MAT) BASE[k] = MAT[k].color.clone();
  const meshes = [];
  const add = (list, m) => { const me = new T.SkinnedMesh(Geo.build(list), m); me.bind(skeleton, new T.Matrix4()); me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; group.add(me); meshes.push(me); };
  add([skinC, skinL, skinL.mirrored(index, swap)], MAT.skin);
  add([teeC, teeL, teeL.mirrored(index, swap)], MAT.tee);
  add([shortsC, shortsL, shortsL.mirrored(index, swap)], MAT.shorts);
  add([shoeL, shoeL.mirrored(index, swap)], MAT.shoe);
  if (L0.sleeves) add([kneeL, kneeL.mirrored(index, swap)], MAT.knee);
  if (L0.belt) add([beltC], MAT.belt);
  if (L0.band) add([bandC], MAT.band);

  /* ---------- animation ---------- */
  const N = names.length, pos = new Float32Array(N * 3), quat = names.map(() => new T.Quaternion());
  const fromPos = new Float32Array(N * 3), fromQuat = names.map(() => new T.Quaternion());
  let fade = 1, fadeDur = .45, first = true, ink = new T.Color(0x1E2328);
  const q = new T.Quaternion();
  const api = {
    group, bones, joints: J0, MAT,
    /* fondu depuis la pose affichée vers la suivante (changement d'exercice, repos) */
    crossfade(d) { for (let i = 0; i < N; i++) { fromQuat[i].copy(bones[i].quaternion); fromPos[i * 3] = bones[i].position.x; fromPos[i * 3 + 1] = bones[i].position.y; fromPos[i * 3 + 2] = bones[i].position.z; } fade = 0; fadeDur = d || .45; },
    update(S, dt, breath) {
      const Bn = S.bones;
      for (const n in Bn) { const i = index[n], b = Bn[n]; pos[i * 3] = b.o[0]; pos[i * 3 + 1] = b.o[1]; pos[i * 3 + 2] = b.o[2]; basisQ(b.x, b.y, quat[i]).multiply(restInv[n]); }
      SIDES.forEach(s => HELPERS.forEach(h => { const i = index[h[0] + s], o = index[h[1] + s];
        pos[i * 3] = pos[o * 3]; pos[i * 3 + 1] = pos[o * 3 + 1]; pos[i * 3 + 2] = pos[o * 3 + 2];
        quat[i].copy(quat[index[h[2] + (h[2] === "chest" || h[2] === "pelvis" ? "" : s)]]).slerp(quat[index[h[3] + s]], h[4]); }));
      if (first) { fade = 1; first = false; }
      fade = Math.min(1, fade + dt / fadeDur); const k = fade * fade * (3 - 2 * fade);
      for (let i = 0; i < N; i++) {
        const b = bones[i];
        if (k >= 1) { b.position.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); b.quaternion.copy(quat[i]); }
        else { b.position.set(fromPos[i * 3] + (pos[i * 3] - fromPos[i * 3]) * k, fromPos[i * 3 + 1] + (pos[i * 3 + 1] - fromPos[i * 3 + 1]) * k, fromPos[i * 3 + 2] + (pos[i * 3 + 2] - fromPos[i * 3 + 2]) * k);
          b.quaternion.copy(q.copy(fromQuat[i]).slerp(quat[i], k)); }
      }
      const br = breath || 0; bones[index.chest].scale.set(1 + .012 * br, 1, 1 + .03 * br);
      api.joints = S.J;
    },
    /* intro : silhouette plate couleur d'encre (flat = 1) qui prend son volume et ses couleurs (flat = 0) */
    setFlat(flat, pop) {
      group.scale.set((1 + (.03 - 1) * flat) * pop, pop, pop);
      for (const k in MAT) MAT[k].color.copy(ink).lerp(BASE[k], 1 - flat);
    },
    setInk(hex) { ink.set(hex); },
    dispose() { meshes.forEach(m => m.geometry.dispose()); for (const k in MAT) MAT[k].dispose(); skeleton.dispose(); }
  };
  return api;
}
function hexA(h) { const c = new T.Color(h); return [c.r, c.g, c.b]; }
