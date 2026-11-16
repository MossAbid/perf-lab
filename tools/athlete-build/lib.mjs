/* Outils du convertisseur MakeHuman → Salle : lecture OBJ / target / mhclo, vecteurs. */
import fs from "node:fs";

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
  mean: l => { const s = [0, 0, 0]; l.forEach(p => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return [s[0] / l.length, s[1] / l.length, s[2] / l.length]; }
};
/* repère d'os comme dans athlete.js : Y le long de l'os, X la charnière (orthogonalisée), Z = X × Y. Colonnes [X, Y, Z]. */
export function basis(bx, by) {
  const Y = V.norm(by), X = V.norm(V.sub(bx, V.mul(Y, V.dot(bx, Y)))), Z = V.cross(X, Y);
  return [X, Y, Z];
}
export const rotY = (B, ang) => {   // tourne X et Z autour de Y
  const [X, Y, Z] = B, c = Math.cos(ang), s = Math.sin(ang);
  return [V.add(V.mul(X, c), V.mul(Z, -s)), Y, V.add(V.mul(X, s), V.mul(Z, c))];
};
export const sm = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };

export function loadObj(file) {
  const v = [], vt = [], faces = []; let g = "";
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (line.startsWith("v ")) { const w = line.split(/\s+/); v.push([+w[1], +w[2], +w[3]]); }
    else if (line.startsWith("vt ")) { const w = line.split(/\s+/); vt.push([+w[1], +w[2]]); }
    else if (line.startsWith("g ")) g = line.slice(2).trim();
    else if (line.startsWith("f ")) {
      const w = line.trim().split(/\s+/).slice(1), vi = [], ti = [];
      w.forEach(x => { const p = x.split("/"); vi.push(+p[0] - 1); ti.push(p[1] ? +p[1] - 1 : -1); });
      faces.push({ vi, ti, g });
    }
  }
  return { v, vt, faces };
}
export function loadTarget(file) {
  const out = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line || line[0] === "#") continue; const w = line.trim().split(/\s+/); if (w.length < 4) continue;
    out.push([+w[0], +w[1], +w[2], +w[3]]);
  }
  return out;
}
/* mhclo : sommets de référence, échelles, sommets du corps à masquer */
export function loadMhclo(file) {
  const o = { scale: {}, refs: [], del: new Set(), keys: {} }; let mode = "";
  for (const raw of fs.readFileSync(file, "utf8").split("\n")) {
    const line = raw.trim(); if (!line || line[0] === "#") continue; const w = line.split(/\s+/);
    if (w[0] === "verts") { mode = "verts"; continue; }
    if (w[0] === "delete_verts") { mode = "del"; continue; }
    if (/^[a-z_]/i.test(w[0]) && isNaN(+w[0])) {
      const m = /^([xyz])_scale$/.exec(w[0]); if (m) o.scale[m[1]] = [+w[1], +w[2], +w[3]]; else o.keys[w[0]] = w.slice(1).join(" ");
      continue;
    }
    if (mode === "verts") {
      if (w.length === 1) o.refs.push({ v: [+w[0], 0, 1], w: [1, 0, 0], d: [0, 0, 0] });
      else o.refs.push({ v: [+w[0], +w[1], +w[2]], w: [+w[3], +w[4], +w[5]], d: w.length > 6 ? [+w[6], +w[7], +w[8]] : [0, 0, 0] });
    } else if (mode === "del") {
      for (let i = 0; i < w.length; i++) {
        if (w[i + 1] === "-") { for (let k = +w[i]; k <= +w[i + 2]; k++) o.del.add(k); i += 2; } else o.del.add(+w[i]);
      }
    }
  }
  return o;
}
/* positions d'un proxy ajusté sur le corps (coordonnées MakeHuman) */
export function fitProxy(clo, body) {
  const sc = ["x", "y", "z"].map((a, n) => { const s = clo.scale[a]; return s ? Math.abs(body[s[0]][n] - body[s[1]][n]) / s[2] : 1; });
  return clo.refs.map(r => { const p = [0, 0, 0];
    for (let k = 0; k < 3; k++) for (let n = 0; n < 3; n++) p[n] += body[r.v[k]][n] * r.w[k];
    return [p[0] + r.d[0] * sc[0], p[1] + r.d[1] * sc[1], p[2] + r.d[2] * sc[2]]; });
}
/* composantes connexes d'un maillage (par sommets partagés) */
export function components(nv, faces) {
  const par = Array.from({ length: nv }, (_, i) => i), find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  faces.forEach(f => { const a = find(f.vi[0]); for (let k = 1; k < f.vi.length; k++) par[find(f.vi[k])] = a; });
  return i => find(i);
}
