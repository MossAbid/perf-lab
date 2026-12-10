/* ======================= PERF LAB — SALLE : IMPRIMÉS DU VESTIAIRE =======================
   Dessins des collections Moss Lab (style « vestiaire de box » : gothique grand format, gravure dans un anneau
   de texte, ton sur ton sur coloris délavés, camouflage et numéro de cuisse). Aucun logo ni nom de marque réelle.
   Partagés par la 3D (athlete3.js : textures projetées sur le haut, le bas, la casquette et les poignets) et par
   les vignettes de la boutique (flat.js). Chaque peintre reçoit un repère : { x (centre, px), y (m → px), s (px par m) }.
   ======================================================================================= */
export const GOTH = '"Grenze Gotisch", "Zen Kaku Gothic New", serif', SANS = '"Zen Kaku Gothic New", system-ui, sans-serif';
export const printFontsReady = (typeof document !== "undefined" && document.fonts && document.fonts.load
  ? Promise.all([document.fonts.load('700 80px "Grenze Gotisch"'), document.fonts.load('700 40px "Zen Kaku Gothic New"')]) : Promise.resolve()).catch(() => { });

/* ---------- couleurs ---------- */
const hex2 = h => { const n = parseInt(String(h).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const toHex = c => "#" + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const lum = h => { const [r, g, b] = hex2(h); return (r * .299 + g * .587 + b * .114) / 255; };
export const mix = (a, b, k) => { const A = hex2(a), B = hex2(b); return toHex(A.map((v, i) => v + (B[i] - v) * k)); };
/* encre « ton sur ton » : un peu plus claire sur un fond sombre, un peu plus sombre sur un fond clair */
export const tone = (base, k) => lum(base) > .5 ? mix(base, "#000000", k || .24) : mix(base, "#ffffff", k || (lum(base) < .2 ? .3 : .22));
/* les imprimés « collection » sont ton sur ton par défaut ; les anciens (Club, Perf Lab, No Rep…) restent contrastés */
export const TONAL = ["gothic", "kintsugi", "athletic", "cycle1", "numero"];
/* accent (barres, gravure dorée, mot « Kintsugi ») : la couleur de liseré, sauf ton sur ton choisi sur un imprimé de collection */
export const accentOf = (base, look, print) => look.ink === "trim" || print === "kintsugi" || !TONAL.includes(print) ? look.trim : tone(base);
export const inkOf = (base, look, print) => look && look.ink === "trim" ? look.trim : !print || TONAL.includes(print) ? tone(base) : lum(base) > .55 ? "#16181b" : "#f2f0ea";
const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/* ---------- outils de dessin ---------- */
function text(g, s, x, y, px, o) {
  o = o || {}; g.save(); g.font = `${o.w || 700} ${px}px ${o.f || SANS}`; g.textAlign = o.a || "center"; g.textBaseline = "middle";
  try { g.letterSpacing = (o.sp || 0) + "px"; } catch (e) { }
  if (o.maxW) { const m = g.measureText(s).width; if (m > o.maxW) { g.translate(x, y); g.scale(o.maxW / m, 1); x = 0; y = 0; } }
  g.fillText(s, x + (o.a === "left" ? 0 : (o.sp || 0) / 2), y); g.restore();
}
/* texte sur un cercle (anneau de la gravure) */
function ringText(g, s, cx, cy, r, px) {
  g.save(); g.font = `700 ${px}px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle";
  const chars = [...s], step = Math.PI * 2 / chars.length;
  chars.forEach((ch, i) => { const a = -Math.PI / 2 + i * step; g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); });
  g.restore();
}
/* gravure : bol kintsugi hachuré, fêlure dorée, dans un double anneau de texte */
function emblem(g, cx, cy, R, ink, accent) {
  g.save(); g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = Math.max(1, R * .025);
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(cx, cy, R * .78, 0, Math.PI * 2); g.stroke();
  ringText(g, "STRENGTH IN THE CRACKS · MOSS LAB · EST. 2026 · ", cx, cy, R * .89, Math.max(6, R * .12));
  /* bol vu de trois quarts */
  const w = R * .6, top = cy - R * .08, bot = cy + R * .42;
  const bowl = () => { g.beginPath(); g.moveTo(cx - w, top); g.bezierCurveTo(cx - w, bot, cx + w, bot, cx + w, top); g.ellipse(cx, top, w, w * .22, 0, 0, Math.PI, false); g.closePath(); };
  g.save(); bowl(); g.clip(); g.lineWidth = Math.max(.8, R * .018);
  for (let i = -20; i < 20; i++) { const x = cx + i * R * .055; g.globalAlpha = .55 + .45 * Math.max(0, i / 20); g.beginPath(); g.moveTo(x, top - R); g.lineTo(x + R * .35, bot + R); g.stroke(); }   // hachures : ombre à droite
  g.restore(); g.globalAlpha = 1;
  g.lineWidth = Math.max(1, R * .03); bowl(); g.stroke();
  g.beginPath(); g.ellipse(cx, top, w, w * .22, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.ellipse(cx, bot - R * .02, w * .32, w * .07, 0, 0, Math.PI * 2); g.stroke();   // pied
  /* fêlure réparée à l'or (couleur d'accent) */
  g.strokeStyle = accent; g.lineWidth = Math.max(1.5, R * .05); g.lineJoin = "round"; g.beginPath();
  [[-.2, -.02], [-.1, .1], [-.16, .2], [-.02, .3], [.04, .38]].forEach(([x, y], i) => i ? g.lineTo(cx + x * R, top + y * R) : g.moveTo(cx + x * R, top + y * R)); g.stroke();
  /* étoiles de part et d'autre */
  g.fillStyle = ink; [-1, 1].forEach(sd => star(g, cx + sd * R * .58, cy - R * .42, R * .07)); g.restore();
}
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
/* petite marque : bol stylisé (remplace le traditionnel petit logo sous l'imprimé poitrine) */
export function mark(g, x, y, r, ink) {
  g.save(); g.strokeStyle = ink; g.lineWidth = Math.max(1, r * .22); g.lineCap = "round";
  g.beginPath(); g.moveTo(x - r, y - r * .3); g.bezierCurveTo(x - r, y + r, x + r, y + r, x + r, y - r * .3); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(x - r * .2, y - r * .3); g.lineTo(x + r * .05, y + r * .25); g.stroke(); g.restore();
}

/* ---------- hauts ----------
   front / back : repères de la poitrine et du dos. o : { base, ink, accent } */
export const TOP_PRINTS = {
  mosslab(g, F, B, o) {
    text(g, "MOSS LAB", F.x + .085 * F.s, F.y(1.365), .02 * F.s, { sp: 2 }); g.fillStyle = o.accent; g.fillRect(F.x + .045 * F.s, F.y(1.348), .08 * F.s, Math.max(2, .0035 * F.s)); g.fillStyle = o.ink;
    text(g, "MOSS", B.x, B.y(1.37), .087 * B.s, { sp: 6 }); text(g, "LAB", B.x, B.y(1.292), .087 * B.s, { sp: 22 });
    g.fillStyle = o.accent; g.fillRect(B.x - .108 * B.s, B.y(1.248), .216 * B.s, Math.max(2, .006 * B.s)); g.fillStyle = o.ink; text(g, "EST. 2026", B.x, B.y(1.222), .018 * B.s, { sp: 5 });
  },
  perflab(g, F, B, o) {
    text(g, "PERF LAB", F.x, F.y(1.335), .052 * F.s, { sp: 7 }); g.fillStyle = o.accent; g.fillRect(F.x - .094 * F.s, F.y(1.3), .188 * F.s, Math.max(2, .005 * F.s));
    g.fillStyle = o.ink; text(g, "PERF LAB", B.x, B.y(1.4), .019 * B.s, { sp: 4 });
  },
  bande(g, F, B, o) {
    g.fillStyle = o.accent; g.fillRect(0, F.y(1.345), g.canvas.width, .05 * F.s); g.fillStyle = o.ink; g.fillRect(0, F.y(1.288), g.canvas.width, Math.max(2, .005 * F.s)); text(g, "MOSS LAB", F.x + .085 * F.s, F.y(1.395), .015 * F.s, { sp: 2 });
  },
  norep(g, F, B, o) {
    g.strokeStyle = o.ink; g.lineWidth = Math.max(2, .005 * F.s); g.strokeRect(F.x - .1 * F.s, F.y(1.37), .2 * F.s, .075 * F.s); text(g, "NO REP", F.x, F.y(1.334), .047 * F.s, { sp: 3 });
    g.fillStyle = o.accent; text(g, "MOSS LAB", B.x, B.y(1.4), .019 * B.s, { sp: 4 });
  },
  /* Constance : grand « Moss Lab » gothique poitrine, ton sur ton ; petit texte et marque dessous ; nuque */
  gothic(g, F, B, o) {
    text(g, "Moss Lab", F.x, F.y(1.315), .085 * F.s, { f: GOTH, maxW: .3 * F.s });
    text(g, "STRENGTH  ·  CONSTANCE", F.x, F.y(1.258), .013 * F.s, { sp: 3 }); mark(g, F.x, F.y(1.225), .011 * F.s, o.ink);
    text(g, "Moss Lab", B.x, B.y(1.44), .03 * B.s, { f: GOTH });
  },
  /* Kintsugi : petit gothique poitrine, gravure du bol dans l'anneau au dos, grand mot gothique par-dessus */
  kintsugi(g, F, B, o) {
    text(g, "Moss Lab", F.x + .08 * F.s, F.y(1.36), .036 * F.s, { f: GOTH });
    emblem(g, B.x, B.y(1.29), .125 * B.s, o.ink, o.accent);
    g.fillStyle = o.accent; text(g, "Kintsugi", B.x, B.y(1.25), .1 * B.s, { f: GOTH, maxW: .36 * B.s });
    g.fillStyle = o.ink; text(g, "RÉPARÉ  ·  PLUS FORT", B.x, B.y(1.125), .016 * B.s, { sp: 4 });
  },
  /* Athletic Dept. : lettrage universitaire en arc, grand numéro */
  athletic(g, F, B, o) {
    g.save(); g.font = `700 ${.05 * F.s}px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; try { g.letterSpacing = "4px"; } catch (e) { }
    const word = "MOSS LAB", R = .32 * F.s, cy = F.y(1.36) + R, n = word.length, span = .5;
    [...word].forEach((ch, i) => { const a = -Math.PI / 2 + (i - (n - 1) / 2) * span / (n - 1) * 1.6; g.save(); g.translate(F.x + Math.cos(a) * R, cy + Math.sin(a) * R); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); });
    g.restore();
    g.fillStyle = o.accent; text(g, "26", F.x, F.y(1.255), .085 * F.s, { w: 700 }); g.fillStyle = o.ink; text(g, "ATHLETIC DEPT.", F.x, F.y(1.19), .016 * F.s, { sp: 4 });
    text(g, "MOSS LAB ATHLETIC", B.x, B.y(1.43), .016 * B.s, { sp: 4 });
  },
  /* Tee du cycle 1 (trophée) */
  cycle1(g, F, B, o) {
    text(g, "CYCLE 1", F.x + .08 * F.s, F.y(1.365), .02 * F.s, { sp: 3 });
    text(g, "Finisher", B.x, B.y(1.37), .09 * B.s, { f: GOTH }); g.fillStyle = o.accent; text(g, "CYCLE 1  ·  9 SEMAINES", B.x, B.y(1.29), .02 * B.s, { sp: 4 });
  }
};
export function paintTop(g, print, F, B, o) {
  const p = TOP_PRINTS[print]; if (!p) return;
  g.save(); g.fillStyle = o.ink; p(g, F, B, o); g.restore();
}

/* ---------- bas : uni, camouflage, rayures « tigre », numéro de cuisse ----------
   Le motif couvre toute la texture ; le numéro se pose sur la cuisse gauche (repère F, x < 0 = gauche de l'athlète). */
export function paintBottom(g, kind, F, o) {
  const W = g.canvas.width, H = g.canvas.height, r = rng(kind === "tigre" ? 41 : 17);
  if (kind === "camo") {
    const cols = [mix(o.base, "#000000", .32), mix(o.base, "#ffffff", .14), mix(o.base, "#000000", .14)];
    cols.forEach((c, k) => { g.fillStyle = c; for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H, rr = (.02 + r() * .035) * F.s; g.beginPath();
      for (let a = 0; a < 7; a++) { const t = a / 7 * Math.PI * 2, q = rr * (.6 + r() * .7); g.lineTo(x + Math.cos(t) * q * 1.6, y + Math.sin(t) * q); } g.closePath(); g.fill(); } });
  } else if (kind === "tigre") {
    g.fillStyle = mix(o.base, "#000000", .35);
    for (let i = 0; i < 110; i++) { const y = r() * H, x0 = r() * W, len = (.06 + r() * .12) * F.s, th = (.006 + r() * .01) * F.s, wav = r() * 6;
      g.beginPath(); g.moveTo(x0, y); for (let k = 0; k <= 12; k++) { const t = k / 12; g.lineTo(x0 + t * len, y + Math.sin(t * 6 + wav) * th * .8 - th * Math.sin(t * Math.PI)); }
      for (let k = 12; k >= 0; k--) { const t = k / 12; g.lineTo(x0 + t * len, y + Math.sin(t * 6 + wav) * th * .8 + th * Math.sin(t * Math.PI)); } g.closePath(); g.fill(); }
  } else if (kind === "numero") {
    const x = F.x - .1 * F.s, y = F.y(.66);
    g.fillStyle = o.ink; g.strokeStyle = o.ink; g.lineWidth = Math.max(1, .002 * F.s);
    g.beginPath(); g.arc(x, y - .055 * F.s, .022 * F.s, 0, Math.PI * 2); g.stroke(); mark(g, x, y - .057 * F.s, .01 * F.s, o.ink);
    text(g, "26", x, y, .06 * F.s, { w: 700 }); text(g, "MOSS LAB", x, y + .04 * F.s, .011 * F.s, { sp: 2 });
  }
}

/* ---------- casquette : « Moss Lab » gothique sur le devant, en couleur de liseré ---------- */
export function paintCap(g, o) {
  const W = g.canvas.width, H = g.canvas.height; g.fillStyle = o.base; g.fillRect(0, 0, W, H);
  g.fillStyle = o.accent; text(g, "Moss Lab", W / 2, H * .52, H * .3, { f: GOTH, maxW: W * .42 });
}
/* ---------- bandes de poignet : grand lettrage répété autour du poignet ---------- */
export function paintWrap(g, o) {
  const W = g.canvas.width, H = g.canvas.height; g.fillStyle = o.base; g.fillRect(0, 0, W, H);
  g.fillStyle = o.accent; for (let k = 0; k < 2; k++) text(g, "MOSS LAB", W * (.25 + k * .5), H / 2, H * .62, { sp: 2, maxW: W * .44 });
}
