/* Convertisseur MakeHuman (CC0) → athlète de la Salle.
   node tools/athlete-build/build.mjs [--v]   puis   tools/athlete-build/textures.sh
   Sources hors dépôt, dans .mh/ : src/ = dépôt github.com/makehumancommunity/makehuman (maillage, cibles, squelette) ;
   base/ = dossier data/ de la version officielle 1.2.0 (peaux, cheveux, tenues, sourcils, cils), tout en CC0.
   Sortie : salle/body/athlete.{json,bin}.
   1. maillage de base + cibles (homme, jeune, musclé) ; 2. articulations ; 3. poids de peau ramenés aux os de kin.js ;
   4. tenue, cheveux, yeux ajustés (mhclo) ; 5. remise dans la pose de liaison de kin.js (REST), longueurs de segments
   ramenées à BODY ; 6. parties, dont les coques tirées de la peau (barbe, crâne rasé, genouillères) et du tee (ceinture) ;
   7. variantes de l'éditeur (musculature, tour de taille, carrure) exportées en écarts ; 8. export binaire compact. */
import fs from "node:fs";
import path from "node:path";
import { solve, REST, BODY as B } from "../../salle/kin.js";
import { V, basis, rotY, sm, loadObj, loadTarget, loadMhclo, fitProxy, components } from "./lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "../.."), MH = ROOT + "/.mh/src/makehuman/data", AS = ROOT + "/.mh/base", OUT = ROOT + "/salle/body";
const VERB = process.argv.includes("--v");
const CFG = {
  hair: { court: "short04", degrade: "short01", chignon: "ponytail01" },   // « ras » : coque sur le crâne, sans maillage de cheveux
  scalp: "short04",                                                          // coupe qui délimite le cuir chevelu du crâne rasé
  brows: "eyebrow001", lashes: "eyelashes01", suit: "male_casualsuit06", shoes: "shoes05", shortsCut: .50
};
/* curseurs de l'éditeur à .5 = ce réglage ; les variantes sont les deux bouts de chaque curseur */
const NEUTRAL = { muscle: .675, waist: 0, build: 0 };
const VARIANTS = [["muscle-", { muscle: .35 }], ["muscle+", { muscle: 1 }], ["waist-", { waist: -.8 }], ["waist+", { waist: .8 }], ["build-", { build: -.8 }], ["build+", { build: .8 }]];
const BUILD_T = ["measure/measure-bust-circ", "measure/measure-upperarm-circ", "measure/measure-neck-circ", "measure/measure-thigh-circ", "measure/measure-calf-circ", "torso/torso-vshape"];

const U = .1;   // décimètres → mètres
const base = loadObj(MH + "/3dobjs/base.obj");
const skel = JSON.parse(fs.readFileSync(MH + "/rigs/default.mhskel", "utf8"));
const mhw = JSON.parse(fs.readFileSync(MH + "/rigs/default_weights.mhw", "utf8")).weights;
const bodyFaces = base.faces.filter(f => f.g === "body");
const bodyIdx = new Set(); bodyFaces.forEach(f => f.vi.forEach(i => bodyIdx.add(i)));
const tcache = new Map(), target = n => { if (!tcache.has(n)) tcache.set(n, loadTarget(MH + "/targets/" + n + ".target")); return tcache.get(n); };
const loadProxy = (dir, name) => { const obj = loadObj(dir + "/" + name + ".obj"), clo = loadMhclo(dir + "/" + name + ".mhclo");
  if (clo.refs.length !== obj.v.length) throw new Error(name + " : " + clo.refs.length + " références pour " + obj.v.length + " sommets");
  return { name, dir, obj, clo }; };
const PROX = { shoes: loadProxy(AS + "/clothes/" + CFG.shoes, CFG.shoes), suit: loadProxy(AS + "/clothes/" + CFG.suit, CFG.suit),
  brows: loadProxy(AS + "/eyebrows/" + CFG.brows, CFG.brows), lashes: loadProxy(AS + "/eyelashes/" + CFG.lashes, CFG.lashes), eyes: loadProxy(MH + "/eyes/low-poly", "low-poly") };
for (const k in CFG.hair) PROX["hair-" + k] = loadProxy(AS + "/hair/" + CFG.hair[k], CFG.hair[k]);
if (!Object.values(CFG.hair).includes(CFG.scalp)) PROX.scalp = loadProxy(AS + "/hair/" + CFG.scalp, CFG.scalp);
const S0 = solve(REST), R0 = S0.bones;
const I3 = basis([1, 0, 0], [0, 1, 0]);
const normW = M => { let t = 0; M.forEach(w => t += w); if (t > 0) M.forEach((w, n) => M.set(n, w / t)); return M; };
const faceNormals = (pos, faces) => { const nrm = pos.map(() => [0, 0, 0]);
  faces.forEach(f => { for (let k = 1; k < f.vi.length - 1; k++) { const a = pos[f.vi[0]], b = pos[f.vi[k]], c = pos[f.vi[k + 1]], n = V.cross(V.sub(b, a), V.sub(c, a));
    [f.vi[0], f.vi[k], f.vi[k + 1]].forEach(i => { nrm[i][0] += n[0]; nrm[i][1] += n[1]; nrm[i][2] += n[2]; }); } });
  return nrm.map(V.norm); };

let S0_FIX = 0;
/* ================= géométrie complète pour un réglage (muscle, taille, carrure) ================= */
function geometry(set) {
  const o = { ...NEUTRAL, ...set };
  /* ---------- 1. corps ---------- */
  const mh = base.v.map(p => p.slice());
  const T = (name, w) => { if (!w) return; for (const [i, x, y, z] of target(name)) { mh[i][0] += x * w; mh[i][1] += y * w; mh[i][2] += z * w; } };
  const M = "macrodetails/universal-male-young-";
  if (o.muscle >= .5) { const k = (o.muscle - .5) / .5; T(M + "averagemuscle-averageweight", 1 - k); T(M + "maxmuscle-averageweight", k); }
  else { const k = o.muscle / .5; T(M + "minmuscle-averageweight", 1 - k); T(M + "averagemuscle-averageweight", k); }
  T("macrodetails/caucasian-male-young", 1);
  T("measure/measure-waist-circ-" + (o.waist > 0 ? "incr" : "decr"), Math.abs(o.waist));
  BUILD_T.forEach(n => T(n + "-" + (o.build > 0 ? "incr" : "decr"), Math.abs(o.build) * .8));
  const P = mh.map(p => V.mul(p, U));

  /* ---------- 2. articulations ---------- */
  const jpos = n => V.mean(skel.joints[n].map(i => P[i]));
  const head = b => jpos(skel.bones[b].head), tail = b => jpos(skel.bones[b].tail);
  const mhSide = Math.sign(head("upperarm01.L")[0]) > 0 ? { L: "R", R: "L" } : { L: "L", R: "R" };   // kin « L » est en x < 0
  let yTop = -1e9, yMin = 1e9; bodyIdx.forEach(i => { yTop = Math.max(yTop, P[i][1]); yMin = Math.min(yMin, P[i][1]); });
  /* échelle d'ensemble figée sur le réglage neutre : un curseur ne doit pas regonfler la tête ni les mains */
  const s0 = S0_FIX || (S0_FIX = (R0.head.o[1] + .11 + B.headR) / (yTop - yMin));
  const Hm = { L: head("upperleg01." + mhSide.L), R: head("upperleg01." + mhSide.R) }, Sm = { L: head("upperarm01." + mhSide.L), R: head("upperarm01." + mhSide.R) };
  const Pm = V.mean([Hm.L, Hm.R]), ShM = V.mean([Sm.L, Sm.R]), syT = .46 / (ShM[1] - Pm[1]), headPivot = head("head");

  /* ---------- 3. proxys ajustés sur le corps MakeHuman (avant remise en pose) ---------- */
  const fit = {}; for (const k in PROX) fit[k] = fitProxy(PROX[k].clo, mh).map(p => V.mul(p, U));
  const shoeMin = Math.min(...fit.shoes.map(p => p[1]));

  /* ---------- 4. repères d'os : MakeHuman (pose d'origine) → kin.js (REST) ---------- */
  const FR = {}, kinB = n => basis(R0[n].x, R0[n].y);
  const put = (n, Om, Mb, s, Ok, Kb) => { FR[n] = { Om, Mb, s, Ok: Ok || R0[n].o, Kb: Kb || kinB(n) }; };
  const sxP = B.hip / Math.abs(Hm.R[0]), sxC = B.sh / Math.abs(Sm.R[0]);
  put("pelvis", [0, Pm[1], Pm[2]], I3, [sxP, syT, s0]);
  put("waist", [0, Pm[1] + .14 / syT, (Pm[2] + ShM[2]) / 2], I3, [(sxP + sxC) / 2, syT, s0]);
  put("chest", [0, Pm[1] + .30 / syT, ShM[2]], I3, [sxC, syT, s0]);
  const neckY = ShM[1] + .08 / syT, headY = neckY + .09 / s0, n1 = head("neck01");
  put("neck", [0, neckY, n1[2]], I3, [s0, s0, s0]);
  put("head", [0, headY, n1[2] + (headPivot[2] - n1[2]) * (headY - n1[1]) / (headPivot[1] - n1[1])], I3, [s0, s0, s0]);
  const angAbout = (A, Bx) => Math.atan2(V.dot(Bx, A[2]), V.dot(Bx, A[0]));   // angle de Bx autour de Y, depuis X vers Z
  const J = {};
  for (const s of ["L", "R"]) {
    const m = mhSide[s], E = head("lowerarm01." + m), W = head("wrist." + m), S = Sm[s];
    const dir = V.norm(V.sub(W, S)), e = V.sub(E, S), pole = V.sub(e, V.mul(dir, V.dot(e, dir))), hinge = V.norm(V.cross(pole, dir));
    const lu = V.len(e), lf = V.len(V.sub(W, E));
    put("uarm" + s, S, basis(hinge, e), [s0 * 1.06, B.ua / lu, s0 * 1.06]);
    const Fm = basis(hinge, V.sub(W, E)); put("farm" + s, E, Fm, [s0 * 1.03, B.fa / lf, s0 * 1.03]);
    const mcp = [2, 3, 4, 5].map(k => head("finger" + k + "-1." + m)), pip = [2, 3, 4, 5].map(k => head("finger" + k + "-2." + m));
    const dip = [2, 3, 4, 5].map(k => head("finger" + k + "-3." + m)), tip = [2, 3, 4, 5].map(k => tail("finger" + k + "-3." + m));
    const Xh = V.sub(mcp[0], mcp[3]), M0 = V.mean(mcp), M1 = V.mean(pip), M2 = V.mean(dip), M3 = V.mean(tip);
    /* torsion de l'avant-bras : de la charnière du coude au travers de la main, des deux côtés */
    const twM = angAbout(Fm, V.norm(Xh)), Kf = kinB("farm" + s), twK = angAbout(Kf, R0["wtw" + s].x);
    [["tw1", .34], ["tw2", .67], ["wtw", 1]].forEach(([n, k]) => put(n + s, E, rotY(Fm, twM * k), [s0 * 1.03, B.fa / lf, s0 * 1.03], R0["farm" + s].o, rotY(Kf, twK * k)));
    const sh = B.mcp / V.len(V.sub(M0, W));
    put("hand" + s, W, basis(Xh, V.sub(M0, W)), [sh, sh, sh]);
    put("f1" + s, M0, basis(Xh, V.sub(M1, M0)), [sh, B.ph[0] / V.len(V.sub(M1, M0)), sh]);
    put("f2" + s, M1, basis(Xh, V.sub(M2, M1)), [sh, B.ph[1] / V.len(V.sub(M2, M1)), sh]);
    put("f3" + s, M2, basis(Xh, V.sub(M3, M2)), [sh, B.ph[2] / V.len(V.sub(M3, M2)), sh]);

    const H = Hm[s], K = head("lowerleg01." + m), A = head("foot." + m), ld = V.norm(V.sub(A, H));
    const lp = V.sub([0, 0, 1], V.mul(ld, ld[2])), lh = V.norm(V.cross(lp, ld));
    put("thigh" + s, H, basis(lh, V.sub(K, H)), [s0, B.thigh / V.len(V.sub(K, H)), s0]);
    put("shin" + s, K, basis(lh, V.sub(A, K)), [s0, B.shin / V.len(V.sub(A, K)), s0]);
    const ball = V.mean([1, 2, 3, 4, 5].map(k => head("toe" + k + "-1." + m))), F = V.norm([ball[0] - A[0], 0, ball[2] - A[2]]);
    const Fb = basis([F[2], 0, -F[0]], F), sz = R0["foot" + s].o[1] / (A[1] - shoeMin);   // semelle au sol dans la pose de liaison
    put("foot" + s, A, Fb, [s0, s0, sz]);
    put("toe" + s, V.add(V.add(A, V.mul(F, .125 / s0)), [0, -.05 / sz, 0]), Fb, [s0, s0, sz]);
    J[s] = { S, E, W, H, K, A, fdir: V.norm(V.sub(W, E)), flen: lf };
  }
  const applyFrame = (f, p) => { const d = V.sub(p, f.Om), l = [V.dot(d, f.Mb[0]) * f.s[0], V.dot(d, f.Mb[1]) * f.s[1], V.dot(d, f.Mb[2]) * f.s[2]];
    return [f.Ok[0] + f.Kb[0][0] * l[0] + f.Kb[1][0] * l[1] + f.Kb[2][0] * l[2], f.Ok[1] + f.Kb[0][1] * l[0] + f.Kb[1][1] * l[1] + f.Kb[2][1] * l[2], f.Ok[2] + f.Kb[0][2] * l[0] + f.Kb[1][2] * l[1] + f.Kb[2][2] * l[2]]; };

  /* ---------- 5. poids de peau : os MakeHuman → os de kin.js ---------- */
  const toKinSide = { [mhSide.L]: "L", [mhSide.R]: "R" };
  function kinWeights(table, pts) {
    const out = pts.map(() => new Map());
    const addW = (i, n, w) => { if (w > 0) out[i].set(n, (out[i].get(n) || 0) + w); };
    for (const bone in table) {
      const m = /^(.*)\.([LR])$/.exec(bone), nm = m ? m[1] : bone, s = m ? toKinSide[m[2]] : "", fg = /^finger[2-5]-(\d)$/.exec(nm);
      for (const [i, w] of table[bone]) {
        if (nm === "root" || nm === "pelvis") addW(i, "pelvis", w);
        else if (/^spine/.test(nm)) { const h = (pts[i][1] - Pm[1]) * syT, a = sm((h - .04) / .12), b = sm((h - .17) / .14);
          addW(i, "pelvis", w * (1 - a)); addW(i, "waist", w * a * (1 - b)); addW(i, "chest", w * a * b); }
        else if (/^(clavicle|shoulder01|breast)$/.test(nm)) addW(i, "chest", w);
        else if (/^neck/.test(nm)) addW(i, "neck", w);
        else if (/^upperarm/.test(nm)) addW(i, "uarm" + s, w);
        else if (/^lowerarm/.test(nm)) { const j = J[s], t = V.dot(V.sub(pts[i], j.E), j.fdir) / j.flen, q = Math.max(0, Math.min(1, (t - .12) / .76)) * 3, k0 = Math.min(2, Math.floor(q)), k = q - k0, n = ["farm", "tw1", "tw2", "wtw"];
          addW(i, n[k0] + s, w * (1 - k)); addW(i, n[k0 + 1] + s, w * k); }
        else if (/^(wrist|metacarpal\d|finger1-\d)$/.test(nm)) addW(i, "hand" + s, w);
        else if (fg) addW(i, "f" + fg[1] + s, w);
        else if (/^upperleg/.test(nm)) addW(i, "thigh" + s, w);
        else if (/^lowerleg/.test(nm)) addW(i, "shin" + s, w);
        else if (nm === "foot") addW(i, "foot" + s, w);
        else if (/^toe/.test(nm)) addW(i, "toe" + s, w);
        else addW(i, "head", w);
      }
    }
    return out.map(normW);
  }
  const W0 = kinWeights(mhw, P);
  const blendW = refs => { const Mp = new Map(); refs.forEach(([i, w]) => W0[i].forEach((x, n) => Mp.set(n, (Mp.get(n) || 0) + x * w))); return normW(Mp); };
  const repose = (p, Mp) => { const q = [0, 0, 0]; Mp.forEach((w, n) => { const r = applyFrame(FR[n], p); q[0] += r[0] * w; q[1] += r[1] * w; q[2] += r[2] * w; }); return q; };

  /* ---------- sources : positions en pose kin, normales, poids ---------- */
  const src = { body: { mh: P, pos: P.map((p, i) => repose(p, W0[i])), wts: W0, faces: bodyFaces, uvs: base.vt } };
  for (const k in PROX) {
    const px = PROX[k], own = px.clo.keys.vertexboneweights_file;   // rigide sur trois sommets (chaussures) : le proxy livre ses poids
    const wts = own ? kinWeights(JSON.parse(fs.readFileSync(px.dir + "/" + own, "utf8")).weights, fit[k])
      : px.clo.refs.map(r => blendW([[r.v[0], r.w[0]], [r.v[1], r.w[1]], [r.v[2], r.w[2]]].filter(x => x[1] !== 0)));
    src[k] = { mh: fit[k], pos: fit[k].map((p, i) => repose(p, wts[i])), wts, faces: px.obj.faces, uvs: px.obj.vt };
  }
  for (const k in src) src[k].nrm = faceNormals(src[k].pos, src[k].faces);
  return { src, P, Pm, ShM, J, jtail: tail, jhead: head, mhSide };
}

/* ================= parties (choisies une fois, sur le réglage neutre) ================= */
const G0 = geometry({}), defs = [];
const part = (name, mat, source, faces, o) => defs.push(Object.assign({ name, mat, src: source, faces, puff: 0 }, o || {}));
const del = new Set(PROX.shoes.clo.del);
const cutY = G0.Pm[1] - CFG.shortsCut * V.len(V.sub(G0.J.L.K, G0.J.L.H));
{ /* tenue : le tee et le jean sont deux composantes du même fichier ; le jean est coupé en short. Gonflés de 4 mm : la peau ne perce plus aux plis. */
  const px = PROX.suit, mhp = G0.src.suit.mh, comp = components(px.obj.v.length, px.obj.faces), top = new Map();
  px.obj.v.forEach((_, i) => { const c = comp(i); top.set(c, Math.max(top.get(c) ?? -1e9, mhp[i][1])); });
  const isTee = c => top.get(c) > G0.ShM[1] - .12;
  const tee = px.obj.faces.filter(f => isTee(comp(f.vi[0])));
  part("tee", "tee", "suit", tee, { puff: .004 });
  part("shorts", "shorts", "suit", px.obj.faces.filter(f => !isTee(comp(f.vi[0])) && f.vi.every(i => mhp[i][1] >= cutY)), { puff: .004 });
  /* ceinture de force : bande du tee à la taille, 7 cm */
  const y0 = G0.Pm[1] + .035, y1 = G0.Pm[1] + .105;
  part("belt", "belt", "suit", tee.filter(f => f.vi.every(i => mhp[i][1] > y0 && mhp[i][1] < y1)), { puff: .010, opt: "belt" });
  px.clo.del.forEach(i => { if (G0.P[i][1] > cutY + .02) del.add(i); });
}
{ /* chaussures : la chaussette est une composante à part (elle garde sa couleur) */
  const px = PROX.shoes, mhp = G0.src.shoes.mh, comp = components(px.obj.v.length, px.obj.faces), info = new Map();
  px.obj.v.forEach((_, i) => { const c = comp(i), o = info.get(c) || { n: 0, top: -1e9, lo: 1e9 }; o.n++; o.top = Math.max(o.top, mhp[i][1]); o.lo = Math.min(o.lo, mhp[i][1]); info.set(c, o); });
  const ankle = G0.J.L.A[1], isSock = c => info.get(c).top > ankle + .05;
  if (VERB) info.forEach((o, c) => console.log("chaussure, composante", c, o.n, "sommets, y", (o.lo - ankle).toFixed(3), "→", (o.top - ankle).toFixed(3), isSock(c) ? "chaussette" : ""));
  part("shoes", "shoes", "shoes", px.obj.faces.filter(f => !isSock(comp(f.vi[0]))));
  part("socks", "socks", "shoes", px.obj.faces.filter(f => isSock(comp(f.vi[0]))));
}
for (const k in CFG.hair) part("hair-" + k, "hair-" + k, "hair-" + k, PROX["hair-" + k].obj.faces, { opt: "hair:" + k });
part("brows", "brows", "brows", PROX.brows.obj.faces); part("lashes", "lashes", "lashes", PROX.lashes.obj.faces); part("eyes", "eyes", "eyes", PROX.eyes.obj.faces);
part("body", "skin", "body", bodyFaces.filter(f => !f.vi.every(i => del.has(i))));

/* coques tirées de la peau : alpha par sommet rangé dans u (texture dégradée à l'exécution) */
function shell(name, mat, alphaOf, puff, opt) {
  const a = new Map(), al = i => { if (!a.has(i)) a.set(i, Math.max(0, Math.min(1, alphaOf(i)))); return a.get(i); };
  const faces = bodyFaces.filter(f => !f.vi.every(i => del.has(i)) && f.vi.some(i => al(i) > .03));
  part(name, mat, "body", faces, { puff, opt, uv: i => [al(i), .5] });
  if (VERB) console.log(name, faces.length, "faces");
}
{
  const { P, src, jtail, jhead } = G0, N = src.body.nrm, W = src.body.wts;
  const headish = i => (W[i].get("head") || 0) + (W[i].get("neck") || 0) > .6;
  const hc = jhead("head"), out = i => V.dot(N[i], V.norm([P[i][0], (P[i][1] - hc[1]) * .3, P[i][2] - (hc[2] + .03)])) > .15;   // face tournée vers l'extérieur du crâne
  /* genouillères : manchon de 22 cm centré sur le genou */
  shell("knee", "knee", i => { let best = 0; for (const s of ["L", "R"]) { const j = G0.J[s], w = (W[i].get("thigh" + s) || 0) + (W[i].get("shin" + s) || 0) + (W[i].get("kneeH" + s) || 0);
    if (w > .9 && Math.abs(P[i][1] - j.K[1]) < .11) best = 1; } return best; }, .006, "sleeves");
  /* barbe : joues sous la ligne bouche → oreille, menton, moustache ; lèvres exclues */
  const up = jtail("oris05"), lo = jtail("oris01"), sub = jtail("special01"), chin = jhead("special04"), jaw = jhead("jaw");
  const yM = (up[1] + lo[1]) / 2, mw = Math.abs(jtail("levator05.L")[0]) + .004, lipH = (up[1] - lo[1]) / 2 + .0075;
  const beard = i => {
    if (!headish(i) || !out(i)) return 0;
    const [x, y, z] = P[i], ax = Math.abs(x), front = sm((z - (jaw[2] - .03)) / .025);
    const k = Math.max(0, Math.min(1, (up[2] - .02 - z) / (up[2] - .02 - jaw[2])));           // 0 devant, 1 à la charnière de la mâchoire
    const yCheek = yM + .004 + k * (jaw[1] + .03 - yM);
    let a = sm((yCheek - y) / .012) * front * sm((y - (chin[1] - .03)) / .022);
    const lips = ax < mw && Math.abs(y - yM) < lipH * (1 - .55 * ax / mw) && z > up[2] - .03;
    const stache = sm((mw + .006 - ax) / .006) * sm((y - (yM + lipH * .7)) / .004) * sm((sub[1] + .004 - y) / .004) * (z > up[2] - .03 ? 1 : 0);
    if (lips) a = 0;
    return Math.max(a, stache);
  };
  shell("beard-courte", "stubble", i => beard(i) * .62, .0008, "beard:courte");
  shell("beard-pleine", "beard", beard, .0022, "beard:pleine");
  /* crâne rasé : la peau à moins de 2 cm d'une coupe, au-dessus de la ligne des cheveux */
  const hp = Object.keys(G0.src).filter(k => /^(hair-|scalp$)/.test(k)).flatMap(k => G0.src[k].mh);   // toutes les coupes : aucune ne couvre le crâne à elle seule
  const eyeY = jhead("eye.L")[1], hairline = z => { const k = Math.max(0, Math.min(1, (z - (jaw[2] + .005)) / .045)); return eyeY - .012 + k * .085; };   // des pattes (oreille) au front
  shell("scalp", "stubble", i => { if (!headish(i) || !out(i) || P[i][1] < jaw[1] + .02) return 0; const hl = sm((P[i][1] - hairline(P[i][2])) / .012); if (!hl) return 0; let d = 1e9; for (const q of hp) { const dx = q[0] - P[i][0], dy = q[1] - P[i][1], dz = q[2] - P[i][2], e = dx * dx + dy * dy + dz * dz; if (e < d) d = e; }
    return sm((.017 - Math.sqrt(d)) / .009) * .62 * hl; }, .0008, "hair:ras");
}

/* bandeau : ellipse de la tête (peau + coupe) à 4 cm au-dessus des sourcils, construite à l'exécution */
const band = {};
{
  const yb = Math.max(...G0.src.brows.pos.map(p => p[1])) + .034, HB = R0.head.o;
  const slab = (pts, m) => pts.forEach(p => { if (Math.abs(p[1] - yb) < .014) { m.x = Math.max(m.x, Math.abs(p[0])); m.z1 = Math.max(m.z1, p[2]); m.z0 = Math.min(m.z0, p[2]); } });
  const skin = G0.src.body.pos.filter((_, i) => bodyIdx.has(i) && (G0.src.body.wts[i].get("head") || 0) > .9);
  for (const k of ["ras", ...Object.keys(CFG.hair)]) { const m = { x: 0, z0: 1e9, z1: -1e9 }; slab(skin, m); if (k !== "ras") slab(G0.src["hair-" + k].pos, m);
    band[k] = { y: +(yb - HB[1]).toFixed(4), cz: +((m.z0 + m.z1) / 2 - HB[2]).toFixed(4), rx: +m.x.toFixed(4), rz: +((m.z1 - m.z0) / 2).toFixed(4) }; }
}

/* ================= positions d'une partie pour une géométrie ================= */
const partPos = (G, d) => { const s = G.src[d.src]; return i => d.puff ? [s.pos[i][0] + s.nrm[i][0] * d.puff, s.pos[i][1] + s.nrm[i][1] * d.puff, s.pos[i][2] + s.nrm[i][2] * d.puff] : s.pos[i]; };

/* os d'appoint à mi-rotation, pour l'exécution seulement (au repos ils ne changent rien) */
const HELP = [["shH", "chest", ["uarm"]], ["elbH", "uarm", ["farm", "tw1"]], ["hipH", "pelvis", ["thigh"]], ["kneeH", "thigh", ["shin"]]];
function withHelpers(M) {
  const o = new Map(M);
  for (const s of ["L", "R"]) for (const [h, a, bs] of HELP) {
    const an = a === "chest" || a === "pelvis" ? a : a + s, wa = o.get(an) || 0, wb = bs.reduce((t, b) => t + (o.get(b + s) || 0), 0);
    if (wa < 1e-4 || wb < 1e-4) continue;
    const m = Math.min(wa, wb) * .9;   // part cédée à l'os d'appoint, prise à parts égales des deux côtés
    o.set(an, wa - m / 2); bs.forEach(b => { const w = o.get(b + s) || 0; if (w) o.set(b + s, w - (m / 2) * w / wb); }); o.set(h + s, (o.get(h + s) || 0) + m);
  }
  return o;
}

/* ================= export ================= */
const HELPERS = ["shH", "elbH", "tw1", "tw2", "hipH", "kneeH"];
const names = Object.keys(R0); ["L", "R"].forEach(s => HELPERS.forEach(h => names.push(h + s)));
const bIndex = {}; names.forEach((n, i) => bIndex[n] = i);
fs.mkdirSync(OUT, { recursive: true });
const chunks = []; let off = 0;
const push = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - b.length % 4) % 4, o = off; chunks.push(b); if (pad) chunks.push(Buffer.alloc(pad)); off += b.length + pad; return o; };
const meta = { version: 2, bones: names, morphs: VARIANTS.map(v => v[0]), band, parts: [] };
const GV = VARIANTS.map(([, set]) => geometry(set));
let yLo = 1e9, yHi = -1e9, morphBytes = 0;
for (const d of defs) {
  const S = G0.src[d.src], at = partPos(G0, d), key = new Map(), vs = [], idx = [];
  const vert = (vi, ti) => { const k = vi + "/" + ti; let n = key.get(k); if (n == null) { n = vs.length; key.set(k, n); vs.push([vi, ti]); } return n; };
  d.faces.forEach(f => { for (let k = 1; k < f.vi.length - 1; k++) idx.push(vert(f.vi[0], f.ti[0]), vert(f.vi[k], f.ti[k]), vert(f.vi[k + 1], f.ti[k + 1])); });
  const n = vs.length; if (!n) throw new Error("partie vide : " + d.name);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], P0 = vs.map(([vi]) => at(vi));
  P0.forEach(p => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } });
  yLo = Math.min(yLo, lo[1]); yHi = Math.max(yHi, hi[1]);
  const pos = new Int16Array(n * 3), nrm = new Int8Array(n * 4), uv = new Uint16Array(n * 2), ji = new Uint8Array(n * 4), jw = new Uint8Array(n * 4);
  /* sommets soudés (même sommet d'origine) : sert à recalculer des normales lisses quand un curseur bouge */
  const wkey = new Map(), weld = new Uint16Array(n); vs.forEach(([vi], i) => { if (!wkey.has(vi)) wkey.set(vi, wkey.size); weld[i] = wkey.get(vi); });
  vs.forEach(([vi, ti], i) => {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = Math.round(((P0[i][k] - lo[k]) / (hi[k] - lo[k] || 1)) * 65535 - 32768); nrm[i * 4 + k] = Math.round(S.nrm[vi][k] * 127); }
    const t = d.uv ? d.uv(vi) : S.uvs[ti] || [0, 0]; uv[i * 2] = Math.round(Math.max(0, Math.min(1, t[0])) * 65535); uv[i * 2 + 1] = Math.round(Math.max(0, Math.min(1, t[1])) * 65535);
    const w = [...withHelpers(S.wts[vi])].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, x) => a + x[1], 0); let left = 255;
    w.forEach(([nm, x], k) => { const q = k === w.length - 1 ? left : Math.min(left, Math.round(x / sum * 255)); ji[i * 4 + k] = bIndex[nm]; jw[i * 4 + k] = q; left -= q; });
    if (left > 0) jw[i * 4] += left;
  });
  const p = { name: d.name, mat: d.mat, n, lo: lo.map(x => +x.toFixed(5)), hi: hi.map(x => +x.toFixed(5)), tris: idx.length / 3,
    pos: push(pos), nrm: push(nrm), uv: push(uv), ji: push(ji), jw: push(jw), weld: push(weld), idx: push(new Uint16Array(idx)), morph: {} };
  if (n > 65535) throw new Error(d.name + " : plus de 65 535 sommets");
  if (d.opt) p.opt = d.opt;
  /* écarts des variantes, sur 8 bits avec une échelle par variante ; ignorés sous 0,3 mm */
  GV.forEach((G, m) => { const av = partPos(G, d), dl = new Float32Array(n * 3); let mx = 0;
    vs.forEach(([vi], i) => { const q = av(vi); for (let k = 0; k < 3; k++) { const e = q[k] - P0[i][k]; dl[i * 3 + k] = e; mx = Math.max(mx, Math.abs(e)); } });
    if (mx < .0003) return;
    const q8 = new Int8Array(n * 3); for (let i = 0; i < n * 3; i++) q8[i] = Math.round(dl[i] / mx * 127);
    p.morph[VARIANTS[m][0]] = { o: push(q8), s: +(mx / 127).toFixed(7) }; morphBytes += n * 3; });
  meta.parts.push(p);
}
fs.writeFileSync(OUT + "/athlete.bin", Buffer.concat(chunks));
fs.writeFileSync(OUT + "/athlete.json", JSON.stringify(meta));
console.log(meta.parts.map(p => p.name + " " + p.n + "/" + p.tris + (Object.keys(p.morph).length ? " m" + Object.keys(p.morph).length : "")).join(" · "));
console.log("binaire", (off / 1024).toFixed(0), "Ko, dont variantes", (morphBytes / 1024).toFixed(0), "Ko · y", yLo.toFixed(3), "→", yHi.toFixed(3), "· bandeau", JSON.stringify(band));
