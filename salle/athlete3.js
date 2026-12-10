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

const SIDES = ["L", "R"];
const HELPERS = [   // [nom, os dont il prend l'origine, os a, os b, part de b]
  ["shH", "uarm", "chest", "uarm", .5], ["elbH", "farm", "uarm", "farm", .5],
  ["tw1", "farm", "farm", "wtw", .34], ["tw2", "farm", "farm", "wtw", .67],
  ["hipH", "thigh", "pelvis", "thigh", .5], ["kneeH", "shin", "thigh", "shin", .5]
];
const DEF = { sex: "m", render: "cel", skin: "#e2b596", hair: "#1f1a17", hairStyle: "", beard: "non", tee: "#2b3138", shorts: "#16181b", shoe: "#b8382c", teePrint: "uni", socks: "#e9e6df", trim: "",
  top: "tee", bottom: "short", sockH: "low", shoeType: "train", sole: "#edeae2", gear: "#16181b", capColor: "#16181b", cap: false, band: false, belt: false, sleeves: false, wraps: false };
const FONT = '"Zen Kaku Gothic New",system-ui,sans-serif';

/* ---------- imprimés du haut ----------
   Le haut est taillé dans le corps et n'a pas de dépliage à lui : on le projette à plat, devant sur la moitié gauche de la
   texture, dos sur la moitié droite (en miroir, pour que le texte se lise de dos). 1 m = PX pixels, le bas de la texture est à y = Y0. */
const PX = 1024 / 1.2, Y0 = .86, YT = Y0 + 512 / PX;
function printGeo(g) {
  const s = g.toNonIndexed(), p = s.attributes.position, n = s.attributes.normal, uv = s.attributes.uv, u = [0, 0, 0];
  for (let i = 0; i < p.count; i += 3) {
    for (let k = 0; k < 3; k++) { const x = p.getX(i + k); u[k] = n.getZ(i + k) >= 0 ? Math.min(.49, Math.max(.01, .25 + x / 1.2)) : Math.min(.99, Math.max(.51, .75 - x / 1.2)); }
    if (Math.max(u[0], u[1], u[2]) - Math.min(u[0], u[1], u[2]) > .5) for (let k = 0; k < 3; k++) if (u[k] > .5) u[k] -= 1;   // couture du côté : pas de texture étirée
    for (let k = 0; k < 3; k++) uv.setXY(i + k, u[k], (p.getY(i + k) - Y0) * PX / 512);
  }
  return s;
}
function teeTexture(print, tee, accent) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"), col = new T.Color(tee);
  const ink = col.getHSL({}).l > .55 ? "#16181b" : "#f2f0ea", F = 256, B = 768, Y = y => (YT - y) * PX;   // F, B : milieu de la poitrine, milieu du dos
  g.fillStyle = tee; g.fillRect(0, 0, 1024, 512); g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
  const txt = (s, x, y, px, sp) => { g.font = `700 ${px}px ${FONT}`; try { g.letterSpacing = (sp || 0) + "px"; } catch (e) { } g.fillText(s, x + (sp || 0) / 2, Y(y)); };
  if (print === "mosslab") {
    txt("MOSS LAB", F + .085 * PX, 1.365, 17, 2); g.fillStyle = accent; g.fillRect(F + .045 * PX, Y(1.348), .08 * PX, 3);
    g.fillStyle = ink; txt("MOSS", B, 1.37, 74, 6); txt("LAB", B, 1.292, 74, 22); g.fillStyle = accent; g.fillRect(B - 92, Y(1.248), 184, 5);
    g.fillStyle = ink; txt("EST. 2026", B, 1.222, 15, 5);
  } else if (print === "perflab") {
    txt("PERF LAB", F, 1.335, 44, 7); g.fillStyle = accent; g.fillRect(F - 80, Y(1.3), 160, 4); g.fillStyle = ink; txt("PERF LAB", B, 1.4, 16, 4);
  } else if (print === "bande") {
    g.fillStyle = accent; g.fillRect(0, Y(1.345), 1024, .05 * PX); g.fillStyle = ink; g.fillRect(0, Y(1.288), 1024, 4); txt("MOSS LAB", F + .085 * PX, 1.395, 13, 2);
  } else if (print === "norep") {
    g.strokeStyle = ink; g.lineWidth = 4; g.strokeRect(F - 84, Y(1.37), 168, .075 * PX); txt("NO REP", F, 1.334, 40, 3); g.fillStyle = accent; txt("MOSS LAB", B, 1.4, 16, 4);
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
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
      return { name: p.name, mat: p.mat, opt: p.opt || "", role: p.role || "", geo: g, geoP: p.name === "top" ? printGeo(g) : null, zone: p.zone != null ? new Uint16Array(buf, p.zone, n) : null, skinned: {} };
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
  const print = L0.top !== "none" && L0.teePrint && L0.teePrint !== "uni" ? L0.teePrint : "", teeT = print ? teeTexture(print, L0.tee, "#" + trimC.getHexString()) : null;
  const MAT = {
    skin: mk({ map: X.skin, color: ratio(L0.skin, DEF.skin), rough: .62 }),
    top: teeT ? mk({ map: teeT, color: 0xffffff, side: T.DoubleSide }) : mk({ color: L0.tee, side: T.DoubleSide }), shorts: mk({ color: L0.shorts, side: T.DoubleSide }), trim: mk({ color: trimC, side: T.DoubleSide }),
    socks: mk({ color: L0.socks, side: T.DoubleSide }), shoes: mk({ color: accent.clone().lerp(new T.Color(0xffffff), .06), rough: .6 }), sole: mk({ color: L0.sole, rough: .7 }),
    lace: mk({ color: new T.Color(L0.sole).lerp(new T.Color(0x8a8a86), .12), rough: .8 }),
    gear: mk({ color: L0.gear, rough: .8 }), belt: mk({ color: new T.Color(L0.gear).lerp(new T.Color(0x3a2a1e), .35), rough: .55 }), wrap: mk({ color: new T.Color(L0.gear).lerp(new T.Color(0xffffff), .06), rough: .9 }),
    cap: mk({ color: L0.capColor, side: T.DoubleSide }), capband: mk({ color: dark(L0.capColor, .8).addScalar(.03), side: T.DoubleSide }),
    eyes: mk({ map: X.eye, color: 0xffffff, rough: .25 }),
    hair1: mk({ map: X.hair1, color: hairC, side: T.DoubleSide, rough: .7 }), hair2: mk({ map: X.hair2, color: hairC, side: T.DoubleSide, rough: .7 })
  };
  /* liseré : la même géométrie, retournée et gonflée le long des normales */
  const lineMat = new T.MeshBasicMaterial({ color: cel ? 0x1b1512 : 0x2a1f1a, side: T.BackSide }), lineW = cel ? "0.0042" : "0.0032";
  lineMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed += normalize( objectNormal ) * " + lineW + ";"); }; lineMat.customProgramCacheKey = () => "line" + lineW;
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
    const geo = teeT && p.geoP ? p.geoP : skinUnder(p, mask);
    const add = (mat, line) => { const me = new T.SkinnedMesh(geo, mat); me.name = p.name + (line ? ":liseré" : ""); me.bind(skeleton, new T.Matrix4());
      me.castShadow = !line && p.role !== "brows"; me.receiveShadow = !line && !cel; me.frustumCulled = false; group.add(me); };
    add(MAT[p.mat]);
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
    dispose() { for (const k in MAT) MAT[k].dispose(); lineMat.dispose(); skeleton.dispose(); if (teeT) teeT.dispose(); }   // géométries et textures : en cache, partagées
  };
  return api;
}
