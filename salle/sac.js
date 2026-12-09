/* ======================= PERF LAB — SALLE : LE SAC (écran test) =======================
   Sac à dos de box posé ouvert près de l'athlète, panneau velcro à trois patchs, objets sortis du sac.
   Tout est généré en code : formes simples, textures et patchs dessinés en canvas, aucun fichier.
   createSac(BAG) → { group, pick, set(look), dispose } ; look : { bagColor, patches: [id…], items: [id…], render }.
   patchURL(def) donne la vignette d'un patch pour l'éditeur (même dessin que sur le velcro).
   ===================================================================================== */
import * as T from "./vendor/three.module.min.js";
import { canvas, softDisc, rng } from "./textures.js";

const FONT = '"Zen Kaku Gothic New",system-ui,sans-serif';
export const fontsReady = typeof document !== "undefined" && document.fonts && document.fonts.load
  ? document.fonts.load('700 40px "Zen Kaku Gothic New"').catch(() => { }) : Promise.resolve();

/* ---------- patchs : forme, bord surjeté, piqûre, texte ---------- */
function outline(g, S, shape, ins) {
  const u = v => v * S; g.beginPath();
  if (shape === "rond") g.arc(u(.5), u(.5), u(.46 - ins), 0, 7);
  else if (shape === "ecusson") {
    const k = 1 - 2.3 * ins, X = x => u(.5 + (x - .5) * k), Y = y => u(.52 + (y - .52) * k);
    g.moveTo(X(.1), Y(.06)); g.lineTo(X(.9), Y(.06)); g.lineTo(X(.9), Y(.52)); g.quadraticCurveTo(X(.9), Y(.82), X(.5), Y(.97)); g.quadraticCurveTo(X(.1), Y(.82), X(.1), Y(.52)); g.closePath();
  } else { const hh = shape === "bandeau" ? .17 : .26; g.roundRect(u(.03 + ins), u(.5 - hh + ins), u(.94 - 2 * ins), u(2 * (hh - ins)), u(Math.max(.01, (shape === "bandeau" ? .17 : .07) - ins))); }
}
export function drawPatch(g, S, d) {
  g.clearRect(0, 0, S, S);
  outline(g, S, d.shape, 0); g.fillStyle = d.c2; g.fill();
  outline(g, S, d.shape, .035); g.fillStyle = d.c1; g.fill();
  g.save(); outline(g, S, d.shape, .035); g.clip(); g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = S / 128;
  for (let i = -S; i < S; i += S / 28) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); }
  g.restore();
  g.save(); outline(g, S, d.shape, .062); g.setLineDash([S * .028, S * .02]); g.strokeStyle = d.c2; g.globalAlpha = .65; g.lineWidth = S * .01; g.stroke(); g.restore();
  g.fillStyle = d.c2; g.textAlign = "center"; g.textBaseline = "middle";
  const fit = (txt, px, maxW, y) => { g.font = `700 ${px}px ${FONT}`; const m = g.measureText(txt).width; if (m > maxW) g.font = `700 ${px * maxW / m}px ${FONT}`; g.fillText(txt, S / 2, y); };
  if (d.shape === "rect") fit(d.text, S * .25, S * .72, S * .515);
  else if (d.shape === "bandeau") fit(d.text, S * .16, S * .74, S * .51);
  else if (d.sub) { const e = d.shape === "ecusson"; fit(d.text, S * .27, S * .56, S * (e ? .36 : .43)); fit(d.sub, S * .1, S * .5, S * (e ? .6 : .66)); }
  else fit(d.text, S * .27, S * .56, S * .5);
}
const urls = {};
export function patchURL(d, S) { S = S || 160; const k = d.id + ":" + S; return urls[k] || (urls[k] = canvas(S, S, g => drawPatch(g, S, d)).toDataURL()); }
fontsReady.then(() => { for (const k in urls) delete urls[k]; });

/* ---------- géométrie : boîte aux arêtes adoucies, normales lisses ---------- */
function rbox(w, h, d, r, seg) {
  const g = new T.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
    v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
  }
  return g;
}
/* le sac se resserre vers le haut */
function taper(g, h, a) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + h / 2) / h, k = 1 - a * t * t; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } return g; }

export function createSac(BAG) {
  const group = new T.Group(), disp = [], own = o => { disp.push(o); return o; };
  const ctex = (c, rx, ry) => { const t = own(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 8; return t; };
  const std = o => own(new T.MeshStandardMaterial(Object.assign({ metalness: 0, roughness: .85 }, o)));
  /* toile : trame claire, teintée par la couleur du sac */
  const weave = canvas(128, 128, (g, w, h) => { const r = rng(7); for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const v = 205 + ((x + y) % 8 < 4 ? 22 : 0) + (r() * 26 | 0); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2); } });
  const mBody = std({ map: ctex(weave, 5, 7) }), mTrim = std({ map: ctex(weave, 4, 3) }), mDark = std({ color: 0x17191c, roughness: .7 });
  const mVelcro = std({ color: 0x2c3035, roughness: 1, map: ctex(weave, 14, 7) }), mIn = std({ color: 0x0b0c0d, roughness: 1 });
  const mSteel = std({ color: 0xc4cad0, metalness: .85, roughness: .32 }), mChalk = std({ color: 0xf4f2ec, roughness: 1 }), mLeather = std({ color: 0xb8875a, roughness: .55 });
  /* liseré, comme le personnage : géométrie retournée, gonflée le long des normales */
  const mkLine = (hex, w) => { const m = own(new T.MeshBasicMaterial({ color: hex, side: T.BackSide }));
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed += normalize( normal ) * " + w + ";"); }; m.customProgramCacheKey = () => "sacline" + w; return m; };
  const lines = { cel: mkLine(0x1b1512, "0.0042"), mixte: mkLine(0x2a1f1a, "0.0032") }, lined = [];
  const mesh = (parent, geo, mat, x, y, z, line) => {
    const m = new T.Mesh(own(geo), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m);
    if (line) { const l = new T.Mesh(geo, lines.cel); l.name = "liseré"; m.add(l); lined.push(l); }
    return m;
  };

  /* ---------- le sac ---------- */
  const body = mesh(group, taper(rbox(.34, .48, .22, .05, 6), .48, .14), mBody, 0, .24, 0, true);
  const pocket = mesh(group, rbox(.25, .19, .07, .03, 3), mTrim, 0, .135, .105, true);
  mesh(group, new T.BoxGeometry(.2, .006, .006), mDark, 0, .2, .1395);
  mesh(group, new T.BoxGeometry(.011, .03, .004), mSteel, .092, .187, .1425);
  mesh(group, rbox(.285, .13, .014, .006, 2), mVelcro, 0, .36, .1);
  const open = mesh(group, new T.CircleGeometry(1, 28), mIn, 0, .4815, 0); open.rotation.x = -Math.PI / 2; open.scale.set(.108, .056, 1); open.castShadow = false;
  const rim = mesh(group, new T.TorusGeometry(1, .07, 6, 28), mDark, 0, .482, 0); rim.rotation.x = -Math.PI / 2; rim.scale.set(.108, .056, .1);
  const flap = mesh(group, rbox(.27, .022, .2, .01, 3), mTrim, 0, .52, -.172, true); flap.rotation.x = -2.618;
  [-.08, .08].forEach(x => mesh(group, new T.BoxGeometry(.05, .38, .012), mDark, x, .25, -.112));
  const pocketFlat = mesh(group, rbox(.03, .15, .12, .012, 2), mTrim, .172, .1, 0);
  /* panneau velcro : trois emplacements */
  const slots = [-.093, 0, .093].map(x => { const m = new T.Mesh(own(new T.PlaneGeometry(.086, .086)), own(new T.MeshStandardMaterial({ roughness: .9, metalness: 0, alphaTest: .5 }))); m.position.set(x, .36, .1085); m.visible = false; group.add(m); return m; });
  const texs = {}, tex = d => { if (!texs[d.id]) { const c = canvas(256, 256, g => drawPatch(g, 256, d)), t = own(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.userData = { c, d }; texs[d.id] = t; } return texs[d.id]; };
  let dead = false; fontsReady.then(() => { if (dead) return; for (const k in texs) { const t = texs[k]; drawPatch(t.userData.c.getContext("2d"), 256, t.userData.d); t.needsUpdate = true; } });

  /* ---------- objets sortis du sac ---------- */
  const items = {}, item = k => { const g = new T.Group(); g.visible = false; group.add(g); return items[k] = g; };
  /* gourde, dans la poche latérale */
  { const g = item("gourde"); mesh(g, rbox(.085, .14, .11, .03, 2), mTrim, .2, .09, 0, true);
    mesh(g, new T.CylinderGeometry(.034, .034, .2, 18), mSteel, .204, .17, 0, true); mesh(g, new T.CylinderGeometry(.026, .026, .035, 14), mDark, .204, .2875, 0, true);
    const ring = mesh(g, new T.TorusGeometry(.014, .004, 5, 12), mDark, .204, .316, 0); ring.rotation.y = .6; }
  /* bloc de magnésie, posé devant, avec ses miettes */
  { const g = item("magnesie"); const b = mesh(g, rbox(.095, .05, .06, .008, 2), mChalk, -.29, .026, .13, true); b.rotation.y = .5;
    [[-.2, .1, .016], [-.235, .2, .012], [-.33, .21, .014]].forEach(([x, z, s], i) => { const c = mesh(g, new T.BoxGeometry(s, s * .7, s), mChalk, x, s * .35, z); c.rotation.y = i * 1.3; });
    const dustT = own(softDisc(64, .05, 1)), dust = new T.Mesh(own(new T.PlaneGeometry(.36, .3)), own(new T.MeshBasicMaterial({ map: dustT, color: 0xffffff, transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })));
    dust.rotation.x = -Math.PI / 2; dust.position.set(-.27, .003, .15); g.add(dust); }
  /* maniques, qui dépassent de l'ouverture */
  { const g = item("maniques"), tongue = rbox(.052, .13, .008, .0035, 2), strap = rbox(.06, .03, .016, .006, 2), hole = new T.CircleGeometry(.0085, 12);
    [[-.05, .545, .012, .24], [.012, .535, -.012, -.2]].forEach(([x, y, z, rz]) => { const m = new T.Group(); m.position.set(x, y, z); m.rotation.set(-.1, 0, rz); g.add(m);
      mesh(m, tongue, mLeather, 0, 0, 0, true); mesh(m, strap, mDark, 0, -.045, 0, true); [-.013, .013].forEach(hx => { const h = mesh(m, hole, mIn, hx, .036, .0046); h.castShadow = false; }); }); }
  /* bandes de poignet, roulées, posées de l'autre côté */
  { const g = item("poignets");
    const side = ctex(canvas(64, 64, (c, w, h) => { c.fillStyle = "#ece8df"; c.fillRect(0, 0, w, h); c.fillStyle = "#b8382c"; c.fillRect(0, h * .4, w, h * .2); c.fillStyle = "rgba(0,0,0,.08)"; for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h); }));
    const cap = ctex(canvas(64, 64, (c, w, h) => { c.fillStyle = "#e4dfd4"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(60,50,40,.55)"; c.lineWidth = 1.5; for (let r = 4; r < 32; r += 5) { c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.stroke(); } }));
    const mats = [std({ map: side, roughness: .95 }), std({ map: cap, roughness: .95 }), std({ map: cap, roughness: .95 })], roll = new T.CylinderGeometry(.027, .027, .07, 16);
    [[.31, .16, .4], [.345, .07, -.75]].forEach(([x, z, ry]) => { const m = mesh(g, roll, mats, x, .028, z, true); m.rotation.set(0, ry, Math.PI / 2); }); }

  /* ombre de contact */
  const shT = own(softDisc(64, .05, 1)), sh = new T.Mesh(own(new T.PlaneGeometry(.78, .62)), own(new T.MeshBasicMaterial({ map: shT, color: 0, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })));
  sh.rotation.x = -Math.PI / 2; sh.position.set(0, .004, -.01); group.add(sh);

  const col = new T.Color(), hsl = {};
  return {
    group, pick: [body, pocket, flap], slots, items,
    set(l) {
      col.set(l.bagColor || "#2b3138"); mBody.color.copy(col); mTrim.color.copy(col).multiplyScalar(.74);
      mDark.color.set(col.getHSL(hsl).l < .14 ? 0x3d4249 : 0x17191c);
      slots.forEach((m, i) => { const d = BAG.patches.find(p => p.id === (l.patches || [])[i]); m.visible = !!d; if (d && m.material.map !== tex(d)) { m.material.map = tex(d); m.material.needsUpdate = true; } });
      for (const k in items) items[k].visible = (l.items || []).includes(k);
      pocketFlat.visible = !items.gourde.visible;
      const line = l.render === "mixte" ? lines.mixte : lines.cel; lined.forEach(m => { m.material = line; });
    },
    dispose() { dead = true; disp.forEach(o => o.dispose()); }
  };
}
