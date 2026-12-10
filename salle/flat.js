/* ======================= PERF LAB — SALLE : VIGNETTES DE LA BOUTIQUE =======================
   Chaque pièce du vestiaire dessinée à plat (comme une photo produit sur fond clair), avec son coloris et le même
   imprimé que sur l'athlète (prints.js). Vue de dos quand l'imprimé principal est au dos (`view: "dos"`).
   flatURL(item, look, way?) → data URL, gardée en cache par combinaison.
   ========================================================================================== */
import { paintTop, paintBottom, paintCap, paintWrap, inkOf, accentOf, tone, mix, lum, printFontsReady } from "./prints.js";

const N = 320, S = 360, cache = new Map();   // N : côté de l'image (px) ; S : px par mètre pour les imprimés
export const flatsReady = printFontsReady.then(() => cache.clear());

/* demi-silhouettes (côté droit, x depuis l'axe) ; la moitié gauche est en miroir */
const TOPS = {
  tee: [[30, 70], [76, 80], [120, 120], [102, 142], [74, 128], [76, 262]],
  oversize: [[32, 70], [90, 88], [130, 156], [104, 176], [86, 142], [90, 274]],
  cutoff: [[32, 70], [62, 76], [64, 96], [70, 140], [84, 172], [88, 274]],
  tank: [[26, 74], [44, 74], [50, 94], [64, 138], [72, 146], [74, 262]],
  long: [[30, 70], [76, 80], [140, 252], [118, 262], [74, 132], [76, 262]],
  sweat: [[32, 70], [86, 86], [144, 250], [118, 264], [82, 142], [86, 266]],
  sweatcrop: [[32, 70], [86, 86], [144, 250], [118, 264], [82, 142], [84, 214]],
  crop: [[28, 84], [42, 82], [62, 124], [66, 178]],
  none: [[26, 64], [70, 76], [86, 96], [80, 150], [64, 200], [62, 262]]
};
const BOTS = {
  short: { pts: [[82, 60], [100, 196], [16, 206], [0, 128]], band: 12 },
  ample: { pts: [[86, 60], [112, 184], [18, 194], [0, 124]], band: 22 },
  court: { pts: [[80, 60], [96, 150], [18, 158], [0, 118]], band: 12 },
  cuissard: { pts: [[72, 50], [68, 222], [16, 226], [0, 130]], band: 16 },
  legging: { pts: [[70, 50], [50, 300], [18, 300], [0, 130]], band: 16 },
  jogger: { pts: [[82, 56], [66, 288], [22, 290], [0, 132]], band: 14, cuff: 16 }
};
const mirror = pts => { const r = pts.map(([x, y]) => [N / 2 + x, y]), l = pts.slice().reverse().map(([x, y]) => [N / 2 - x, y]); return r.concat(l); };
function shape(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }
/* fond « studio » et ombre portée */
function studio(g) { const gr = g.createRadialGradient(N / 2, N * .42, 20, N / 2, N / 2, N * .75); gr.addColorStop(0, "#f6f5f2"); gr.addColorStop(1, "#e4e2dd"); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
/* modelé : lumière en haut à gauche, bords plus sombres, quelques plis */
function shade(g, pts, base, folds) {
  g.save(); shape(g, pts); g.clip();
  const gr = g.createLinearGradient(0, 40, N, N); gr.addColorStop(0, "rgba(255,255,255,.10)"); gr.addColorStop(.55, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.16)"); g.fillStyle = gr; g.fillRect(0, 0, N, N);
  g.strokeStyle = lum(base) > .5 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.06)"; g.lineWidth = 3; g.lineCap = "round";
  (folds || []).forEach(([x0, y0, x1, y1]) => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 6, (y0 + y1) / 2, x1, y1); g.stroke(); });
  g.restore();
  g.save(); shape(g, pts); g.strokeStyle = "rgba(20,18,16,.35)"; g.lineWidth = 1.5; g.stroke(); g.restore();
}
function cast(g, pts) { g.save(); g.shadowColor = "rgba(0,0,0,.22)"; g.shadowBlur = 14; g.shadowOffsetY = 6; g.fillStyle = "#000"; shape(g, pts); g.fill(); g.restore(); }

function drawTop(g, look, it) {
  const top = it.set.top, pts = mirror(TOPS[top] || TOPS.tee), base = top === "none" ? look.skin : look.tee, back = it.view === "dos";
  cast(g, pts); g.fillStyle = base; shape(g, pts); g.fill();
  if (top === "none") { shade(g, pts, base, [[140, 120, 150, 180], [180, 120, 170, 180], [160, 150, 160, 240]]); return; }
  /* imprimé : repère de la poitrine (ou du dos) centré */
  const Y = m => 110 + (1.36 - m) * S, off = { x: -9999, y: Y, s: S }, fr = { x: N / 2, y: Y, s: S };
  const trim = look.trim, o = { base, ink: inkOf(base, look, it.set.teePrint), accent: accentOf(base, look, it.set.teePrint) };
  g.save(); shape(g, pts); g.clip(); paintTop(g, it.set.teePrint, back ? off : fr, back ? fr : off, o); g.restore();
  /* encolure, bords-côtes, biais */
  const rib = ["oversize", "cutoff", "sweat", "sweatcrop"].includes(top) ? tone(base, .12) : trim;
  g.save(); g.lineCap = "round";
  if (top !== "crop") { g.strokeStyle = rib; g.lineWidth = back ? 5 : 7; g.beginPath(); back ? g.ellipse(N / 2, 70, 31, 6, 0, 0, Math.PI) : g.ellipse(N / 2, 72, 30, 14, 0, 0, Math.PI); g.stroke(); }
  if (!back && top !== "crop") { g.fillStyle = mix(base, "#000000", .45); g.beginPath(); g.ellipse(N / 2, 71, 27, 10, 0, 0, Math.PI); g.fill(); }
  if (top === "tee") { g.strokeStyle = trim; g.lineWidth = 5; [[120, 120, 102, 142], [-120, 120, -102, 142]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(N / 2 + a, b); g.lineTo(N / 2 + c, d); g.stroke(); }); }
  if (top === "tank") { g.strokeStyle = trim; g.lineWidth = 4; [1, -1].forEach(sd => { g.beginPath(); g.moveTo(N / 2 + sd * 44, 74); g.quadraticCurveTo(N / 2 + sd * 48, 128, N / 2 + sd * 72, 146); g.stroke(); }); }
  if (top === "sweat" || top === "sweatcrop") { const hy = top === "sweat" ? 266 : 214; g.fillStyle = rib; g.fillRect(N / 2 - 86, hy - 14, 172, 14); [1, -1].forEach(sd => { g.save(); g.translate(N / 2 + sd * 131, 257); g.rotate(sd * -.45); g.fillRect(-14, -8, 28, 16); g.restore(); }); }
  if (top === "crop") { g.fillStyle = trim; g.fillRect(N / 2 - 66, 166, 132, 12); }
  g.restore();
  shade(g, pts, base, [[110, 150, 120, 240], [210, 150, 200, 240], [150, 200, 170, 250]]);
}
function drawBottom(g, look, it) {
  const B = BOTS[it.set.bottom] || BOTS.short, pts = mirror(B.pts), base = look.shorts;
  cast(g, pts); g.fillStyle = base; shape(g, pts); g.fill();
  const kind = it.set.shortsPrint;
  if (kind && kind !== "uni") { g.save(); shape(g, pts); g.clip(); paintBottom(g, kind, { x: N / 2, y: m => 60 + (1.0 - m) * S, s: S }, { base, ink: inkOf(base, look, kind) }); g.restore(); }
  const top = B.pts[0][1], hw = B.pts[0][0];
  g.fillStyle = it.set.bottom === "jogger" ? tone(base, .12) : look.trim; g.fillRect(N / 2 - hw, top, hw * 2, B.band);
  if (it.set.bottom === "ample") { g.fillStyle = inkOf(look.trim, { ink: "ton" }); g.font = `700 11px "Zen Kaku Gothic New", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("MOSS LAB  ·  MOSS LAB  ·  MOSS LAB", N / 2, top + B.band / 2); }
  if (B.cuff) { g.fillStyle = tone(base, .12); [1, -1].forEach(sd => g.fillRect(N / 2 + sd * 44 - 22, 288 - B.cuff, 44, B.cuff)); }
  g.strokeStyle = "rgba(20,18,16,.3)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(N / 2, top + B.band); g.lineTo(N / 2, B.pts[3][1]); g.stroke();
  shade(g, pts, base, [[110, 110, 118, 170], [210, 110, 202, 170]]);
}
/* chaussettes, chaussures, accessoires : silhouettes simples (chemins 64 × 64 agrandis) */
const ICON = {
  sockL: "M24 36h16v8l12 8q4 6-4 6H30q-6 0-6-8Z", sockC: "M24 20h16v24l12 8q4 6-4 6H30q-6 0-6-8Z", sockH: "M24 5h16v39l12 8q4 6-4 6H30q-6 0-6-8Z",
  train: "M6 50q0-18 10-20l10 1 14 10 15 4q5 2 5 7Z", lift: "M6 46q0-16 10-18l10 1 14 12 15 5q5 2 5 6Z", run: "M5 47q1-16 11-18l10 1 14 10 14 4q6 2 7 5Z",
  cap: "M10 40q-1-24 22-24 19 0 21 20l9 7q-12 3-24-3Z", band: "M12 28q20-8 40 0v9q-20-8-40 0Z",
  belt: "M4 23h56v18H4Z", knee: "M10 12h18l-2 40H12ZM36 12h18l-2 40H38Z", wraps: "M11 16h16v32H11ZM37 16h16v32H37Z"
};
const SOLE = { train: "M6 50h54v4q0 2-2 2H8q-2 0-2-2Z", lift: "M6 44 34 50h26v4q0 2-2 2H8q-2 0-2-2Z", run: "M4 46h57q2 4-1 8-3 3-8 3H9q-5 0-5-6Z" };
function icon(g, d, fill, k) { const p = new Path2D(d); g.save(); g.translate(N * .1, N * .1); g.scale(k || 4, k || 4); g.shadowColor = "rgba(0,0,0,.2)"; g.shadowBlur = 4; g.shadowOffsetY = 1.5;
  g.fillStyle = fill; g.fill(p); g.shadowColor = "transparent"; g.strokeStyle = "rgba(20,18,16,.4)"; g.lineWidth = .4; g.stroke(p); g.restore(); return p; }
function drawOther(g, look, it) {
  const k = it.set && it.set.shoeType || it.set && it.set.sockH || it.tog;
  if (it.cat === "chaussures") { icon(g, ICON[k], look.shoe); icon(g, SOLE[k], look.sole);
    g.save(); g.translate(N * .1, N * .1); g.scale(4, 4); g.strokeStyle = look.sole; g.lineWidth = 1.6; g.lineCap = "round";
    (k === "lift" ? [[27, 33, 37, 40]] : [[27, 33, 23, 38], [32, 36, 28, 41], [37, 39, 34, 44]]).forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }); g.restore(); return; }
  if (it.cat === "chaussettes") { if (k === "none") { g.fillStyle = "#9a978f"; g.font = `500 22px "Zen Kaku Gothic New", sans-serif`; g.textAlign = "center"; g.fillText("Invisibles", N / 2, N / 2); return; }
    const d = ICON["sock" + ({ low: "L", crew: "C", high: "H" })[k]]; icon(g, d, look.socks);
    if (k !== "low") { g.save(); g.translate(N * .1, N * .1); g.scale(4, 4); g.fillStyle = look.trim; const y0 = k === "crew" ? 24 : 9; g.fillRect(24, y0, 16, 2.2); g.fillRect(24, y0 + 4, 16, 2.2); g.restore(); } return; }
  if (k === "cap") { const p = icon(g, ICON.cap, look.capColor); const c = document.createElement("canvas"); c.width = 256; c.height = 128; paintCap(c.getContext("2d"), { base: look.capColor, accent: look.trim });
    g.save(); g.translate(N * .1, N * .1); g.scale(4, 4); g.clip(p); g.drawImage(c, 14, 20, 34, 17); g.restore(); return; }
  if (k === "wraps") { const p = icon(g, ICON.wraps, look.gear); const c = document.createElement("canvas"); c.width = 256; c.height = 64; paintWrap(c.getContext("2d"), { base: look.gear, accent: look.trim });
    g.save(); g.translate(N * .1, N * .1); g.scale(4, 4); g.clip(p); [11, 37].forEach(x => { g.save(); g.translate(x + 16, 16); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0, 32, 16); g.restore(); }); g.restore(); return; }
  if (k === "band") { icon(g, ICON.band, look.trim); return; }
  icon(g, ICON[k === "sleeves" ? "knee" : k] || ICON.belt, k === "belt" ? mix(look.gear, "#3a2a1e", .35) : look.gear);
}

/* way : coloris à montrer (sinon celui porté) */
export function flatURL(it, look, way) {
  const L = { ...look }; if (way && it.colors[0]) L[it.colors[0]] = way;
  if (it.set) Object.assign(L, it.set);
  const key = it.id + "|" + it.colors.concat(["skin", "ink", "sole", "trim"]).map(k => L[k]).join(",");
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"); studio(g);
  if (it.cat === "haut") drawTop(g, L, it); else if (it.cat === "bas") drawBottom(g, L, it); else drawOther(g, L, it);
  const url = c.toDataURL("image/jpeg", .86); cache.set(key, url); return url;
}
