/* Convertisseur « personnage stylisé » → athlète de la Salle (écran test du brief DA, 16/11).
   node tools/athlete-build/hero.mjs [--v]   puis   tools/athlete-build/hero-textures.sh
   Source hors dépôt, dans .hero/ubc/ : pack « Universal Base Characters [Standard] » de Quaternius (CC0),
   https://quaternius.itch.io/universal-base-characters. Sortie : salle/hero/{m,f}.{json,bin}.
   1. corps glTF en T ; 2. poids de peau ramenés aux os de kin.js ; 3. remise dans la pose de liaison de kin.js (REST),
   longueurs de segments ramenées à BODY ; 4. tenue taillée dans le corps lui-même (mêmes sommets, mêmes poids que la
   peau : elle ne peut ni se déchirer ni laisser passer la peau), découpée net le long des ourlets, lissée et décollée ;
   5. chaussures construites ici ; 6. coupes, barbe, sourcils, yeux du pack, fixés à la tête ; 7. export binaire compact. */
import fs from "node:fs";
import path from "node:path";
import { solve, REST, BODY as B } from "../../salle/kin.js";
import { V, basis, rotY, sm } from "./lib.mjs";
import { loadGltf } from "./gltf.mjs";

const ROOT = path.resolve(import.meta.dirname, "../.."), SRC = ROOT + "/.hero/ubc", OUT = ROOT + "/salle/hero";
const VERB = process.argv.includes("--v");
const HAIRDIR = SRC + "/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/";
const CH = {
  m: { file: "Superhero_Male_FullBody", hair: { court: "Hair_SimpleParted", ras: "Hair_Buzzed" }, beard: "Hair_Beard", outfit: "tee" },
  f: { file: "Superhero_Female_FullBody", hair: { chignons: "Hair_Buns", long: "Hair_Long", ras: "Hair_BuzzedFemale" }, outfit: "bra" }
};
const S0 = solve(REST), R0 = S0.bones, I3 = basis([1, 0, 0], [0, 1, 0]);
const normW = M => { let t = 0; M.forEach(w => t += w); if (t > 0) M.forEach((w, n) => M.set(n, w / t)); return M; };
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;

/* ---------- maillage : sommets (position, normale, uv, poids) + outils de découpe ---------- */
class Mesh {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.wts = []; }
  add(p, n, uv, w) { this.pos.push(p); this.nrm.push(n); this.uv.push(uv); this.wts.push(w); return this.pos.length - 1; }
  lerp(a, b, t) { const w = new Map(); this.wts[a].forEach((x, k) => w.set(k, x * (1 - t))); this.wts[b].forEach((x, k) => w.set(k, (w.get(k) || 0) + x * t));
    return this.add(V.lerp(this.pos[a], this.pos[b], t), V.norm(V.lerp(this.nrm[a], this.nrm[b], t)), [this.uv[a][0] + (this.uv[b][0] - this.uv[a][0]) * t, this.uv[a][1] + (this.uv[b][1] - this.uv[a][1]) * t], w); }
  /* copie des seuls sommets utilisés par ces faces */
  extract(faces) { const o = new Mesh(), map = new Map(); o.src = [];
    const f = faces.map(F => F.map(i => { if (!map.has(i)) { map.set(i, o.add(this.pos[i].slice(), this.nrm[i].slice(), this.uv[i].slice(), new Map(this.wts[i]))); o.src.push(i); } return map.get(i); }));
    return { mesh: o, faces: f }; }
  weld() { const key = new Map(); return this.pos.map(p => { const k = Math.round(p[0] * 2e4) + "," + Math.round(p[1] * 2e4) + "," + Math.round(p[2] * 2e4); if (!key.has(k)) key.set(k, key.size); return key.get(k); }); }
}
/* coupe les faces le long de f = 0 : { pos : côté f ≥ 0, neg : l'autre }, arêtes coupées net */
function split(M, faces, f) {
  const val = new Map(), fv = i => { if (!val.has(i)) val.set(i, f(M.pos[i], i)); return val.get(i); }, cut = new Map();
  const mid = (a, b) => { const k = a < b ? a + "_" + b : b + "_" + a; if (cut.has(k)) return cut.get(k); const n = M.lerp(a, b, fv(a) / (fv(a) - fv(b))); val.set(n, 0); cut.set(k, n); return n; };
  const pos = [], neg = [];
  for (const F of faces) { const s = F.map(i => fv(i) >= 0), n = s[0] + s[1] + s[2];
    if (n === 3) pos.push(F); else if (n === 0) neg.push(F);
    else { const l = n === 1 ? s.indexOf(true) : s.indexOf(false), a = F[l], b = F[(l + 1) % 3], c = F[(l + 2) % 3], ab = mid(a, b), ca = mid(c, a);
      (n === 1 ? pos : neg).push([a, ab, ca]); (n === 1 ? neg : pos).push([ab, b, c], [ab, c, ca]); } }
  return { pos, neg, fv };
}
const faceNormals = (pos, faces, weld) => { const acc = new Map();
  faces.forEach(([a, b, c]) => { const n = V.cross(V.sub(pos[b], pos[a]), V.sub(pos[c], pos[a])); [a, b, c].forEach(i => { const w = weld[i], o = acc.get(w) || [0, 0, 0]; o[0] += n[0]; o[1] += n[1]; o[2] += n[2]; acc.set(w, o); }); });
  return pos.map((_, i) => V.norm(acc.get(weld[i]) || [0, 1, 0])); };

function build(key) {
  const c = CH[key], g = loadGltf(SRC + "/Base Characters/Godot - UE/" + c.file + ".gltf"), J = g.joints;
  const bodyM = g.meshes.find(m => m.pos.length > 5000), eyesM = g.meshes.find(m => m.node === "Eyes"), browsM = g.meshes.find(m => m.node === "Eyebrows");
  const sfx = J.upperarm_l[0] < 0 ? { L: "_l", R: "_r" } : { L: "_r", R: "_l" };   // kin « L » est en x < 0
  const P = bodyM.pos;
  let yTop = -1e9, yMin = 1e9; P.forEach(p => { yTop = Math.max(yTop, p[1]); yMin = Math.min(yMin, p[1]); });
  const s0 = (R0.head.o[1] + .11 + B.headR) / (yTop - yMin);

  /* ---------- repères d'os : modèle (pose en T) → kin.js (REST) ---------- */
  const Hm = { L: J["thigh" + sfx.L], R: J["thigh" + sfx.R] }, Sm = { L: J["upperarm" + sfx.L], R: J["upperarm" + sfx.R] };
  const Pm = V.mean([Hm.L, Hm.R]), ShM = V.mean([Sm.L, Sm.R]), syT = .46 / (ShM[1] - Pm[1]);
  const FR = {}, kinB = n => basis(R0[n].x, R0[n].y);
  const put = (n, Om, Mb, s, Ok, Kb) => { FR[n] = { Om, Mb, s, Ok: Ok || R0[n].o, Kb: Kb || kinB(n) }; };
  /* le torse ne prend qu'une partie de l'écart de largeur d'épaules : le reste se répartit dans le deltoïde */
  const sxP = B.hip / Math.abs(Hm.R[0]), sxC = s0 + (B.sh / Math.abs(Sm.R[0]) - s0) * .55;
  put("pelvis", [0, Pm[1], Pm[2]], I3, [sxP, syT, s0]);
  put("waist", [0, Pm[1] + .14 / syT, (Pm[2] + ShM[2]) / 2], I3, [(sxP + sxC) / 2, syT, s0]);
  put("chest", [0, Pm[1] + .30 / syT, ShM[2]], I3, [sxC, syT, s0]);
  const neckY = ShM[1] + .08 / syT, headY = neckY + .09 / s0, n1 = J.neck_01, hp = J.Head;
  put("neck", [0, neckY, n1[2]], I3, [s0, s0, s0]);
  put("head", [0, headY, n1[2] + (hp[2] - n1[2]) * (headY - n1[1]) / (hp[1] - n1[1])], I3, [s0, s0, s0]);
  const angAbout = (A, Bx) => Math.atan2(V.dot(Bx, A[2]), V.dot(Bx, A[0]));
  const JJ = {}, GIRTH = 1.07;
  for (const s of ["L", "R"]) {
    const m = sfx[s], E = J["lowerarm" + m], W = J["hand" + m], S = Sm[s];
    const dir = V.norm(V.sub(W, S)), e = V.sub(E, S); let pole = V.sub(e, V.mul(dir, V.dot(e, dir)));
    if (V.len(pole) < .002) pole = [0, 0, -1];                                  // bras tendu : le coude pointe vers l'arrière
    const hinge = V.norm(V.cross(pole, dir)), lu = V.len(e), lf = V.len(V.sub(W, E)), sg = s0 * GIRTH;
    put("uarm" + s, S, basis(hinge, e), [sg, B.ua / lu, sg]);
    const Fm = basis(hinge, V.sub(W, E)); put("farm" + s, E, Fm, [sg, B.fa / lf, sg]);
    const fj = k => ["index", "middle", "ring", "pinky"].map(f => J[f + "_0" + k + (k === 4 ? "_leaf" : "") + m]);
    const mcp = fj(1), M0 = V.mean(mcp), M1 = V.mean(fj(2)), M2 = V.mean(fj(3)), M3 = V.mean(fj(4)), Xh = V.sub(mcp[0], mcp[3]);
    const twM = angAbout(Fm, V.norm(Xh)), Kf = kinB("farm" + s), twK = angAbout(Kf, R0["wtw" + s].x);
    [["tw1", .34], ["tw2", .67], ["wtw", 1]].forEach(([n, k]) => put(n + s, E, rotY(Fm, twM * k), [sg, B.fa / lf, sg], R0["farm" + s].o, rotY(Kf, twK * k)));
    const sh = B.mcp / V.len(V.sub(M0, W));
    put("hand" + s, W, basis(Xh, V.sub(M0, W)), [sh, sh, sh]);
    put("f1" + s, M0, basis(Xh, V.sub(M1, M0)), [sh, B.ph[0] / V.len(V.sub(M1, M0)), sh]);
    put("f2" + s, M1, basis(Xh, V.sub(M2, M1)), [sh, B.ph[1] / V.len(V.sub(M2, M1)), sh]);
    put("f3" + s, M2, basis(Xh, V.sub(M3, M2)), [sh, B.ph[2] / V.len(V.sub(M3, M2)), sh]);
    const H = Hm[s], K = J["calf" + m], A = J["foot" + m], ld = V.norm(V.sub(A, H));
    const lp = V.sub([0, 0, 1], V.mul(ld, ld[2])), lh = V.norm(V.cross(lp, ld));
    put("thigh" + s, H, basis(lh, V.sub(K, H)), [s0, B.thigh / V.len(V.sub(K, H)), s0]);
    put("shin" + s, K, basis(lh, V.sub(A, K)), [s0, B.shin / V.len(V.sub(A, K)), s0]);
    const ball = J["ball" + m], F = V.norm([ball[0] - A[0], 0, ball[2] - A[2]]), Fb = basis([F[2], 0, -F[0]], F);
    put("foot" + s, A, Fb, [s0, s0, s0]);
    put("toe" + s, V.add(V.add(A, V.mul(F, .125 / s0)), [0, -.05 / s0, 0]), Fb, [s0, s0, s0]);
    JJ[s] = { S, E, W, H, K, A, fdir: V.norm(V.sub(W, E)), flen: lf };
  }
  const applyFrame = (f, p) => { const d = V.sub(p, f.Om), l = [V.dot(d, f.Mb[0]) * f.s[0], V.dot(d, f.Mb[1]) * f.s[1], V.dot(d, f.Mb[2]) * f.s[2]];
    return [f.Ok[0] + f.Kb[0][0] * l[0] + f.Kb[1][0] * l[1] + f.Kb[2][0] * l[2], f.Ok[1] + f.Kb[0][1] * l[0] + f.Kb[1][1] * l[1] + f.Kb[2][1] * l[2], f.Ok[2] + f.Kb[0][2] * l[0] + f.Kb[1][2] * l[1] + f.Kb[2][2] * l[2]]; };
  const turn = (f, n) => { const l = [V.dot(n, f.Mb[0]), V.dot(n, f.Mb[1]), V.dot(n, f.Mb[2])];
    return [f.Kb[0][0] * l[0] + f.Kb[1][0] * l[1] + f.Kb[2][0] * l[2], f.Kb[0][1] * l[0] + f.Kb[1][1] * l[1] + f.Kb[2][1] * l[2], f.Kb[0][2] * l[0] + f.Kb[1][2] * l[1] + f.Kb[2][2] * l[2]]; };
  const repose = (p, Mp) => { const q = [0, 0, 0]; Mp.forEach((w, n) => { const r = applyFrame(FR[n], p); q[0] += r[0] * w; q[1] += r[1] * w; q[2] += r[2] * w; }); return q; };
  const reposeN = (n, Mp) => { const q = [0, 0, 0]; Mp.forEach((w, b) => { const r = turn(FR[b], n); q[0] += r[0] * w; q[1] += r[1] * w; q[2] += r[2] * w; }); return V.norm(q); };

  /* ---------- poids de peau : os du modèle → os de kin.js ---------- */
  const toKin = { [sfx.L]: "L", [sfx.R]: "R" };
  function kinW(Mp, p) {
    const o = new Map(), add = (n, w) => { if (w > 0) o.set(n, (o.get(n) || 0) + w); };
    Mp.forEach((w, bone) => {
      const m = /^(.*)(_[lr])$/.exec(bone), nm = m ? m[1] : bone, s = m ? toKin[m[2]] : "", fg = /^(index|middle|ring|pinky)_0(\d)/.exec(nm);
      if (nm === "root" || nm === "pelvis") add("pelvis", w);
      else if (/^spine/.test(nm)) { const h = (p[1] - Pm[1]) * syT, a = sm((h - .04) / .12), b = sm((h - .17) / .14); add("pelvis", w * (1 - a)); add("waist", w * a * (1 - b)); add("chest", w * a * b); }
      else if (nm === "clavicle") add("chest", w);
      else if (/^neck/.test(nm)) add("neck", w);
      else if (nm === "Head") add("head", w);
      else if (nm === "upperarm") add("uarm" + s, w);
      else if (nm === "lowerarm") { const j = JJ[s], t = V.dot(V.sub(p, j.E), j.fdir) / j.flen, q = clamp01((t - .12) / .76) * 3, k0 = Math.min(2, Math.floor(q)), k = q - k0, n = ["farm", "tw1", "tw2", "wtw"]; add(n[k0] + s, w * (1 - k)); add(n[k0 + 1] + s, w * k); }
      else if (nm === "hand" || /^thumb/.test(nm)) add("hand" + s, w);
      else if (fg) add("f" + Math.min(3, +fg[2]) + s, w);
      else if (nm === "thigh") add("thigh" + s, w);
      else if (nm === "calf") add("shin" + s, w);
      else if (nm === "foot") add("foot" + s, w);
      else if (/^ball/.test(nm)) add("toe" + s, w);
      else throw new Error("os inconnu : " + bone);
    });
    return normW(o);
  }
  const fromGltf = (m, shift) => { const o = new Mesh(); m.pos.forEach((p, i) => { const q = shift ? V.add(p, shift) : p; o.add(q, m.nrm[i], m.uv ? m.uv[i] : [0, 0], m.wts ? kinW(m.wts[i], q) : new Map([["head", 1]])); }); return o; };

  /* ---------- parties ---------- */
  const parts = [];   // { name, mat, mesh, faces, opt?, rest? (déjà en pose kin), smooth? (normales recalculées) }
  const pool = fromGltf(bodyM), all = bodyM.faces;
  const thY = Hm.L[1], kneeY = JJ.L.K[1], ankY = JJ.L.A[1], shX = Math.abs(Sm.L[0]), nk = J.neck_01;
  /* une tenue = faces du corps découpées le long d'un champ (f ≥ 0 : dedans), lissées, décollées de la peau */
  function garment(field, o) {
    const cutF = split(pool, all, field).pos, ex = pool.extract(cutF), M = ex.mesh, F = ex.faces, weld = M.weld(), nW = Math.max(...weld) + 1;
    /* normale de peau lissée par sommet soudé */
    const nA = Array.from({ length: nW }, () => [0, 0, 0]); M.nrm.forEach((n, i) => { const a = nA[weld[i]]; a[0] += n[0]; a[1] += n[1]; a[2] += n[2]; });
    const nS = nA.map(V.norm), nb = Array.from({ length: nW }, () => new Set()), edge = new Map();
    F.forEach(f => { for (let k = 0; k < 3; k++) { const a = weld[f[k]], b = weld[f[(k + 1) % 3]]; if (a === b) continue; nb[a].add(b); nb[b].add(a); const e = a < b ? a + "_" + b : b + "_" + a; edge.set(e, (edge.get(e) || 0) + 1); } });
    const border = new Set(); edge.forEach((n, e) => { if (n === 1) e.split("_").forEach(x => border.add(+x)); });
    let cur = Array(nW); M.pos.forEach((p, i) => cur[weld[i]] = p.slice()); const orig = cur.map(p => p.slice());
    for (let it = 0; it < (o.smooth || 0); it++) { const nx = cur.map((p, w) => { if (border.has(w) || !nb[w].size) return p; const m = [0, 0, 0]; nb[w].forEach(q => { m[0] += cur[q][0]; m[1] += cur[q][1]; m[2] += cur[q][2]; }); return V.lerp(p, V.mul(m, 1 / nb[w].size), .5); }); cur = nx; }
    /* le tissu ne rentre jamais dans la peau : écart le long de la normale, au moins « puff » */
    const out = orig.map((p, w) => { const pf = o.puff(p), d = Math.max(0, V.dot(V.sub(cur[w], p), nS[w])) * (border.has(w) ? 0 : 1); return V.add(p, V.mul(nS[w], pf + d)); });
    M.pos = M.pos.map((_, i) => out[weld[i]]);
    /* retour d'ourlet : le bord revient contre la peau, le tissu a une épaisseur */
    const rim = new Map(), rv = i => { if (!rim.has(i)) rim.set(i, M.add(V.add(orig[weld[i]], V.mul(nS[weld[i]], .0012)), M.nrm[i], M.uv[i], new Map(M.wts[i]))); return rim.get(i); };
    const rimF = []; F.forEach(f => { for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3], wa = weld[a], wb = weld[b], e = wa < wb ? wa + "_" + wb : wb + "_" + wa; if (edge.get(e) === 1) rimF.push([b, a, rv(a)], [b, rv(a), rv(b)]); } });
    return { M, F, rimF, fieldOf: i => field(pool.pos[M.src[i]] || [0, 0, 0], M.src[i]) };
  }
  const drop = [];   // champs « sous la tenue » : la peau y est retirée
  const addGarment = (name, mat, field, o, trims) => {
    const G = garment(field, o); drop.push(field);
    let rest = G.F.concat(G.rimF);
    (trims || []).forEach(([tn, tm, tf]) => { const sp = split(G.M, rest, p => -tf(p)); parts.push({ name: tn, mat: tm, mesh: G.M, faces: sp.neg, smooth: true, opt: o.opt }); rest = sp.pos; });
    parts.push({ name, mat, mesh: G.M, faces: rest, smooth: true, opt: o.opt });
  };
  const ell = (p, c, r) => (Math.hypot((p[0] - c[0]) / r[0], (p[1] - c[1]) / r[1], (p[2] - c[2]) / r[2]) - 1) * Math.min(r[0], r[1], r[2]);
  const legOnly = i => { let w = 0; pool.wts[i].forEach((x, n) => { if (/^(pelvis|waist|thigh|shin|foot|toe)/.test(n)) w += x; }); return w > .5; };

  /* short : ceinture contrastée, jambes un peu évasées */
  const waistY = thY + (key === "f" ? .13 : .085), hemS = key === "f" ? thY - .15 : kneeY + .14;
  const shortsF = (p, i) => i != null && i < P.length && !legOnly(i) ? -1 : Math.min(waistY - p[1], p[1] - hemS);
  addGarment("shorts", "shorts", shortsF, { smooth: 3, puff: p => .005 + (key === "f" ? .003 : .012) * sm((waistY - .06 - p[1]) / .2) },
    [["waistband", "trim", p => p[1] - (waistY - .032)]]);
  /* haut */
  if (c.outfit === "tee") {
    const hem = thY - .03, slv = shX + .135, cc = [0, nk[1] + .012, nk[2] + .04], cr = [.074, .05, .082], capY = nk[1] + .02;
    const teeF = p => Math.min(p[1] - hem, slv - Math.abs(p[0]), ell(p, cc, cr), capY - p[1] + Math.max(0, .1 - Math.abs(p[0])) * 0);
    addGarment("top", "top", teeF, { smooth: 2, puff: p => .0045 + .006 * sm((thY + .25 - p[1]) / .2) },
      [["cuff", "trim", p => Math.abs(p[0]) - (slv - .016)], ["collar", "trim", p => .013 - ell(p, cc, cr)]]);
  } else {
    const hem = J.spine_03[1] - .055, cc = [0, nk[1] + .0, nk[2] + .05], cr = [.068, .1, .09], capY = nk[1] - .012;
    const hole = p => Math.min(...["L", "R"].map(s => ell(p, V.add(Sm[s], [0, -.01, .0]), [.062, .1, .12])));
    const braF = p => Math.min(p[1] - hem, ell(p, cc, cr), capY - p[1], hole(p), shX - .012 - Math.abs(p[0]));
    addGarment("top", "top", braF, { smooth: 2, puff: () => .0045 }, [["band", "trim", p => (hem + .028) - p[1]]]);
  }
  /* chaussettes basses (le pied nu disparaît dans la chaussure) */
  const sockTop = ankY + .075, sockF = (p, i) => i != null && i < P.length && !legOnly(i) ? -1 : Math.min(sockTop - p[1], p[1] - (ankY - .035));
  addGarment("socks", "socks", sockF, { smooth: 1, puff: () => .0035 });
  /* peau : tout sauf ce qui est franchement sous la tenue, et le pied */
  const hidden = i => pool.pos[i][1] < ankY - .012 && legOnly(i) || drop.some(f => f(pool.pos[i], i) > .028);
  parts.push({ name: "body", mat: "skin", mesh: pool, faces: all.filter(f => !f.every(hidden)) });
  parts.push({ name: "eyes", mat: "eyes", mesh: fromGltf(eyesM), faces: eyesM.faces });
  const hmat = m => /Hair_2/.test(m.mat) ? "hair2" : "hair1";   // deux planches de mèches dans le pack
  parts.push({ name: "brows", mat: hmat(browsM), mesh: fromGltf(browsM), faces: browsM.faces, role: "brows" });
  /* coupes et barbe : fixées à la tête ; un fichier fait pour l'autre gabarit est recalé sur l'os de la tête */
  const hairPart = (file, name, mat, opt) => { const h = loadGltf(HAIRDIR + file + ".gltf"), m = h.meshes[0], shift = h.joints.Head ? V.sub(J.Head, h.joints.Head) : null;
    m.wts = null; parts.push({ name, mat: hmat(m), mesh: fromGltf(m, shift && V.len(shift) > 1e-4 ? shift : null), faces: m.faces, opt }); };
  for (const k in c.hair) hairPart(c.hair[k], "hair-" + k, "hair", "hair:" + k);
  if (c.beard) hairPart(c.beard, "beard", "hair", "beard");

  /* ---------- chaussures d'entraînement, construites dans la pose kin ---------- */
  for (const s of ["L", "R"]) {
    const [X, Y, Zb] = kinB("foot" + s), up = Zb[1] > 0 ? Zb : V.mul(Zb, -1), o = R0["foot" + s].o, M = new Mesh(), N = 26, EXP = 2 / 3.0;
    const rings = [[-.070, .016, -.066, -.022], [-.062, .034, -.07, .004], [-.038, .041, -.07, .028], [0, .045, -.07, .036], [.035, .047, -.07, .030], [.075, .050, -.07, .010],
      [.115, .052, -.07, -.012], [.155, .050, -.07, -.026], [.19, .041, -.07, -.036], [.208, .022, -.066, -.046]];
    const W = z => { const t = sm((z - .095) / .05); return new Map([["foot" + s, 1 - t], ["toe" + s, t]].filter(x => x[1] > 0)); };
    const at = (z, x, y) => V.add(V.add(V.add(o, V.mul(Y, z)), V.mul(X, x)), V.mul(up, y));
    rings.forEach(([z, hx, yb, yt]) => { for (let j = 0; j < N; j++) { const th = (j + .5) / N * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
      M.add(at(z, Math.sign(cs) * Math.pow(Math.abs(cs), EXP) * hx, (yb + yt) / 2 + Math.sign(sn) * Math.pow(Math.abs(sn), EXP) * (yt - yb) / 2), [0, 1, 0], [0, 0], W(z)); } });
    const F = []; for (let r = 0; r < rings.length - 1; r++) for (let j = 0; j < N; j++) { const a = r * N + j, b = r * N + (j + 1) % N, c2 = a + N, d = b + N; F.push([a, b, c2], [b, d, c2]); }
    [0, rings.length - 1].forEach(r => { const z = rings[r][0], cI = M.add(at(z, 0, (rings[r][2] + rings[r][3]) / 2), [0, 1, 0], [0, 0], W(z)); for (let j = 0; j < N; j++) F.push([cI, r * N + j, r * N + (j + 1) % N]); });
    const soleY = p => V.dot(V.sub(p, o), up) + .05, sp = split(M, F, soleY);
    parts.push({ name: "shoe" + s, mat: "shoes", mesh: M, faces: sp.pos, rest: true, smooth: true });
    parts.push({ name: "sole" + s, mat: "sole", mesh: M, faces: sp.neg, rest: true, smooth: true });
  }

  /* ---------- remise en pose + export ---------- */
  const HELPERS = ["shH", "elbH", "tw1", "tw2", "hipH", "kneeH"], HELP = [["shH", "chest", ["uarm"]], ["elbH", "uarm", ["farm", "tw1"]], ["hipH", "pelvis", ["thigh"]], ["kneeH", "thigh", ["shin"]]];
  const withHelpers = Mp => { const o = new Map(Mp);
    for (const s of ["L", "R"]) for (const [h, a, bs] of HELP) { const an = a === "chest" || a === "pelvis" ? a : a + s, wa = o.get(an) || 0, wb = bs.reduce((t, b) => t + (o.get(b + s) || 0), 0);
      if (wa < 1e-4 || wb < 1e-4) continue; const m = Math.min(wa, wb) * .9;
      o.set(an, wa - m / 2); bs.forEach(b => { const w = o.get(b + s) || 0; if (w) o.set(b + s, w - (m / 2) * w / wb); }); o.set(h + s, (o.get(h + s) || 0) + m); }
    return o; };
  const names = Object.keys(R0); ["L", "R"].forEach(s => HELPERS.forEach(h => names.push(h + s)));
  const bIndex = {}; names.forEach((n, i) => bIndex[n] = i);
  const chunks = []; let off = 0;
  const push = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - b.length % 4) % 4, o = off; chunks.push(b); if (pad) chunks.push(Buffer.alloc(pad)); off += b.length + pad; return o; };
  const meta = { version: 3, bones: names, parts: [] }, done = new Map();
  for (const d of parts) {
    const M = d.mesh;
    if (!done.has(M)) { const rp = d.rest ? M.pos : M.pos.map((p, i) => repose(p, M.wts[i])); done.set(M, { rp, rn: d.rest ? null : M.nrm.map((n, i) => reposeN(n, M.wts[i])), weld: M.weld() }); }
    const R = done.get(M), map = new Map(), vs = [], idx = [];
    d.faces.forEach(f => f.forEach(i => { if (!map.has(i)) { map.set(i, vs.length); vs.push(i); } idx.push(map.get(i)); }));
    const n = vs.length; if (!n) throw new Error("partie vide : " + d.name); if (n > 65535) throw new Error(d.name + " : trop de sommets");
    const nr = d.smooth ? faceNormals(R.rp, d.faces, R.weld) : R.rn;
    if (d.smooth && !d.rest) { /* normales tournées vers l'extérieur : même sens que la peau */ let dot = 0; vs.forEach(i => { if (i < R.rn.length) dot += V.dot(nr[i], R.rn[i]); }); if (dot < 0) vs.forEach(i => nr[i] = V.mul(nr[i], -1)); }
    if (d.rest) { const cen = V.mean(vs.map(i => R.rp[i])); let dot = 0; vs.forEach(i => dot += V.dot(nr[i], V.sub(R.rp[i], cen))); if (dot < 0) vs.forEach(i => nr[i] = V.mul(nr[i], -1)); }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; vs.forEach(i => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], R.rp[i][k]); hi[k] = Math.max(hi[k], R.rp[i][k]); } });
    const pos = new Int16Array(n * 3), nrm = new Int8Array(n * 4), uv = new Uint16Array(n * 2), ji = new Uint8Array(n * 4), jw = new Uint8Array(n * 4);
    vs.forEach((vi, i) => {
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = Math.round(((R.rp[vi][k] - lo[k]) / (hi[k] - lo[k] || 1)) * 65535 - 32768); nrm[i * 4 + k] = Math.round(nr[vi][k] * 127); }
      const t = M.uv[vi]; uv[i * 2] = Math.round(clamp01(t[0]) * 65535); uv[i * 2 + 1] = Math.round(clamp01(t[1]) * 65535);
      const w = [...withHelpers(M.wts[vi])].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, x) => a + x[1], 0); let left = 255;
      w.forEach(([nm, x], k) => { const q = k === w.length - 1 ? left : Math.min(left, Math.round(x / sum * 255)); ji[i * 4 + k] = bIndex[nm]; jw[i * 4 + k] = q; left -= q; });
      if (left > 0) jw[i * 4] += left;
    });
    const p = { name: d.name, mat: d.mat, n, lo: lo.map(x => +x.toFixed(5)), hi: hi.map(x => +x.toFixed(5)), tris: idx.length / 3, pos: push(pos), nrm: push(nrm), uv: push(uv), ji: push(ji), jw: push(jw), idx: push(new Uint16Array(idx)) };
    if (d.opt) p.opt = d.opt; if (d.role) p.role = d.role;
    meta.parts.push(p);
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(OUT + "/" + key + ".bin", Buffer.concat(chunks)); fs.writeFileSync(OUT + "/" + key + ".json", JSON.stringify(meta));
  console.log(key, "·", meta.parts.map(p => p.name + " " + p.n + "/" + p.tris).join(" · "), "·", (off / 1024).toFixed(0), "Ko");
}
for (const k of Object.keys(CH)) build(k);
