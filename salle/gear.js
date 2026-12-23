/* ======================= PERF LAB — SALLE : MATÉRIEL VIVANT =======================
   Disques (couleurs IWF), barre olympique à ressort et flexion, bol kintsugi, particules.
   ================================================================================= */
import * as T from "./vendor/three.module.min.js";
import { canvas, colorTex, liveTex, softDisc } from "./textures.js";

const FONT = '"Zen Kaku Gothic New",system-ui,sans-serif';
export const PLATE = {
  "25": { hex: "#C8342A", r: .225, th: .062, txt: "#FFFFFF" }, "20": { hex: "#1F5DB8", r: .225, th: .054, txt: "#FFFFFF" },
  "15": { hex: "#E3B325", r: .225, th: .044, txt: "#1E2328" }, "10": { hex: "#27804F", r: .225, th: .034, txt: "#FFFFFF" },
  "5": { hex: "#EDEDE8", r: .115, th: .026, txt: "#1E2328" }, "2.5": { hex: "#C8342A", r: .095, th: .020, txt: "#FFFFFF" }, "1.25": { hex: "#8D949B", r: .08, th: .016, txt: "#1E2328" }
};
const fmt = n => String(n).replace(".", ",");
export function platesFor(total) { let side = (total - 20) / 2; const out = []; [25, 20, 15, 10, 5, 2.5, 1.25].forEach(p => { while (side + 1e-9 >= p) { out.push(p); side -= p; } }); return out; }

/* ---------- disques : profil tourné (jante, face en retrait, insert acier), marquage sur les faces ---------- */
export function createPlates() {
  const cache = {}, live = [];
  function assets(kg) {
    const k = String(kg); if (cache[k]) return cache[k];
    const P = PLATE[k], h = P.th / 2, R = P.r, big = R > .2, rim = big ? .045 : .02, ins = big ? .055 : .034;
    const pts = [[.0255, -h * .7], [ins, -h * .72], [ins + .01, -h * .5], [R - rim, -h * .5], [R - rim + .015, -h], [R - .006, -h], [R, -h + .006],
      [R, h - .006], [R - .006, h], [R - rim + .015, h], [R - rim, h * .5], [ins + .01, h * .5], [ins, h * .72], [.0255, h * .7]].map(p => new T.Vector2(p[0], p[1]));
    const geo = new T.LatheGeometry(pts, 56); geo.rotateZ(Math.PI / 2); geo.computeVertexNormals();
    const S = pts.length - 1, face = liveTex(1024, 13 * 48, (g, w, H) => {
      const row = H / S; g.fillStyle = P.hex; g.fillRect(0, 0, w, H);
      g.fillStyle = "#AEB5BB"; g.fillRect(0, 0, w, row * 1.02); g.fillRect(0, H - row * 1.02, w, row * 1.02);
      const band = (i, flip) => {   // face en retrait : entre les points i et i+1
        const y0 = flip ? (S - i - 1) * row : i * row; g.save(); g.beginPath(); g.rect(0, y0, w, row); g.clip();
        g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(0, y0 + row * (flip ? .1 : .82), w, row * .08);
        g.fillStyle = P.txt; g.textAlign = "center"; g.textBaseline = "middle";
        for (let q = 0; q < 4; q++) {
          g.save(); g.translate((q + .5) * w / 4, y0 + row / 2); if (flip) g.scale(-1, 1); else g.scale(1, -1);
          g.scale(big ? .62 : .5, 1); g.font = (q % 2 ? "500 " : "700 ") + Math.round(row * (q % 2 ? .34 : .62)) + "px " + FONT;
          g.fillText(q % 2 ? "PERF LAB" : fmt(kg) + " kg", 0, 0); g.restore();
        }
        g.restore();
      };
      band(2, false); band(2, true);
    });
    live.push(face);
    cache[k] = { geo, mat: new T.MeshStandardMaterial({ map: face, roughness: .62, metalness: .02 }), th: P.th, r: R };
    return cache[k];
  }
  return {
    mesh(kg) { const a = assets(kg), m = new T.Mesh(a.geo, a.mat); m.castShadow = true; m.receiveShadow = true; return m; },
    assets, redraw() { live.forEach(t => t.redraw()); },
    dispose() { for (const k in cache) { cache[k].geo.dispose(); cache[k].mat.map.dispose(); cache[k].mat.dispose(); } }
  };
}

/* ---------- barre olympique : moletage, manchons, colliers, chargement à ressort, flexion ---------- */
export function createBarbell(plates, maps, sfx) {
  const steel = new T.MeshStandardMaterial({ color: 0xC9CFD4, roughness: .28, metalness: 1 });
  const knurl = new T.MeshStandardMaterial({ color: 0xAEB5BB, roughness: .5, metalness: 1, normalMap: maps.knurl.normalMap, normalScale: new T.Vector2(.9, .9) });
  knurl.normalMap.repeat.set(3, 14);
  const collarM = new T.MeshStandardMaterial({ color: 0x1B1D20, roughness: .45, metalness: .1 });
  const g = new T.Group(), cyl = (r, l, m, seg) => { const me = new T.Mesh(new T.CylinderGeometry(r, r, l, seg || 24), m); me.rotation.z = Math.PI / 2; me.castShadow = true; return me; };
  g.add(cyl(.014, 1.31, steel));
  [[-.36, .40], [.36, .40], [0, .12]].forEach(([x, l]) => { const k = cyl(.0146, l, knurl); k.position.x = x; g.add(k); });
  const sleeves = [-1, 1].map(s => {
    const gs = new T.Group(); gs.position.x = s * .655; g.add(gs);
    const sh = cyl(.036, .028, steel, 28); sh.position.x = s * .014; gs.add(sh);
    const sl = cyl(.025, .415, steel, 28); sl.position.x = s * .235; gs.add(sl);
    const cap = cyl(.0252, .006, collarM, 28); cap.position.x = s * .445; gs.add(cap);
    const clamp = new T.Group(); gs.add(clamp);
    const c1 = cyl(.044, .034, collarM, 28); clamp.add(c1);
    const lever = new T.Mesh(new T.BoxGeometry(.012, .05, .016), new T.MeshStandardMaterial({ color: 0xB8382C, roughness: .5 })); lever.position.set(0, .052, 0); clamp.add(lever);
    return { s, g: gs, clamp, plates: [] };
  });
  const whip = { th: 0, w: 0 }; let load = null, lastY = null, lastV = 0;
  return {
    group: g, get load() { return load; },
    setLoad(total, silent) {
      if (total === load) return; load = total; const want = platesFor(total);
      sleeves.forEach(sl => {
        const liveP = sl.plates.filter(p => !p.dying); let keep = 0;
        while (keep < liveP.length && keep < want.length && liveP[keep].kg === want[keep]) keep++;
        for (let i = keep; i < liveP.length; i++) { liveP[i].dying = true; liveP[i].target = .95; }
        let off = .03; for (let i = 0; i < keep; i++) off += liveP[i].th + .002;
        for (let i = keep; i < want.length; i++) {
          const m = plates.mesh(want[i]); sl.g.add(m); const th = PLATE[String(want[i])].th, tgt = off + th / 2; off += th + .002;
          const p = { kg: want[i], mesh: m, th, x: silent ? tgt : .95 + i * .05, v: 0, target: tgt, landed: !!silent, dying: false };
          m.position.x = sl.s * p.x; m.rotation.x = Math.random() * 6; sl.plates.push(p);
        }
      });
    },
    /* y : hauteur de la barre (monde) quand elle est tenue, sinon null */
    step(dt, heldY) {
      sleeves.forEach(sl => {
        let outer = .03;
        for (let i = sl.plates.length - 1; i >= 0; i--) {
          const p = sl.plates[i], a = 90 * (p.target - p.x) - 13 * p.v; p.v += a * dt; p.x += p.v * dt;
          if (!p.landed && !p.dying && Math.abs(p.target - p.x) < .004) { p.landed = true; if (sl.s > 0 && sfx) sfx.clang(); }
          p.mesh.position.x = sl.s * p.x;
          if (p.dying && p.x > .9) { sl.g.remove(p.mesh); sl.plates.splice(i, 1); continue; }
          if (!p.dying) outer = Math.max(outer, p.x + p.th / 2);
        }
        sl.clamp.position.x = sl.s * (outer + .019);
      });
      let f = 0;
      if (heldY != null) {
        const vy = (lastY == null || dt <= 0) ? 0 : (heldY - lastY) / dt; let ay = dt > 0 ? (vy - lastV) / dt : 0; lastY = heldY; lastV = vy; if (!isFinite(ay)) ay = 0;
        f = -Math.max(-40, Math.min(40, ay)) * .0016 * ((load || 20) / 100);
      } else { lastY = null; lastV = 0; }
      whip.w += (-260 * whip.th - 16 * whip.w + f * 260) * dt; whip.th += whip.w * dt;
      if (!isFinite(whip.th) || !isFinite(whip.w)) { whip.th = 0; whip.w = 0; }
      whip.th = Math.max(-.12, Math.min(.12, whip.th));
      sleeves[0].g.rotation.z = whip.th; sleeves[1].g.rotation.z = -whip.th;
    },
    dispose() { steel.dispose(); knurl.dispose(); collarM.dispose(); g.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }
  };
}

/* ---------- matériel des mouvements sans barre : kettlebell, ballon, anneaux sur sangles ----------
   Tout est dans le repère de l'athlète (le groupe suit sa station et son orientation).
   update(pose, S) : kettlebell dans les mains (pose.kb), ballon (pose.ball), anneaux (pose.rings). */
export function createProps() {
  const group = new T.Group(), mats = [], geos = [];
  const std = o => { const m = new T.MeshStandardMaterial(o); mats.push(m); return m; };
  const mesh = (g, m, parent) => { geos.push(g); const me = new T.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };
  const iron = std({ color: 0x1b1c1f, roughness: .58, metalness: .4 }), mark = std({ color: 0xE3B325, roughness: .55 });
  /* kettlebell de 16 kg (repère jaune) : origine au milieu de la poignée, le corps pend vers -y */
  const kb = new T.Group(); group.add(kb);
  { const HR = .068, body = mesh(new T.SphereGeometry(.098, 28, 20), iron, kb); body.position.y = -.168; body.scale.y = .96;
    mesh(new T.CylinderGeometry(.066, .07, .022, 28), iron, kb).position.y = -.258;
    mesh(new T.TorusGeometry(HR, .0155, 12, 28, Math.PI), iron, kb).position.y = -HR;
    [-1, 1].forEach(sx => { const leg = mesh(new T.CylinderGeometry(.0155, .021, .05, 14), iron, kb); leg.position.set(sx * (HR - .004), -HR - .02, 0); leg.rotation.z = sx * .16; });
    const band = mesh(new T.TorusGeometry(.0985, .0045, 8, 40), mark, kb); band.position.y = -.168; band.rotation.x = Math.PI / 2; }
  /* ballon de wall ball : cuir sombre, coutures claires */
  const ball = new T.Group(); group.add(ball);
  { const R = .175, skin = std({ color: 0x24272c, roughness: .86 }), seam = std({ color: 0xC8342A, roughness: .7 });
    mesh(new T.SphereGeometry(R, 32, 22), skin, ball);
    [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]].forEach(([rx, ry]) => { const t = mesh(new T.TorusGeometry(R + .0005, .0035, 6, 48), seam, ball); t.rotation.set(rx, ry, 0); t.castShadow = false; }); }
  /* anneaux en bois sur sangles : un par main, la sangle va de l'anneau à la barre du rig */
  const RING = .105, wood = std({ color: 0xc9a06a, roughness: .55 }), web = std({ color: 0x2b2e31, roughness: .9 });
  const rings = [0, 1].map(() => { const g = new T.Group(); group.add(g);
    return { g, ring: mesh(new T.TorusGeometry(RING, .016, 12, 40), wood, g), strap: mesh(new T.BoxGeometry(.036, 1, .004), web, g) }; });
  const DOWN = new T.Vector3(0, -1, 0), UP = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), d = new T.Vector3(), n = new T.Vector3(), xh = new T.Vector3(), a = new T.Vector3();
  kb.visible = ball.visible = false; rings.forEach(r => { r.g.visible = false; });
  return {
    group,
    update(o, S) {
      const J = S.J;
      kb.visible = !!o.kb;
      if (o.kb) { kb.position.set((J.grip[0][0] + J.grip[1][0]) / 2, (J.grip[0][1] + J.grip[1][1]) / 2, (J.grip[0][2] + J.grip[1][2]) / 2); kb.quaternion.setFromUnitVectors(DOWN, d.set(o.kb.dir[0], o.kb.dir[1], o.kb.dir[2]).normalize()); }
      ball.visible = !!o.ball;
      if (o.ball) { ball.position.set(o.ball[0], o.ball[1], o.ball[2]); ball.rotation.x = o.spin || 0; }
      rings.forEach((r, i) => {
        r.g.visible = !!o.rings; if (!o.rings) return;
        const g = J.grip[i], an = o.rings.anchors[i], hx = S.bones[i ? "handR" : "handL"].x;
        a.set(an[0], an[1], an[2]); d.set(an[0] - g[0], an[1] - g[1], an[2] - g[2]); const len = d.length(); d.multiplyScalar(1 / len);
        r.ring.position.set(g[0], g[1], g[2]).addScaledVector(d, RING);
        n.crossVectors(d, xh.set(hx[0], hx[1], hx[2])); if (n.lengthSq() < 1e-6) n.set(1, 0, 0); r.ring.quaternion.setFromUnitVectors(Z, n.normalize());
        const L = Math.max(.01, len - 2 * RING); r.strap.position.copy(a).addScaledVector(d, -L / 2); r.strap.quaternion.setFromUnitVectors(UP, d); r.strap.scale.y = L;
      });
    },
    dispose() { mats.forEach(m => m.dispose()); geos.forEach(g => g.dispose()); }
  };
}

/* ---------- bol kintsugi : un segment par séance, groupé par semaines ---------- */
const jag = (i, k) => { const j = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return (j - Math.floor(j)) - .5; };
export function createBowl() {
  let slots = [], weeks = [], mend = { i: -1, p: 1 };
  const crack = (g, i, mid, h, prog) => { const n = 14, last = Math.max(1, Math.round(n * prog)); g.beginPath(); for (let k = 0; k <= last; k++) { const y = h * (.04 + .92 * k / n), x = mid + jag(i, k) * 14 + jag(i + 3, k * 2) * 5; if (k === 0) g.moveTo(x, y); else g.lineTo(x, y); } };
  const draw = (g, w, h, em) => {
    const n = Math.max(1, slots.length), sw = w / n;
    if (!em) { g.fillStyle = "#EFEDE6"; g.fillRect(0, 0, w, h); let x = 0; weeks.forEach((c, wi) => { g.fillStyle = wi % 2 ? "rgba(120,110,95,.06)" : "rgba(255,255,255,.05)"; g.fillRect(x * sw, 0, c * sw, h); x += c; }); }
    else { g.fillStyle = "#000"; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < n; i++) {
      const st = slots[i], x0 = i * sw, mid = x0 + sw / 2;
      if (st === "p" && !em) { g.fillStyle = "#C9BBA3"; g.fillRect(x0, 0, sw + 1, h); g.fillStyle = "rgba(0,0,0,.06)"; for (let s = 0; s < 30; s++) g.fillRect(x0 + ((jag(i, s) + .5) * sw), (jag(i + 7, s) + .5) * h, 2, 2); }
      if (st === "x" || st === "g") {
        const prog = (st === "g" && mend.i === i) ? mend.p : 1; if (st === "x" && em) continue;
        g.lineJoin = "round"; g.lineCap = "round";
        if (st === "g" && !em && prog < 1) { crack(g, i, mid, h, 1); g.strokeStyle = "#2A2724"; g.lineWidth = 6; g.stroke(); }
        crack(g, i, mid, h, st === "g" ? prog : 1);
        if (st === "x") { g.strokeStyle = "#2A2724"; g.lineWidth = 6; } else { g.strokeStyle = em ? "#FFD27A" : "#C9962E"; g.lineWidth = em ? 13 : 11; }
        g.stroke();
      }
    }
  };
  const map = liveTex(1024, 256, (g, w, h) => draw(g, w, h, false)), emis = liveTex(1024, 256, (g, w, h) => draw(g, w, h, true));
  const pts = [[0, 0], [.1, 0], [.14, .01], [.18, .045], [.215, .10], [.238, .165], [.246, .205], [.24, .214], [.226, .205], [.205, .15], [.17, .09], [.125, .05], [.06, .032], [0, .03]].map(p => new T.Vector2(p[0], p[1]));
  const mat = new T.MeshPhysicalMaterial({ map, emissiveMap: emis, emissive: 0xffffff, emissiveIntensity: .55, roughness: .22, metalness: .03, clearcoat: .6, clearcoatRoughness: .15, side: T.DoubleSide });
  const mesh = new T.Mesh(new T.LatheGeometry(pts, 96), mat); mesh.castShadow = true;
  const pivot = new T.Group(); pivot.rotation.x = .32; pivot.add(mesh);
  const refresh = () => { map.redraw(); emis.redraw(); };
  return {
    pivot, mesh,
    set(s, w) { slots = s.slice(); weeks = w.slice(); refresh(); },
    mend(i) { mend = { i, p: 0 }; refresh(); },
    step(dt, fast) { if (mend.i >= 0 && mend.p < 1) { mend.p = Math.min(1, mend.p + dt / 1.6); refresh(); if (mend.p >= 1) mend.i = -1; } mesh.rotation.y += dt * (fast ? .25 : .12); },
    dispose() { map.dispose(); emis.dispose(); mat.dispose(); mesh.geometry.dispose(); }
  };
}

/* ---------- particules : poussière en suspension, nuages de craie ---------- */
export function createParticles(scene, nDust, beam) {
  const disc = softDisc(64, 0, 1);
  const N = nDust, dg = new T.BufferGeometry(), dp = new Float32Array(N * 3), dv = new Float32Array(N);
  /* la poussière vit dans le faisceau de la fenêtre : origine + deux côtés + direction du soleil */
  const place = i => { const a = Math.random(), b = Math.random(), t = Math.random();
    const y0 = beam.o[1] + beam.v[1] * b, L = y0 / -beam.d[1] * t; dp[i * 3] = beam.o[0] + beam.d[0] * L; dp[i * 3 + 1] = y0 + beam.d[1] * L; dp[i * 3 + 2] = beam.o[2] + beam.u[2] * a + beam.d[2] * L; };
  for (let i = 0; i < N; i++) { place(i); dv[i] = .01 + Math.random() * .03; }
  dg.setAttribute("position", new T.BufferAttribute(dp, 3));
  const dust = new T.Points(dg, new T.PointsMaterial({ color: 0xfff4e0, size: .022, map: disc, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending })); dust.frustumCulled = false; scene.add(dust);
  const PUFF = 300, pg = new T.BufferGeometry(), pp = new Float32Array(PUFF * 3), pc = new Float32Array(PUFF * 3), pv = [], life = new Float32Array(PUFF);
  for (let i = 0; i < PUFF; i++) { pp[i * 3 + 1] = -10; pv.push(new T.Vector3()); }
  pg.setAttribute("position", new T.BufferAttribute(pp, 3)); pg.setAttribute("color", new T.BufferAttribute(pc, 3));
  const puff = new T.Points(pg, new T.PointsMaterial({ size: .07, map: disc, vertexColors: true, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending })); puff.frustumCulled = false; scene.add(puff);
  let next = 0, time = 0;
  return {
    burst(at, n, spread) { for (let k = 0; k < n; k++) { const i = next; next = (next + 1) % PUFF; pp[i * 3] = at.x + (Math.random() - .5) * .06; pp[i * 3 + 1] = at.y + (Math.random() - .5) * .06; pp[i * 3 + 2] = at.z + (Math.random() - .5) * .06; pv[i].set((Math.random() - .5) * spread, Math.random() * spread * .9 + .15, (Math.random() - .5) * spread); life[i] = 1.2 + Math.random() * .9; } },
    step(dt, calm) {
      time += dt; const k = calm ? .3 : 1;
      for (let i = 0; i < N; i++) { dp[i * 3 + 1] -= dv[i] * dt * k; dp[i * 3] += Math.sin(time * .3 + i) * .0008 * k; dp[i * 3 + 2] += Math.cos(time * .23 + i * 1.7) * .0006 * k; if (dp[i * 3 + 1] < .03) place(i); }
      dg.attributes.position.needsUpdate = true;
      for (let i = 0; i < PUFF; i++) { if (life[i] <= 0) continue; life[i] -= dt; const vv = pv[i]; vv.multiplyScalar(1 - 1.8 * dt); vv.y -= .35 * dt;
        pp[i * 3] += vv.x * dt; pp[i * 3 + 1] += vv.y * dt; pp[i * 3 + 2] += vv.z * dt; const a = Math.max(0, Math.min(1, life[i] / 1.2)) * .55; pc[i * 3] = a; pc[i * 3 + 1] = a; pc[i * 3 + 2] = a; if (life[i] <= 0) pp[i * 3 + 1] = -10; }
      pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
    },
    setDust(on) { dust.visible = on; },
    dispose() { disc.dispose(); dg.dispose(); pg.dispose(); dust.material.dispose(); puff.material.dispose(); }
  };
}
