/* ======================= PERF LAB — SALLE : LE COIN DE L'ATHLÈTE (écran test) =======================
   À côté du plateau, hors du passage : un banc bas et le sac à dos de box (type tactique : poche haute à velcro pour trois
   patchs, poche basse à panneau découpé, sangles à boucles, poche filet, poignée), avec les objets sortis du sac.
   Tout est généré en code : formes, toiles, reliefs et patchs dessinés en canvas, aucun fichier.
   createSac(BAG, maps) → { group, pack, pick, set(look), dispose } ; look : { bagColor, patches: [id…], items: [id…], render }.
   patchURL(def) donne la vignette d'un patch pour l'éditeur (même dessin que sur le velcro).
   ===================================================================================== */
import * as T from "./vendor/three.module.min.js";
import { canvas, softDisc, rng, normalFromHeight } from "./textures.js";
import { mergeGeometries } from "./vendor/BufferGeometryUtils.js";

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

export function createSac(BAG, maps) {
  const group = new T.Group(), pack = new T.Group(), disp = [], own = o => { disp.push(o); return o; };
  const ctex = (c, rx, ry, data) => { const t = own(new T.CanvasTexture(c)); if (!data) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 8; return t; };
  const std = o => own(new T.MeshStandardMaterial(Object.assign({ metalness: 0, roughness: .85 }, o)));
  /* toile type cordura : côtes en biais, claire (teintée par la couleur du sac), avec son relief */
  const weave = canvas(128, 128, (g, w, h) => { const r = rng(7); for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const v = 196 + ((x + y) % 8 < 4 ? 30 : 0) + (r() * 28 | 0); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2); } });
  const weaveN = normalFromHeight(weave, 2.2);
  const cloth = (rx, ry, k) => std({ map: ctex(weave, rx, ry), normalMap: ctex(weaveN, rx, ry, true), normalScale: new T.Vector2(k || .9, k || .9) });
  const mBody = cloth(6, 9), mPocket = cloth(5, 3.5), mTrim = cloth(3, 6), mWeb = cloth(1, 14, 1.4), mDark = std({ color: 0x17191c, roughness: .6 });
  const mIn = std({ color: 0x0b0c0d, roughness: 1 }), mSteel = std({ color: 0xc4cad0, metalness: .85, roughness: .32 }), mChalk = std({ color: 0xf4f2ec, roughness: 1 }), mLeather = std({ color: 0xb8875a, roughness: .55 });
  /* panneaux dessinés : couleur (claire, teintée) + relief. draw(g, w, h, relief) */
  const panel = (w, h, draw, k) => { const c = canvas(w, h, (g, W, H) => draw(g, W, H, false)), hc = canvas(w, h, (g, W, H) => draw(g, W, H, true));
    return std({ map: ctex(c), normalMap: ctex(normalFromHeight(hc, k || 3), 1, 1, true), roughness: .9 }); };
  const stitch = (g, w, h, m) => { g.save(); g.setLineDash([9, 6]); g.lineWidth = 2.5; g.strokeStyle = "rgba(255,255,255,.75)"; g.strokeRect(m, m, w - 2 * m, h - 2 * m); g.restore(); };
  /* velcro (boucle) : grain serré */
  const mVelcro = panel(512, 224, (g, w, h, rel) => { const r = rng(3); g.fillStyle = rel ? "#808080" : "#d8d8d8"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = rel ? 90 + r() * 90 | 0 : 170 + r() * 70 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 2, 2); } if (!rel) stitch(g, w, h, 10); }, 2.4);
  /* panneau découpé au laser (rangées de fentes, piqûres verticales) */
  const mMolle = panel(512, 400, (g, w, h, rel) => { g.fillStyle = rel ? "#b0b0b0" : "#e6e6e6"; g.fillRect(0, 0, w, h);
    const cols = 6, rows = 7, cw = (w - 40) / cols, rh = (h - 60) / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { g.fillStyle = rel ? "#202020" : "#3a3a3a"; g.beginPath(); g.roundRect(20 + i * cw + cw * .16, 44 + j * rh + rh * .3, cw * .68, rh * .3, rh * .14); g.fill(); }
    if (!rel) { g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 2; g.setLineDash([8, 6]); for (let i = 0; i <= cols; i++) { g.beginPath(); g.moveTo(20 + i * cw, 40); g.lineTo(20 + i * cw, h - 16); g.stroke(); } g.setLineDash([]); stitch(g, w, h, 8); }
    else { g.fillStyle = "#909090"; for (let i = 0; i <= cols; i++) g.fillRect(20 + i * cw - 2, 40, 4, h - 56); } }, 3.5);
  /* filet de la poche latérale */
  const mMesh = panel(128, 128, (g, w, h, rel) => { g.fillStyle = rel ? "#404040" : "#6a6a6a"; g.fillRect(0, 0, w, h); g.strokeStyle = rel ? "#d0d0d0" : "#c8c8c8"; g.lineWidth = 3; for (let i = -h; i < w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } }, 2.5);
  mMesh.map.repeat.set(2, 3); mMesh.normalMap.repeat.set(2, 3);
  const labelT = ctex(canvas(256, 72, (g, w, h) => { g.fillStyle = "#101113"; g.fillRect(0, 0, w, h); g.strokeStyle = "#f2f0ea"; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = "#f2f0ea"; g.font = `700 38px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("MOSS LAB", w / 2, h / 2 + 3); }));
  let dead = false; fontsReady.then(() => { if (dead) return; const c = labelT.image, g = c.getContext("2d"); g.fillStyle = "#101113"; g.fillRect(8, 8, 240, 56); g.fillStyle = "#f2f0ea"; g.font = `700 38px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("MOSS LAB", 128, 39); labelT.needsUpdate = true; });
  /* liseré, comme le personnage : géométrie retournée, gonflée le long des normales */
  const mkLine = (hex, w) => { const m = own(new T.MeshBasicMaterial({ color: hex, side: T.BackSide }));
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed += normalize( normal ) * " + w + ";"); }; m.customProgramCacheKey = () => "sacline" + w; return m; };
  const lines = { cel: mkLine(0x1b1512, "0.0036"), mixte: mkLine(0x2a1f1a, "0.0028") }, lined = [];
  const mesh = (parent, geo, mat, x, y, z, line) => {
    const m = new T.Mesh(own(geo), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m);
    if (line) { const l = new T.Mesh(geo, lines.cel); l.name = "liseré"; m.add(l); lined.push(l); }
    return m;
  };
  const shadow = (parent, w, d, x, z, o) => { const t = own(softDisc(64, .05, 1)), m = new T.Mesh(own(new T.PlaneGeometry(w, d)), own(new T.MeshBasicMaterial({ map: t, color: 0, transparent: true, opacity: o || .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })));
    m.rotation.x = -Math.PI / 2; m.position.set(x, .004, z); parent.add(m); return m; };

  /* ---------- le banc ---------- */
  const BX = -.22, BT = .44;   // milieu du banc, dessus du plateau
  const mWood = maps && maps.wood ? std({ map: maps.wood.map, normalMap: maps.wood.normalMap, roughness: .7 }) : std({ color: 0xb98d5c, roughness: .7 }), mFrame = std({ color: 0x1d2024, roughness: .5, metalness: .5 });
  const top = mesh(group, rbox(.8, .04, .28, .008, 2), mWood, BX, BT - .02, 0);
  [-.33, .33].forEach(dx => { mesh(group, new T.BoxGeometry(.035, .4, .035), mFrame, BX + dx, .2, .105); mesh(group, new T.BoxGeometry(.035, .4, .035), mFrame, BX + dx, .2, -.105); mesh(group, new T.BoxGeometry(.035, .035, .245), mFrame, BX + dx, .0175, 0); });
  mesh(group, new T.BoxGeometry(.66, .03, .03), mFrame, BX, .1, 0);
  shadow(group, 1.05, .5, BX, 0, .45);

  /* ---------- le sac ---------- */
  pack.position.set(.42, 0, .02); pack.rotation.y = .6; group.add(pack);
  const body = mesh(pack, taper(rbox(.30, .46, .17, .04, 6), .46, .07), mBody, 0, .23, -.015, true);
  const pTop = mesh(pack, rbox(.25, .125, .06, .022, 3), mPocket, 0, .37, .075, true);
  mesh(pack, rbox(.225, .095, .006, .002, 1), mVelcro, 0, .37, .106);
  const pLow = mesh(pack, rbox(.262, .215, .07, .024, 3), mPocket, 0, .155, .08, true);
  mesh(pack, rbox(.236, .185, .006, .002, 1), mMolle, 0, .15, .116);
  const label = new T.Mesh(own(new T.PlaneGeometry(.062, .0175)), own(new T.MeshStandardMaterial({ map: labelT, roughness: .8 }))); label.position.set(0, .224, .1194); pack.add(label);
  /* fermetures et tirettes */
  mesh(pack, new T.BoxGeometry(.2, .004, .012), mDark, 0, .4605, 0); mesh(pack, new T.BoxGeometry(.22, .004, .02), mDark, 0, .4335, .08); mesh(pack, new T.BoxGeometry(.23, .004, .02), mDark, 0, .2635, .085);
  [[-.118, .405, .1, .25], [-.108, .398, .104, -.2], [-.126, .236, .108, .2], [-.116, .23, .112, -.25]].forEach(([x, y, z, rz]) => { const c = mesh(pack, new T.CylinderGeometry(.0035, .0035, .042, 6), mDark, x, y, z); c.rotation.z = rz; });
  /* poignée, bretelles, sangles de compression à boucles */
  const handle = mesh(pack, new T.TorusGeometry(.04, .007, 6, 14, Math.PI), mWeb, 0, .452, -.05); handle.scale.z = 2.2;
  [-.078, .078].forEach(x => { const s = mesh(pack, rbox(.065, .36, .03, .012, 2), mTrim, x, .26, -.112, true); s.rotation.x = .05; });
  [-1, 1].forEach(s => [.33, .215].forEach(y => { const t = (y) / .46, x = s * (.15 * (1 - .07 * t * t) + .003);
    mesh(pack, new T.BoxGeometry(.004, .022, .15), mWeb, x, y, -.015); mesh(pack, rbox(.012, .034, .04, .004, 1), mTrim, x + s * .004, y, .005); }));
  /* poche filet (côté droit) */
  mesh(pack, rbox(.05, .16, .12, .02, 2), mMesh, .16, .1, -.015);
  shadow(pack, .62, .5, 0, 0, .55);
  /* panneau velcro : trois emplacements */
  const slots = [-.074, 0, .074].map(x => { const m = new T.Mesh(own(new T.PlaneGeometry(.068, .068)), own(new T.MeshStandardMaterial({ roughness: .9, metalness: 0, alphaTest: .5 }))); m.position.set(x, .37, .1096); m.visible = false; pack.add(m); return m; });
  const texs = {}, tex = d => { if (!texs[d.id]) { const c = canvas(256, 256, g => drawPatch(g, 256, d)), t = own(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.userData = { c, d }; texs[d.id] = t; } return texs[d.id]; };
  fontsReady.then(() => { if (dead) return; for (const k in texs) { const t = texs[k]; drawPatch(t.userData.c.getContext("2d"), 256, t.userData.d); t.needsUpdate = true; } });

  /* ---------- objets sortis du sac ---------- */
  const items = {}, item = (k, parent) => { const g = new T.Group(); g.visible = false; (parent || group).add(g); return items[k] = g; };
  /* gourde, dans la poche filet */
  { const g = item("gourde", pack); mesh(g, new T.CylinderGeometry(.033, .033, .21, 18), mSteel, .176, .19, -.015, true); mesh(g, new T.CylinderGeometry(.026, .026, .035, 14), mDark, .176, .3125, -.015, true);
    const ring = mesh(g, new T.TorusGeometry(.014, .004, 5, 12), mDark, .176, .34, -.015); ring.rotation.y = .6; }
  /* maniques, accrochées par un mousqueton au panneau découpé */
  { const g = item("maniques", pack), tongue = rbox(.05, .115, .007, .003, 2), strap = rbox(.058, .028, .014, .005, 2), hole = new T.CircleGeometry(.008, 12);
    const k = mesh(g, new T.TorusGeometry(.013, .003, 5, 14), mSteel, -.082, .196, .124); k.scale.y = 1.5;
    [[-.097, .112, .125, .1, 0], [-.066, .108, .131, -.12, .1]].forEach(([x, y, z, rz, ry]) => { const m = new T.Group(); m.position.set(x, y, z); m.rotation.set(0, ry, rz); g.add(m);
      mesh(m, tongue, mLeather, 0, 0, 0, true); mesh(m, strap, mDark, 0, .046, 0, true); [-.012, .012].forEach(hx => { const h = mesh(m, hole, mIn, hx, -.034, .004); h.castShadow = false; }); }); }
  /* bloc de magnésie, sur le banc, avec ses miettes */
  { const g = item("magnesie"); const b = mesh(g, rbox(.095, .05, .06, .008, 2), mChalk, BX - .2, BT + .026, .02, true); b.rotation.y = .5;
    [[-.1, .07, .016], [-.13, -.06, .012], [-.27, .09, .014]].forEach(([x, z, s], i) => { const c = mesh(g, new T.BoxGeometry(s, s * .7, s), mChalk, BX + x, BT + s * .35, z); c.rotation.y = i * 1.3; });
    const dustT = own(softDisc(64, .05, 1)), dust = new T.Mesh(own(new T.PlaneGeometry(.34, .24)), own(new T.MeshBasicMaterial({ map: dustT, color: 0xffffff, transparent: true, opacity: .32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })));
    dust.rotation.x = -Math.PI / 2; dust.position.set(BX - .18, BT + .002, .02); g.add(dust); }
  /* bandes de poignet, roulées, sur le banc */
  { const g = item("poignets");
    const side = ctex(canvas(64, 64, (c, w, h) => { c.fillStyle = "#ece8df"; c.fillRect(0, 0, w, h); c.fillStyle = "#b8382c"; c.fillRect(0, h * .4, w, h * .2); c.fillStyle = "rgba(0,0,0,.08)"; for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h); }));
    const cap = ctex(canvas(64, 64, (c, w, h) => { c.fillStyle = "#e4dfd4"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(60,50,40,.55)"; c.lineWidth = 1.5; for (let r = 4; r < 32; r += 5) { c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.stroke(); } }));
    const mats = [std({ map: side, roughness: .95 }), std({ map: cap, roughness: .95 }), std({ map: cap, roughness: .95 })], roll = new T.CylinderGeometry(.027, .027, .07, 16);
    [[.08, .04, .4], [.02, -.06, -.75]].forEach(([x, z, ry]) => { const m = mesh(g, roll, mats, BX + x, BT + .027, z, true); m.rotation.set(0, ry, Math.PI / 2); }); }

  /* une seule pièce par matière et par ensemble (banc, sac, chaque objet) : beaucoup moins d'appels de rendu */
  const bake = parent => {
    const by = new Map(), out = [];
    parent.children.slice().forEach(m => { if (!m.isMesh || Array.isArray(m.material) || m.material.transparent || m.material.alphaTest || !m.castShadow) return;
      m.updateMatrix(); const add = (mat, line) => { const k = mat.uuid + (line ? "L" : ""); if (!by.has(k)) by.set(k, { mat, line, geos: [] }); by.get(k).geos.push(m.geometry.clone().applyMatrix4(m.matrix)); };
      add(m.material, false); if (m.children.length) add(lines.cel, true); parent.remove(m); });
    by.forEach(e => { const me = new T.Mesh(own(mergeGeometries(e.geos, false)), e.mat); e.geos.forEach(g => g.dispose()); me.castShadow = !e.line; me.receiveShadow = !e.line; if (e.line) { me.name = "liseré"; lined.push(me); } else out.push(me); parent.add(me); });
    return out;
  };
  const pick = bake(group).concat(bake(pack)); for (const k in items) { items[k].children.slice().forEach(c => { if (c.isGroup) { c.updateMatrix(); c.children.slice().forEach(m => { m.updateMatrix(); m.applyMatrix4(c.matrix); items[k].add(m); }); items[k].remove(c); } }); bake(items[k]); }
  for (let i = lined.length - 1; i >= 0; i--) if (!(lined[i].parent && lined[i].parent.parent)) lined.splice(i, 1);   // liserés des pièces fusionnées
  const col = new T.Color();
  return {
    group, pack, pick, slots, items,
    set(l) {
      col.set(l.bagColor || BAG.colors[0]); mBody.color.copy(col); mPocket.color.copy(col).multiplyScalar(.93); mTrim.color.copy(col).multiplyScalar(.72); mWeb.color.copy(col).multiplyScalar(.6);
      mVelcro.color.copy(col).multiplyScalar(.82); mMolle.color.copy(col); mMesh.color.copy(col).multiplyScalar(.55);
      slots.forEach((m, i) => { const d = BAG.patches.find(p => p.id === (l.patches || [])[i]); m.visible = !!d; if (d && m.material.map !== tex(d)) { m.material.map = tex(d); m.material.needsUpdate = true; } });
      for (const k in items) items[k].visible = (l.items || []).includes(k);
      const line = l.render === "mixte" ? lines.mixte : lines.cel; lined.forEach(m => { m.material = line; });
    },
    dispose() { dead = true; disp.forEach(o => o.dispose()); }
  };
}
