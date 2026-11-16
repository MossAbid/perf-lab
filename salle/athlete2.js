/* ======================= PERF LAB — SALLE : ATHLÈTE RÉALISTE =======================
   Corps humain MakeHuman (CC0), converti par tools/athlete-build/ : maillage, tenue, cheveux et yeux
   sont livrés déjà remis dans la pose de liaison de kin.js (REST), avec des poids de peau exprimés
   sur les os de kin.js. Le squelette et l'animation sont donc ceux de l'athlète procédural
   (athlete.js) : squelette à plat, chaque os reçoit position et orientation de la cinématique inverse.
   loadBody() charge et met en cache géométries et textures ; createAthlete(look) est synchrone ensuite.
   Éditeur « Ton athlète » (look de salle-data.js) :
   - carrure, musculature, tour de taille : écarts de sommets (« variantes » du fichier) ajoutés à la pose
     de liaison, normales recalculées ; les longueurs de segments ne changent jamais ;
   - coupe (trois maillages, ou crâne rasé = coque sur la peau), barbe (coques), ceinture, genouillères :
     parties optionnelles du fichier ; bandeau : anneau construit ici, attaché à l'os de la tête ;
   - teint, cheveux, tenue : couleur des matières.
   =================================================================================== */
import * as T from "./vendor/three.module.min.js";
import { solve, REST } from "./kin.js";

const SIDES = ["L", "R"];
const HELPERS = [   // [nom, os dont il prend l'origine, os a, os b, part de b]
  ["shH", "uarm", "chest", "uarm", .5], ["elbH", "farm", "uarm", "farm", .5],
  ["tw1", "farm", "farm", "wtw", .34], ["tw2", "farm", "farm", "wtw", .67],
  ["hipH", "thigh", "pelvis", "thigh", .5], ["kneeH", "shin", "thigh", "shin", .5]
];
const DEF = { skin: "#e2b596", hair: "#1f1a17", hairStyle: "court", beard: "non", build: .5, muscle: .5, waist: .5,
  tee: "#2b3138", shorts: "#16181b", shoe: "#b8382c", band: false, belt: false, sleeves: false };
const TEX = { skin: "skin.jpg", suitN: "suit_n.jpg", suitAO: "suit_ao.jpg", shoes: "shoes.jpg", brows: "brows.webp", lashes: "lashes.webp", eye: "eye.webp" };
const LINEAR = { suitN: 1, suitAO: 1 };
const url = n => new URL("./body/" + n, import.meta.url).href;

let BODY = null, pending = null;
export const bodyReady = () => !!BODY;
export function loadBody() {
  if (BODY) return Promise.resolve(BODY);
  if (pending) return pending;
  const get = (n, as) => fetch(url(n)).then(r => { if (!r.ok) throw new Error(n + " : " + r.status); return r[as](); });
  const loader = new T.TextureLoader();
  const tex = k => loader.loadAsync(url(TEX[k])).then(t => { if (!LINEAR[k]) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return [k, t]; });
  pending = Promise.all([get("athlete.json", "json"), get("athlete.bin", "arrayBuffer"), Promise.all(Object.keys(TEX).map(tex))]).then(([meta, buf, tx]) => {
    if (meta.version !== 2) throw new Error("athlete.json : version " + meta.version);
    const parts = meta.parts.map(p => {
      const n = p.n, q = new Int16Array(buf, p.pos, n * 3), qn = new Int8Array(buf, p.nrm, n * 4), qu = new Uint16Array(buf, p.uv, n * 2);
      const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p.lo[k] + (q[i * 3 + k] + 32768) / 65535 * (p.hi[k] - p.lo[k]); nrm[i * 3 + k] = qn[i * 4 + k] / 127; }
        uv[i * 2] = qu[i * 2] / 65535; uv[i * 2 + 1] = qu[i * 2 + 1] / 65535;
      }
      const jw = new Uint8Array(buf, p.jw, n * 4); for (let i = 0; i < n * 4; i++) sw[i] = jw[i] / 255;
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nrm, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2));
      g.setAttribute("skinIndex", new T.Uint16BufferAttribute(new Uint8Array(buf, p.ji, n * 4), 4)); g.setAttribute("skinWeight", new T.BufferAttribute(sw, 4));
      g.setIndex(new T.BufferAttribute(new Uint16Array(buf, p.idx, p.tris * 3), 1));
      const morph = {}; for (const k in p.morph) morph[k] = { d: new Int8Array(buf, p.morph[k].o, n * 3), s: p.morph[k].s };
      return { name: p.name, mat: p.mat, opt: p.opt || "", geo: g, weld: new Uint16Array(buf, p.weld, n), morph };
    });
    /* dégradé 0 → 1 : l'alpha par sommet des coques (barbe, crâne rasé) est rangé dans u */
    const ramp = new Uint8Array(256 * 4); for (let i = 0; i < 256; i++) ramp.fill(i, i * 4, i * 4 + 4);
    const rampT = new T.DataTexture(ramp, 256, 1); rampT.magFilter = rampT.minFilter = T.LinearFilter; rampT.needsUpdate = true;
    BODY = { bones: meta.bones, band: meta.band, parts, tex: Object.assign(Object.fromEntries(tx), { ramp: rampT }), hair: {}, loader };
    return BODY;
  }).catch(e => { pending = null; throw e; });
  return pending;
}
/* texture d'une coupe : chargée à la première demande (la matière s'affiche dès qu'elle arrive) */
function hairTex(k) {
  if (!BODY.hair[k]) { const t = BODY.loader.load(url("hair-" + k + ".webp")); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; BODY.hair[k] = t; }
  return BODY.hair[k];
}

const ratio = (hex, ref) => { const a = new T.Color(hex), b = new T.Color(ref); return new T.Color(Math.min(1.6, a.r / b.r), Math.min(1.6, a.g / b.g), Math.min(1.6, a.b / b.b)); };
/* pose de liaison + écarts des curseurs ; normales lissées sur les sommets soudés */
function morphed(p, W) {
  const g = p.geo, src = g.attributes.position.array, n = src.length / 3, pos = new Float32Array(src);
  for (const k in W) { const m = p.morph[k], w = W[k]; if (!m || !w) continue; const d = m.d, s = m.s * w; for (let i = 0; i < n * 3; i++) pos[i] += d[i] * s; }
  const idx = g.index.array, weld = p.weld, acc = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  for (let f = 0; f < idx.length; f += 3) {
    const a = idx[f] * 3, b = idx[f + 1] * 3, c = idx[f + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [idx[f], idx[f + 1], idx[f + 2]]) { const w = weld[v] * 3; acc[w] += nx; acc[w + 1] += ny; acc[w + 2] += nz; }
  }
  for (let i = 0; i < n; i++) { const w = weld[i] * 3, l = Math.hypot(acc[w], acc[w + 1], acc[w + 2]) || 1; nrm[i * 3] = acc[w] / l; nrm[i * 3 + 1] = acc[w + 1] / l; nrm[i * 3 + 2] = acc[w + 2] / l; }
  const o = new T.BufferGeometry();
  o.setAttribute("position", new T.BufferAttribute(pos, 3)); o.setAttribute("normal", new T.BufferAttribute(nrm, 3));
  for (const k of ["uv", "skinIndex", "skinWeight"]) o.setAttribute(k, g.attributes[k]);
  o.setIndex(g.index);
  return o;
}
/* bandeau : anneau en superellipse autour de la tête */
function bandGeo(b) {
  const R = 48, rows = [[-.014, .001], [-.011, .0045], [.011, .0045], [.014, .001]], p = [], idx = [];
  rows.forEach(([dy, d]) => { for (let j = 0; j < R; j++) { const th = j / R * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), e = 2 / 2.3;
    p.push(Math.sign(c) * Math.pow(Math.abs(c), e) * (b.rx + d), b.y + dy, b.cz + Math.sign(s) * Math.pow(Math.abs(s), e) * (b.rz + d)); } });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < R; j++) { const a = i * R + j, a2 = i * R + (j + 1) % R, c = a + R, c2 = a2 + R; idx.push(a, c, a2, a2, c, c2); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function createAthlete(look) {
  if (!BODY) throw new Error("athlete2 : loadBody() d'abord");
  const L0 = Object.assign({}, DEF, look || {}), X = BODY.tex;
  const S0 = solve(REST), R0 = S0.bones, J0 = S0.J;

  /* ---------- os (même ordre que le convertisseur) ---------- */
  const names = Object.keys(R0); SIDES.forEach(s => HELPERS.forEach(h => names.push(h[0] + s)));
  if (names.join() !== BODY.bones.join()) throw new Error("athlete2 : os du fichier ≠ os de kin.js, relancer tools/athlete-build");
  const index = {}; names.forEach((n, i) => index[n] = i);
  const group = new T.Group();
  const bones = names.map(n => { const b = new T.Bone(); b.name = n; group.add(b); return b; });
  const m4 = new T.Matrix4(), Xv = new T.Vector3(), Yv = new T.Vector3(), Zv = new T.Vector3();
  const basisQ = (bx, by, q) => {
    Yv.set(by[0], by[1], by[2]).normalize(); Xv.set(bx[0], bx[1], bx[2]); Xv.addScaledVector(Yv, -Xv.dot(Yv)).normalize(); Zv.crossVectors(Xv, Yv);
    return q.setFromRotationMatrix(m4.makeBasis(Xv, Yv, Zv));
  };
  const restInv = {}, restO = {};
  Object.keys(R0).forEach(n => { restInv[n] = basisQ(R0[n].x, R0[n].y, new T.Quaternion()).invert(); restO[n] = R0[n].o; });
  SIDES.forEach(s => HELPERS.forEach(h => { restO[h[0] + s] = R0[h[1] + s].o; }));
  const skeleton = new T.Skeleton(bones, names.map(n => new T.Matrix4().makeTranslation(-restO[n][0], -restO[n][1], -restO[n][2])));

  /* ---------- matières ---------- */
  const style = L0.hairStyle, hairLin = new T.Color(L0.hair);
  const hairC = hairLin.clone().multiplyScalar(2.3).addScalar(.012);                 // textures de cheveux en gris, luminance moyenne 0,5
  const browC = hairLin.clone().lerp(new T.Color(0xffffff), .3), stubC = hairLin.clone().multiplyScalar(.9).addScalar(.01);
  const std = o => new T.MeshStandardMaterial(Object.assign({ metalness: 0 }, o));
  const cloth = hex => std({ color: hex, roughness: .88, normalMap: X.suitN, aoMap: X.suitAO, aoMapIntensity: .8, side: T.DoubleSide });
  const card = (map, col, o) => std(Object.assign({ map, color: col, roughness: .7, alphaTest: .35, side: T.DoubleSide }, o));
  const coat = (col, o) => std(Object.assign({ color: col, roughness: .92, alphaMap: X.ramp, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, o));
  const MAT = {
    skin: std({ map: X.skin, color: ratio(L0.skin, DEF.skin), roughness: .58 }),
    tee: cloth(L0.tee), shorts: cloth(L0.shorts),
    shoes: std({ map: X.shoes, color: new T.Color(L0.shoe).lerp(new T.Color(0xffffff), .12), roughness: .6 }),
    socks: std({ map: X.shoes, color: 0xffffff, roughness: .85 }),
    brows: card(X.brows, browC, { alphaTest: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    lashes: card(X.lashes, 0x2a2420, { alphaTest: 0, transparent: true, depthWrite: false }),
    eyes: std({ map: X.eye, color: new T.Color(1.35, 1.35, 1.35), roughness: .12 }),   // un peu éclaircis : l'orbite les met à l'ombre
    belt: std({ color: 0x2C221B, roughness: .5 }), knee: std({ color: 0x15171A, roughness: .8 }),
    band: std({ color: L0.shoe, roughness: .9, side: T.DoubleSide }),
    stubble: coat(stubC), beard: coat(stubC, { roughness: .95 })
  };
  if (style !== "ras") MAT["hair-" + style] = card(hairTex(style), hairC, { roughness: .55 });
  const BASE = {}; for (const k in MAT) BASE[k] = MAT[k].color.clone();

  /* ---------- parties ---------- */
  const on = { belt: L0.belt, sleeves: L0.sleeves, ["hair:" + style]: true, ["beard:" + L0.beard]: true };
  const two = v => (v - .5) * 2, W = {};
  [["build", L0.build], ["muscle", L0.muscle], ["waist", L0.waist]].forEach(([k, v]) => { const t = two(v); if (t > .01) W[k + "+"] = t; else if (t < -.01) W[k + "-"] = -t; });
  const own = [];   // géométries propres à cet athlète (les autres sont en cache, partagées)
  BODY.parts.forEach(p => {
    if (p.opt && !on[p.opt]) return;
    const hit = Object.keys(W).some(k => p.morph[k]), geo = hit ? morphed(p, W) : p.geo; if (hit) own.push(geo);
    const me = new T.SkinnedMesh(geo, MAT[p.mat]); me.name = p.name; me.bind(skeleton, new T.Matrix4());
    const thin = /^(brows|lashes|stubble)$/.test(p.mat);
    me.castShadow = !thin; me.receiveShadow = !thin; me.frustumCulled = false; me.renderOrder = thin || p.mat === "beard" ? 2 : 0; group.add(me);
  });
  if (L0.band) { const g = bandGeo(BODY.band[style] || BODY.band.ras), me = new T.Mesh(g, MAT.band); me.castShadow = true; me.frustumCulled = false; bones[index.head].add(me); own.push(g); }

  /* ---------- animation (identique à athlete.js) ---------- */
  const N = names.length, pos = new Float32Array(N * 3), quat = names.map(() => new T.Quaternion());
  const fromPos = new Float32Array(N * 3), fromQuat = names.map(() => new T.Quaternion());
  let fade = 1, fadeDur = .45, first = true, ink = new T.Color(0x1E2328);
  const q = new T.Quaternion();
  const api = {
    group, bones, joints: J0, MAT, real: true,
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
    setFlat(flat, pop) {
      group.scale.set((1 + (.03 - 1) * flat) * pop, pop, pop);
      for (const k in MAT) MAT[k].color.copy(ink).lerp(BASE[k], 1 - flat);
    },
    setInk(hex) { ink.set(hex); },
    dispose() { own.forEach(g => g.dispose()); for (const k in MAT) MAT[k].dispose(); skeleton.dispose(); }   // géométries de base et textures : en cache, partagées
  };
  return api;
}
