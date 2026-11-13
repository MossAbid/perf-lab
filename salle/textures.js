/* ======================= PERF LAB — SALLE : TEXTURES =======================
   Cartes PBR générées en code (couleur, normales, rugosité) : aucun fichier image.
   ========================================================================== */
import * as T from "./vendor/three.module.min.js";

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
function tex(c, srgb, rx, ry, aniso) {
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = aniso || 4; return t;
}
export const colorTex = (c, rx, ry, aniso) => tex(c, true, rx, ry, aniso);
export const dataTex = (c, rx, ry, aniso) => tex(c, false, rx, ry, aniso);
/* texture dessinée, redessinable (tableau blanc, bol, horloge) */
export function liveTex(w, h, draw) { const c = canvas(w, h, draw), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.redraw = () => { draw(c.getContext("2d"), w, h); t.needsUpdate = true; }; return t; }

/* carte de normales à partir d'une carte de hauteur (niveaux de gris), répétable */
export function normalFromHeight(hc, strength) {
  const w = hc.width, h = hc.height, src = hc.getContext("2d").getImageData(0, 0, w, h).data;
  return canvas(w, h, g => {
    const out = g.createImageData(w, h), d = out.data, H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) / 255 * strength, dy = (H(x, y + 1) - H(x, y - 1)) / 255 * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      d[i] = (-dx / l * .5 + .5) * 255; d[i + 1] = (dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
  });
}
const speck = (g, r, n, w, h, col, s0, s1) => { for (let i = 0; i < n; i++) { g.fillStyle = col(r); const s = s0 + r() * (s1 - s0); g.fillRect(r() * w, r() * h, s, s); } };

/* ---------- jeux de cartes par matière ---------- */
export function makeMaps(size) {
  const N = size || 1024, M = {};
  /* caoutchouc de sol : dalles d'un mètre, grain et paillettes */
  {
    const r = rng(11), col = canvas(N, N, (g, w, h) => {
      g.fillStyle = "#26292d"; g.fillRect(0, 0, w, h);
      speck(g, r, 9000, w, h, r => `rgba(${200 + r() * 55 | 0},${200 + r() * 55 | 0},${210 + r() * 45 | 0},${.05 + r() * .12})`, 1, 2.6);
      speck(g, r, 1500, w, h, r => `rgba(90,130,170,${.10 + r() * .2})`, 1, 2.2);
      g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 3; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, h); g.moveTo(0, i * h / 2); g.lineTo(w, i * h / 2); g.stroke(); }
    }), hgt = canvas(N, N, (g, w, h) => {
      g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
      speck(g, r, 26000, w, h, r => { const k = r() * 90 + 80 | 0; return `rgba(${k},${k},${k},.5)`; }, 1, 3);
      g.strokeStyle = "#202020"; g.lineWidth = 4; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, h); g.moveTo(0, i * h / 2); g.lineTo(w, i * h / 2); g.stroke(); }
    }), rough = canvas(N / 2, N / 2, (g, w, h) => { g.fillStyle = "#d2d2d2"; g.fillRect(0, 0, w, h); speck(g, r, 500, w, h, r => `rgba(120,120,120,${r() * .25})`, 20, 90); });
    M.rubber = { map: colorTex(col), normalMap: dataTex(normalFromHeight(hgt, 2.2)), roughnessMap: dataTex(rough) };
  }
  /* bois du plateau : lames dans la longueur, veinage, joints */
  {
    const r = rng(23), P = 8, draw = (g, w, h, mode) => {
      g.fillStyle = mode === "h" ? "#909090" : mode === "r" ? "#8a8a8a" : "#b88a55"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < P; i++) {
        const x0 = i * w / P, pw = w / P, rr = rng(100 + i);
        if (mode === "c") { g.fillStyle = `rgba(${rr() > .5 ? "255,225,180" : "70,40,12"},${.05 + rr() * .12})`; g.fillRect(x0, 0, pw, h); }
        for (let k = 0; k < 90; k++) {   // veines
          const x = x0 + rr() * pw, y = rr() * h, len = 60 + rr() * 400, a = mode === "c" ? .04 + rr() * .12 : .10 + rr() * .2;
          g.strokeStyle = mode === "c" ? `rgba(80,45,15,${a})` : `rgba(60,60,60,${a})`; g.lineWidth = .6 + rr() * 1.4;
          g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + rr() * 6 - 3, y + len * .3, x + rr() * 6 - 3, y + len * .6, x + rr() * 4 - 2, y + len); g.stroke();
        }
        for (let k = 0; k < 2; k++) { const y = rr() * h; g.fillStyle = mode === "c" ? "rgba(50,28,8,.5)" : "rgba(30,30,30,.9)"; g.fillRect(x0, y, pw, 3); }   // abouts de lames
        g.fillStyle = mode === "c" ? "rgba(45,25,8,.6)" : "rgba(20,20,20,1)"; g.fillRect(x0 - 1.5, 0, 3, h);
      }
      if (mode === "r") speck(g, r, 300, w, h, r => `rgba(${r() > .5 ? 255 : 0},${r() > .5 ? 255 : 0},${r() > .5 ? 255 : 0},${r() * .10})`, 20, 80);
    };
    const hgt = canvas(N / 2, N, (g, w, h) => draw(g, w, h, "h"));
    M.wood = { map: colorTex(canvas(N / 2, N, (g, w, h) => draw(g, w, h, "c"))), normalMap: dataTex(normalFromHeight(hgt, 1.6)), roughnessMap: dataTex(canvas(N / 4, N / 2, (g, w, h) => draw(g, w, h, "r"))) };
  }
  /* béton : marbrures et pores */
  {
    const r = rng(37), col = canvas(N / 2, N / 2, (g, w, h) => {
      g.fillStyle = "#8f9296"; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) { const x = r() * w, y = r() * h, s = 30 + r() * 120, gr = g.createRadialGradient(x, y, 0, x, y, s); const k = r() > .5 ? 255 : 0; gr.addColorStop(0, `rgba(${k},${k},${k},${.03 + r() * .05})`); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
      speck(g, r, 2500, w, h, r => `rgba(40,40,40,${r() * .25})`, 1, 2.5);
    }), hgt = canvas(N / 2, N / 2, (g, w, h) => { g.fillStyle = "#909090"; g.fillRect(0, 0, w, h); speck(g, r, 7000, w, h, r => `rgba(30,30,30,${r() * .6})`, 1, 3); speck(g, r, 5000, w, h, r => `rgba(220,220,220,${r() * .3})`, 1, 3); });
    M.concrete = { map: colorTex(col), normalMap: dataTex(normalFromHeight(hgt, 1.4)) };
  }
  /* mur : parpaings peints (joints en creux, peau d'orange du rouleau) */
  {
    const r = rng(41), hgt = canvas(N, N, (g, w, h) => {
      g.fillStyle = "#a0a0a0"; g.fillRect(0, 0, w, h);
      speck(g, r, 30000, w, h, r => { const k = 110 + r() * 100 | 0; return `rgba(${k},${k},${k},.35)`; }, 1, 3.5);
      g.fillStyle = "#3a3a3a"; const bh = h / 8, bw = w / 4;
      for (let j = 0; j < 8; j++) { g.fillRect(0, j * bh - 3, w, 6); for (let i = 0; i < 5; i++) g.fillRect(i * bw + (j % 2 ? bw / 2 : 0) - 3, j * bh, 6, bh); }
    });
    M.wall = { normalMap: dataTex(normalFromHeight(hgt, 1.5)) };
  }
  /* acier brossé : stries fines dans la rugosité */
  {
    const r = rng(53), rough = canvas(512, 512, (g, w, h) => { g.fillStyle = "#6a6a6a"; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const k = r() > .5 ? 255 : 0; g.fillStyle = `rgba(${k},${k},${k},${r() * .16})`; g.fillRect(0, r() * h, w, .6 + r() * 1.4); } });
    M.steel = { roughnessMap: dataTex(rough) };
  }
  /* moletage de la barre : croisillons */
  {
    const hgt = canvas(128, 128, (g, w, h) => { g.fillStyle = "#606060"; g.fillRect(0, 0, w, h); g.strokeStyle = "#e0e0e0"; g.lineWidth = 2.2; for (let i = -8; i < 16; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 128, 128); g.moveTo(i * 16 + 128, 0); g.lineTo(i * 16, 128); g.stroke(); } });
    M.knurl = { normalMap: dataTex(normalFromHeight(hgt, 3)) };
  }
  /* tissu / vinyle : grain fin */
  {
    const r = rng(61), hgt = canvas(256, 256, (g, w, h) => { g.fillStyle = "#808080"; g.fillRect(0, 0, w, h); speck(g, r, 9000, w, h, r => { const k = 60 + r() * 140 | 0; return `rgba(${k},${k},${k},.5)`; }, 1, 2.5); });
    M.grain = { normalMap: dataTex(normalFromHeight(hgt, 1.2)) };
  }
  return M;
}
/* disque doux (particules, ombres de contact) */
export function softDisc(size, inner, alpha) {
  return new T.CanvasTexture(canvas(size, size, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, w * (inner || 0) / 2, w / 2, w / 2, w / 2); gr.addColorStop(0, `rgba(255,255,255,${alpha == null ? 1 : alpha})`); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, w); }));
}
export function disposeMaps(M) { for (const k in M) for (const j in M[k]) M[k][j].dispose(); }
