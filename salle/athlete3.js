/* ======================= PERF LAB — SALLE : ATHLÈTE STYLISÉ (écran test) =======================
   Personnage stylisé semi-réaliste du brief DA (16/11) : corps, coupes et yeux du pack « Universal Base
   Characters » de Quaternius (CC0), convertis par tools/athlete-build/hero.mjs. Comme athlete2.js : maillage
   livré dans la pose de liaison de kin.js, poids exprimés sur les os de kin.js, même squelette à plat, même
   animation. La tenue est taillée dans le corps (mêmes sommets et mêmes poids que la peau).
   loadHero(sex) charge et met en cache ; createAthlete(look) est synchrone ensuite.
   look : { sex: "m" | "f", render: "cel" | "mixte", skin, hair, hairStyle, beard, tee, shorts, shoe }
   - « cel » : ombrage en aplats (trois tons) + liseré ;
     « mixte » : matières physiques (reflets, ombres portées) dont la lumière directe passe en deux paliers
     adoucis, plus un liseré fin et brun. (Le rendu « peint », sans liseré, a été retiré le 09/12.)
   ================================================================================================ */
import * as T from "./vendor/three.module.min.js";
import { solve, REST } from "./kin.js";
import { paintTop, paintBottom, paintCap, paintWrap, inkOf, accentOf, tone } from "./prints.js";

const SIDES = ["L", "R"];
const HELPERS = [   // [nom, os dont il prend l'origine, os a, os b, part de b]
  ["shH", "uarm", "chest", "uarm", .5], ["elbH", "farm", "uarm", "farm", .5],
  ["tw1", "farm", "farm", "wtw", .34], ["tw2", "farm", "farm", "wtw", .67],
  ["hipH", "thigh", "pelvis", "thigh", .5], ["kneeH", "shin", "thigh", "shin", .5]
];
const DEF = { sex: "m", render: "cel", skin: "#e2b596", hair: "#1f1a17", hairStyle: "", beard: "non", tee: "#2b3138", shorts: "#16181b", shoe: "#b8382c", teePrint: "uni", socks: "#e9e6df", trim: "",
  top: "tee", bottom: "short", shortsPrint: "uni", ink: "ton", sockH: "low", shoeType: "train", sole: "#edeae2", gear: "#16181b", capColor: "#16181b", cap: false, band: false, belt: false, sleeves: false, wraps: false };
const FONT = '"Zen Kaku Gothic New",system-ui,sans-serif';

/* ---------- imprimés du haut ----------
   Le haut est taillé dans le corps et n'a pas de dépliage à lui : on le projette à plat, devant sur la moitié gauche de la
   texture, dos sur la moitié droite (en miroir, pour que le texte se lise de dos). 1 m = PX pixels, le bas de la texture est à y = Y0. */
const PX = 1024 / 1.2, Y0 = .86, YT = Y0 + 512 / PX;
/* projection plane : devant sur la moitié gauche de la texture, dos sur la moitié droite (miroir) ; W : largeur d'une moitié en m */
function printGeo(g, W, y0, H) {
  const s = g.toNonIndexed(), p = s.attributes.position, n = s.attributes.normal, uv = s.attributes.uv, u = [0, 0, 0];
  for (let i = 0; i < p.count; i += 3) {
    for (let k = 0; k < 3; k++) { const x = p.getX(i + k); u[k] = n.getZ(i + k) >= 0 ? Math.min(.49, Math.max(.01, .25 + x / (2 * W))) : Math.min(.99, Math.max(.51, .75 - x / (2 * W))); }
    if (Math.max(u[0], u[1], u[2]) - Math.min(u[0], u[1], u[2]) > .5) for (let k = 0; k < 3; k++) if (u[k] > .5) u[k] -= 1;   // couture du côté : pas de texture étirée
    for (let k = 0; k < 3; k++) uv.setXY(i + k, u[k], (p.getY(i + k) - y0) / H);
  }
  return s;
}
/* casquette : projection de face sur sa propre boîte ; les faces qui ne regardent pas devant prennent le coin uni */
function capGeo(g) {
  const s = g.toNonIndexed(), p = s.attributes.position, n = s.attributes.normal, uv = s.attributes.uv; s.computeBoundingBox(); const b = s.boundingBox;
  for (let i = 0; i < p.count; i++) uv.setXY(i, n.getZ(i) > .25 ? (p.getX(i) - b.min.x) / (b.max.x - b.min.x) : .02, n.getZ(i) > .25 ? (p.getY(i) - b.min.y) / (b.max.y - b.min.y) : .02);
  return s;
}
/* bandes de poignet : projection cylindrique autour de l'avant-bras (coude → poignet de la pose de liaison) */
function wrapGeo(g, J) {
  const s = g.toNonIndexed(), p = s.attributes.position, uv = s.attributes.uv, v = new T.Vector3(), a = new T.Vector3(), e = new T.Vector3(), x1 = new T.Vector3(), y1 = new T.Vector3();
  const ax = [0, 1].map(k => { const E = new T.Vector3(...J.elbow[k]), W = new T.Vector3(...J.wrist[k]), d = W.clone().sub(E).normalize(), xx = new T.Vector3(0, 1, 0).cross(d).normalize(); return { E, d, xx, yy: d.clone().cross(xx) }; });
  for (let i = 0; i < p.count; i += 3) { const k = p.getX(i) < 0 ? 0 : 1, A = ax[k]; const us = [];
    for (let j = 0; j < 3; j++) { v.set(p.getX(i + j), p.getY(i + j), p.getZ(i + j)).sub(A.E); const along = v.dot(A.d), ang = Math.atan2(v.dot(A.yy), v.dot(A.xx)); us.push([(ang / (2 * Math.PI) + 1) % 1, along]); }
    if (Math.max(...us.map(q => q[0])) - Math.min(...us.map(q => q[0])) > .5) us.forEach(q => { if (q[0] > .5) q[0] -= 1; });
    us.forEach((q, j) => uv.setXY(i + j, q[0], (q[1] - .2) / .1)); }
  return s;
}
const canvasTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
function teeTexture(print, base, o) {
  return canvasTex(1024, 512, g => { g.fillStyle = base; g.fillRect(0, 0, 1024, 512); const Y = y => (YT - y) * PX;
    paintTop(g, print, { x: 256, y: Y, s: PX }, { x: 768, y: Y, s: PX }, o); });
}
const SPX = 1024, SY0 = .05;   // bas : 1 m = 1024 px, de y = .05 à 1.05
function bottomTexture(kind, base, o) {
  return canvasTex(1024, 1024, g => { g.fillStyle = base; g.fillRect(0, 0, 1024, 1024); paintBottom(g, kind, { x: 256, y: y => (SY0 + 1 - y) * SPX, s: SPX }, o); });
}
const STYLES = { m: ["court", "ras"], f: ["chignons", "long", "ras"] };
const url = n => new URL("./hero/" + n + "?v=4", import.meta.url).href;   // v = version du format : un ancien fichier en cache HTTP ne se mélange pas au nouveau

const CACHE = {}, pending = {}; let SHARED = null;
export const heroReady = sex => !!CACHE[sex];
export const heroStyles = sex => STYLES[sex] || STYLES.m;
export function loadHero(sex) {
  sex = sex === "f" ? "f" : "m";
  if (CACHE[sex]) return Promise.resolve(CACHE[sex]);
  if (pending[sex]) return pending[sex];
  const get = (n, as) => fetch(url(n)).then(r => { if (!r.ok) throw new Error(n + " : " + r.status); return r[as](); });
  const loader = new T.TextureLoader(), tex = n => loader.loadAsync(url(n)).then(t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.flipY = false; return t; });
  if (!SHARED) SHARED = Promise.all([tex("eye.webp"), tex("hair1.webp"), tex("hair2.webp")]).then(([eye, hair1, hair2]) => {
    const g = new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]), ramp = new T.DataTexture(g, 3, 1); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
    return { eye, hair1, hair2, ramp }; });
  pending[sex] = Promise.all([get(sex + ".json", "json"), get(sex + ".bin", "arrayBuffer"), tex("skin-" + sex + ".jpg"), SHARED]).then(([meta, buf, skin, sh]) => {
    if (meta.version !== 4) throw new Error(sex + ".json : version " + meta.version);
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
      return { name: p.name, mat: p.mat, opt: p.opt || "", role: p.role || "", geo: g, geoP: p.name === "top" ? printGeo(g, .6, Y0, 512 / PX) : p.name === "shorts" ? printGeo(g, .5, SY0, 1) : p.name === "cap" ? capGeo(g) : null, zone: p.zone != null ? new Uint16Array(buf, p.zone, n) : null, skinned: {} };
    });
    return CACHE[sex] = { bones: meta.bones, zones: meta.zones || {}, parts, tex: Object.assign({ skin }, sh) };
  }).catch(e => { pending[sex] = null; throw e; });
  return pending[sex];
}

/* « mixte » : la lumière directe (N·L) passe en deux paliers aux bords adoucis, l'environnement reste physique */
const NL = "float dotNL = saturate( dot( geometryNormal, directLight.direction ) );";
function bandLight(sh) {
  if (!sh.fragmentShader.includes("#include <lights_physical_pars_fragment>")) return;
  sh.fragmentShader = sh.fragmentShader.replace("#include <lights_physical_pars_fragment>", T.ShaderChunk.lights_physical_pars_fragment.replace(NL,
    "float nl0 = dot( geometryNormal, directLight.direction );\n\tfloat dotNL = mix( saturate( nl0 ), .38 * smoothstep( -.04, .06, nl0 ) + .62 * smoothstep( .28, .4, nl0 ), .9 );"));
}

/* la peau franchement sous la tenue portée n'est pas dessinée (une géométrie par combinaison, gardée en cache) */
function skinUnder(p, mask) {
  if (!p.zone || !mask) return p.geo;
  if (p.skinned[mask]) return p.skinned[mask];
  const src = p.geo.index.array, z = p.zone, out = [];
  for (let i = 0; i < src.length; i += 3) { const a = src[i], b = src[i + 1], c = src[i + 2]; if (!(z[a] & mask && z[b] & mask && z[c] & mask)) out.push(a, b, c); }
  const g = new T.BufferGeometry(); for (const k in p.geo.attributes) g.setAttribute(k, p.geo.attributes[k]); g.setIndex(new T.BufferAttribute(new Uint16Array(out), 1));
  return p.skinned[mask] = g;
}
const ratio = (hex, ref) => { const a = new T.Color(hex), b = new T.Color(ref); return new T.Color(Math.min(1.6, a.r / b.r), Math.min(1.6, a.g / b.g), Math.min(1.6, a.b / b.b)); };

export function createAthlete(look) {
  const L0 = Object.assign({}, DEF, look || {}), sex = L0.sex === "f" ? "f" : "m", HB = CACHE[sex];
  if (!HB) throw new Error("athlete3 : loadHero() d'abord");
  const X = HB.tex, cel = L0.render !== "mixte";
  const S0 = solve(REST), R0 = S0.bones, J0 = S0.J;

  /* ---------- os (même ordre que le convertisseur) ---------- */
  const names = Object.keys(R0); SIDES.forEach(s => HELPERS.forEach(h => names.push(h[0] + s)));
  if (names.join() !== HB.bones.join()) throw new Error("athlete3 : os du fichier ≠ os de kin.js, relancer tools/athlete-build/hero.mjs");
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
  const mk = o => {
    if (cel) return new T.MeshToonMaterial(Object.assign({ gradientMap: X.ramp }, o.map ? { map: o.map } : {}, { color: o.color, side: o.side || T.FrontSide }));
    const m = new T.MeshStandardMaterial(Object.assign({ metalness: 0, roughness: o.rough == null ? .85 : o.rough }, o.map ? { map: o.map } : {}, { color: o.color, side: o.side || T.FrontSide }));
    m.onBeforeCompile = bandLight; m.customProgramCacheKey = () => "mixte";
    return m;
  };
  const hairC = new T.Color(L0.hair).multiplyScalar(1.9).addScalar(.02), accent = new T.Color(L0.shoe), trimC = new T.Color(L0.trim || L0.shoe);
  const dark = (hex, k) => new T.Color(hex).multiplyScalar(k);
  const trimHex = "#" + trimC.getHexString(), inkFor = (b, pr) => inkOf(b, { ink: L0.ink, trim: trimHex }, pr);
  const print = L0.top !== "none" && L0.teePrint && L0.teePrint !== "uni" ? L0.teePrint : "", teeT = print ? teeTexture(print, L0.tee, { base: L0.tee, ink: inkFor(L0.tee, print), accent: accentOf(L0.tee, { ink: L0.ink, trim: trimHex }, print) }) : null;
  const bp = L0.shortsPrint && L0.shortsPrint !== "uni" ? L0.shortsPrint : "", botT = bp ? bottomTexture(bp, L0.shorts, { base: L0.shorts, ink: inkFor(L0.shorts, bp) }) : null;
  const capT = L0.cap ? canvasTex(256, 128, g => paintCap(g, { base: L0.capColor, accent: trimHex })) : null;
  const wrapT = L0.wraps ? canvasTex(256, 64, g => paintWrap(g, { base: L0.gear, accent: trimHex })) : null;
  if (wrapT) wrapT.repeat.set(1, 1);
  const MAT = {
    skin: mk({ map: X.skin, color: ratio(L0.skin, DEF.skin), rough: .62 }),
    top: teeT ? mk({ map: teeT, color: 0xffffff, side: T.DoubleSide }) : mk({ color: L0.tee, side: T.DoubleSide }), shorts: botT ? mk({ map: botT, color: 0xffffff, side: T.DoubleSide }) : mk({ color: L0.shorts, side: T.DoubleSide }),
    rib: mk({ color: tone(L0.tee, .1), side: T.DoubleSide }), ribB: mk({ color: tone(L0.shorts, .1), side: T.DoubleSide }), trim: mk({ color: trimC, side: T.DoubleSide }),
    socks: mk({ color: L0.socks, side: T.DoubleSide }), shoes: mk({ color: accent.clone().lerp(new T.Color(0xffffff), .06), rough: .6 }), sole: mk({ color: L0.sole, rough: .7 }),
    lace: mk({ color: new T.Color(L0.sole).lerp(new T.Color(0x8a8a86), .12), rough: .8 }),
    gear: mk({ color: L0.gear, rough: .8 }), belt: mk({ color: new T.Color(L0.gear).lerp(new T.Color(0x3a2a1e), .35), rough: .55 }), wrap: wrapT ? mk({ map: wrapT, color: 0xffffff, rough: .9 }) : mk({ color: new T.Color(L0.gear).lerp(new T.Color(0xffffff), .06), rough: .9 }),
    cap: mk({ color: L0.capColor, side: T.DoubleSide }), capFront: capT ? mk({ map: capT, color: 0xffffff, side: T.DoubleSide }) : null, capband: mk({ color: dark(L0.capColor, .8).addScalar(.03), side: T.DoubleSide }),
    eyes: mk({ map: X.eye, color: 0xffffff, rough: .25 }),
    hair1: mk({ map: X.hair1, color: hairC, side: T.DoubleSide, rough: .7 }), hair2: mk({ map: X.hair2, color: hairC, side: T.DoubleSide, rough: .7 })
  };
  /* liseré : la même géométrie, retournée et gonflée le long des normales */
  const lineMat = new T.MeshBasicMaterial({ color: cel ? 0x1b1512 : 0x2a1f1a, side: T.BackSide }), lineW = cel ? "0.0042" : "0.0032";
  lineMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed += normalize( objectNormal ) * " + lineW + ";"); }; lineMat.customProgramCacheKey = () => "line" + lineW;
  for (const k in MAT) if (!MAT[k]) delete MAT[k];
  const BASE = {}; for (const k in MAT) BASE[k] = MAT[k].color.clone();
  const lineBase = lineMat.color.clone();

  /* ---------- parties ---------- */
  const styles = STYLES[sex], style = L0.cap ? "ras" : styles.includes(L0.hairStyle) ? L0.hairStyle : styles[0];   // sous la casquette, les cheveux sont plaqués
  const has = o => HB.parts.some(p => p.opt === o), or = (o, d) => has(o) ? o : d;
  const top = L0.top === "none" ? (sex === "f" ? "top:crop" : "") : or("top:" + L0.top, "top:tee"), sock = L0.sockH === "none" ? "" : or("socks:" + L0.sockH, "socks:low");
  const on = { ["hair:" + style]: true, beard: L0.beard && L0.beard !== "non", [top]: true, [or("bottom:" + L0.bottom, "bottom:short")]: true, [sock]: true, [or("shoe:" + L0.shoeType, "shoe:train")]: true,
    "acc:cap": !!L0.cap, "acc:band": !!L0.band && !L0.cap, "acc:belt": !!L0.belt, "acc:knee": !!L0.sleeves, "acc:wraps": !!L0.wraps };
  let mask = 0; for (const k in HB.zones) if (on[k]) mask |= HB.zones[k];
  HB.parts.forEach(p => {
    if (p.opt && !on[p.opt]) return;
    const printed = p.name === "top" ? teeT : p.name === "shorts" ? botT : p.name === "cap" ? capT : null;
    const geo = printed && p.geoP ? p.geoP : p.name === "wraps" && wrapT ? (p.geoW || (p.geoW = wrapGeo(p.geo, J0))) : skinUnder(p, mask);
    const add = (mat, line) => { const me = new T.SkinnedMesh(geo, mat); me.name = p.name + (line ? ":liseré" : ""); me.bind(skeleton, new T.Matrix4());
      me.castShadow = !line && p.role !== "brows"; me.receiveShadow = !line && !cel; me.frustumCulled = false; group.add(me); };
    add(p.name === "cap" && capT ? MAT.capFront : MAT[p.mat]);
    if (p.mat !== "eyes" && p.role !== "brows") add(lineMat, true);
  });

  /* ---------- animation (identique à athlete.js) ---------- */
  const N = names.length, pos = new Float32Array(N * 3), quat = names.map(() => new T.Quaternion());
  const fromPos = new Float32Array(N * 3), fromQuat = names.map(() => new T.Quaternion());
  let fade = 1, fadeDur = .45, first = true, ink = new T.Color(0x1E2328);
  const q = new T.Quaternion();
  const api = {
    group, bones, joints: J0, MAT, real: true, hero: true,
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
      lineMat.color.copy(ink).lerp(lineBase, 1 - flat);
    },
    setInk(hex) { ink.set(hex); },
    dispose() { for (const k in MAT) MAT[k].dispose(); lineMat.dispose(); skeleton.dispose(); [teeT, botT, capT, wrapT].forEach(t => t && t.dispose()); }   // géométries et textures : en cache, partagées
  };
  return api;
}
