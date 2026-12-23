/* ======================= PERF LAB — SALLE : CINÉMATIQUE =======================
   Logique pure (aucune dépendance à three.js) : testée en Node (tests/salle-kin.test.mjs).
   Repère de l'athlète : x = latéral (gauche négatif), y = haut, z = devant lui. Mètres.
   - solve(pose)  : cinématique inverse → articulations + repères d'os (origine, axe x, axe y).
   - MOTIONS[k](t): pose d'un mouvement au temps t ∈ [0,1[.
   Un os = { o:[x,y,z], x:[..], y:[..] } ; l'axe y suit le segment, l'axe x est la charnière.
   ============================================================================= */

export const BODY = {
  hip: .10, sh: .19, thigh: .44, shin: .43, torso: .50, ua: .31, fa: .28,
  ankleY: .07, MF: .07,          // MF : milieu du pied, en avant de la cheville
  palm: .085, palmN: .024,       // centre de la barre dans la main : le long de la main, puis vers la paume
  mcp: .100, ph: [.040, .026, .022],
  headR: .105, barR: .014, plateR: .225
};
const B = BODY;
const ARM_LEN = B.ua + B.fa - .003;   // épaule → poignet, bras tendu (léger jeu au coude)
/* épaule → centre de barre dans le plan sagittal, bras tendu, pour un écart latéral dx */
const armReach = dx => Math.sqrt(Math.max(.01, ARM_LEN * ARM_LEN - dx * dx)) + B.palm;

/* ---------- vecteurs ---------- */
export const v = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
  mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
};
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const seg = (t, a, b) => clamp01((t - a) / (b - a));
const rad = d => d * Math.PI / 180;
/* direction du tronc pour une inclinaison phi (0 = vertical, + = penché en avant) */
export const dirPhi = p => [0, Math.cos(p), Math.sin(p)];
/* direction d'une jambe libre (0 = vers le bas, + = levée vers l'avant) */
export const dirLeg = a => [0, -Math.cos(a), Math.sin(a)];
const pair = (x, y, z) => [[-x, y, z], [x, y, z]];
const KNEE_OUT = 1.37;   // le pôle du genou est plus ouvert que le pied : compense la hanche plus étroite que l'appui

/* ---------- IK à deux segments ---------- */
export function ik2(A, C, l1, l2, pole) {
  let d = v.sub(C, A), len = v.len(d);
  const dir = len > 1e-9 ? v.mul(d, 1 / len) : [0, -1, 0];
  const maxL = l1 + l2 - 1e-4, minL = Math.abs(l1 - l2) + 1e-4;
  let end = C, clamped = false;
  if (len > maxL) { len = maxL; end = v.mad(A, dir, maxL); clamped = true; }
  if (len < minL) len = minL;
  const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let p = v.mad(pole, dir, -v.dot(pole, dir));
  if (v.dot(p, p) < 1e-10) { p = Math.abs(dir[2]) < .9 ? [0, 0, 1] : [0, 1, 0]; p = v.mad(p, dir, -v.dot(p, dir)); }
  p = v.norm(p);
  return { mid: v.add(v.mad(A, dir, a), v.mul(p, h)), end, hinge: v.norm(v.cross(p, dir)), clamped };
}

/* ---------- colonne : bassin, taille, cage ---------- */
export function spine(P, phi, curl) {
  curl = curl || 0;
  const pp = phi - curl * .5, pw = phi, pc = phi + curl * .5;
  const W = v.mad(P, dirPhi(pp), .14), K = v.mad(W, dirPhi(pw), .16), C = v.mad(K, dirPhi(pc), .20);
  return { pp, pw, pc, W, K, C };
}
export const chestOf = (P, phi, curl) => spine(P, phi, curl).C;
/* point de l'articulation de l'épaule dans le plan sagittal */
function shoulderYZ(P, phi, curl, shrug) {
  const s = spine(P, phi, curl);
  return v.mad(s.C, dirPhi(s.pc), -.04 + .045 * (shrug || 0));
}

/* ---------- résolution complète d'une pose ---------- */
export function solve(o) {
  const P = o.P, sp = spine(P, o.phi, o.curl), dc = dirPhi(sp.pc), shrug = o.shrug || 0;
  const hb = o.headBend != null ? o.headBend : -o.phi * .55;
  const N = v.mad(sp.C, dc, .04), pn = sp.pc + hb * .4, ph = sp.pc + hb;
  const HB = v.mad(N, dirPhi(pn), .09), headC = v.mad(HB, dirPhi(ph), .11);
  const X = [1, 0, 0];
  const bones = {
    pelvis: { o: P, x: X, y: dirPhi(sp.pp) }, waist: { o: sp.W, x: X, y: dirPhi(sp.pw) },
    chest: { o: sp.K, x: X, y: dc }, neck: { o: N, x: X, y: dirPhi(pn) }, head: { o: HB, x: X, y: dirPhi(ph) }
  };
  const J = { P, C: sp.C, N, headC, shoulder: [], elbow: [], wrist: [], grip: [], hip: [], knee: [], ankle: [], ball: [], armClamped: false, legClamped: false };
  const mode = o.bar ? "grip" : (o.handMode || "free");

  for (let i = 0; i < 2; i++) {
    const sx = i ? 1 : -1, s = i ? "R" : "L";
    /* ----- bras ----- */
    const S = v.add(v.mad(sp.C, dc, -.04 + .045 * shrug), [sx * (B.sh - .015 * shrug), 0, 0]);
    const T = o.bar ? [sx * o.grip, o.bar[1], o.bar[2]] : o.hands[i];
    const Xh = o.handX ? o.handX[i] : (o.sup ? [sx, 0, 0] : [-sx, 0, 0]);
    const palmOf = Y => i ? v.cross(Y, Xh) : v.cross(Xh, Y);
    const pole = o.armPole[i];
    let Y;
    if (o.handDir) Y = v.norm(Array.isArray(o.handDir[0]) ? o.handDir[i] : o.handDir);
    else {
      const a0 = ik2(S, T, B.ua, B.fa, pole), fd0 = v.norm(v.sub(a0.end, a0.mid));
      Y = v.norm(v.mad(fd0, Xh, -v.dot(fd0, Xh)));
      if (o.wrist) { const Pn0 = palmOf(Y); Y = v.norm(v.add(v.mul(Y, Math.cos(o.wrist)), v.mul(Pn0, -Math.sin(o.wrist)))); }
    }
    const Pn = palmOf(Y);
    const wT = mode === "grip" ? v.mad(v.mad(T, Y, -B.palm), Pn, -B.palmN) : T;
    const arm = ik2(S, wT, B.ua, B.fa, pole), E = arm.mid, Wr = arm.end;
    if (arm.clamped) J.armClamped = true;
    const ud = v.norm(v.sub(E, S)), fd = v.norm(v.sub(Wr, E));
    let tw = v.mad(Xh, fd, -v.dot(Xh, fd)); tw = v.dot(tw, tw) < 1e-6 ? arm.hinge : v.norm(tw);
    bones["uarm" + s] = { o: S, x: arm.hinge, y: ud };
    bones["farm" + s] = { o: E, x: arm.hinge, y: fd };
    bones["wtw" + s] = { o: E, x: tw, y: fd };
    bones["hand" + s] = { o: Wr, x: Xh, y: Y };
    const fc = o.fingers != null ? o.fingers : mode === "grip" ? 1 : mode === "floor" ? .04 : .28;
    let fo = v.mad(v.mad(Wr, Y, B.mcp), Pn, .006);
    [1.31, 2.97, 4.19].forEach((a, k) => {
      const d = v.add(v.mul(Y, Math.cos(a * fc)), v.mul(Pn, Math.sin(a * fc)));
      bones["f" + (k + 1) + s] = { o: fo, x: Xh, y: d };
      fo = v.mad(fo, d, B.ph[k]);
    });
    J.shoulder.push(S); J.elbow.push(E); J.wrist.push(Wr);
    J.grip.push(mode === "grip" ? v.mad(v.mad(Wr, Y, B.palm), Pn, B.palmN) : Wr);

    /* ----- jambes ----- */
    const H = v.add(P, [sx * B.hip, 0, 0]);
    let K, A, hinge, F, Xf, Ft;
    if (o.legs === "plant") {
      const lp = o.legPole[i], L = ik2(H, o.ankles[i], B.thigh, B.shin, lp);
      K = L.mid; A = L.end; hinge = L.hinge; if (L.clamped) J.legClamped = true;
      const F0 = o.footYaw ? o.footYaw[i] : o.footF0 ? o.footF0 : v.norm([lp[0], 0, lp[2]]);
      Xf = [F0[2], 0, -F0[0]];
      const pp = o.footPitch || 0;
      F = o.footDir ? v.norm(o.footDir) : v.norm([F0[0] * Math.cos(pp), -Math.sin(pp), F0[2] * Math.cos(pp)]);
      Ft = F0;
    } else {
      K = v.mad(H, dirLeg(o.alpha), B.thigh);
      const sd = dirLeg(o.alpha - o.beta); A = v.mad(K, sd, B.shin); hinge = [1, 0, 0]; Xf = hinge;
      const perp = [0, sd[2], -sd[1]], pt = o.pointed || 0;
      F = v.norm(v.add(v.mul(perp, 1 - pt), v.mul(sd, pt))); Ft = F;
    }
    const U = v.cross(F, Xf), ball = v.mad(v.mad(A, F, .125), U, -.05);
    bones["thigh" + s] = { o: H, x: hinge, y: v.norm(v.sub(K, H)) };
    bones["shin" + s] = { o: K, x: hinge, y: v.norm(v.sub(A, K)) };
    bones["foot" + s] = { o: A, x: Xf, y: F };
    bones["toe" + s] = { o: ball, x: Xf, y: Ft };
    J.hip.push(H); J.knee.push(K); J.ankle.push(A); J.ball.push(ball);
  }
  return { bones, J, pose: o };
}

/* pose de repos (pose de liaison du maillage) : debout, bras écartés de 25°, pouces vers l'avant */
export const REST = (() => {
  const a = rad(25), reach = B.ua + B.fa, S = [0, .93 + .46, 0];
  const hand = sx => [sx * (B.sh + Math.sin(a) * reach), S[1] - Math.cos(a) * reach, 0];
  return { P: [0, .93, 0], phi: 0, headBend: 0, hands: [hand(-1), hand(1)], handMode: "free", fingers: 0,
    handX: [[0, 0, 1], [0, 0, 1]], armPole: [[0, 0, -1], [0, 0, -1]], legs: "fk", alpha: 0, beta: 0, pointed: 0 };
})();

/* ================= outils de pose ================= */
/* jambes décrites par l'angle du tibia (sigma, vers l'avant) et de la cuisse (tau, au-dessus de l'horizontale) */
function hipFrom(sigma, tau, ankleY, ankleZ) {
  const ky = (ankleY == null ? B.ankleY : ankleY) + B.shin * Math.cos(sigma), kz = (ankleZ || 0) + B.shin * Math.sin(sigma);
  return [0, ky + B.thigh * Math.sin(tau), kz - B.thigh * Math.cos(tau)];
}
/* pieds au sol : ouverture des pointes (toeOut = tan de l'angle) ; le genou part dans l'axe du pied */
function planted(w, toeOut, y, pitch) {
  const to = toeOut == null ? .4 : toeOut, n = Math.hypot(to, 1);
  return { legs: "plant", ankles: pair(w, y == null ? B.ankleY : y, 0), legPole: pair(to * KNEE_OUT, 0, 1), footPitch: pitch || 0,
    footYaw: [[-to / n, 0, 1 / n], [to / n, 0, 1 / n]] };
}
function bisect(f, lo, hi, n) {   // f croissante, racine dans [lo, hi]
  for (let i = 0; i < (n || 40); i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/* inclinaison du tronc qui tend les bras jusqu'à la barre (épaules au-dessus et en avant de la barre) */
function phiStraightArms(P, bar, grip, shrug) {
  const D = armReach(grip - (B.sh - .015 * (shrug || 0)));
  const R = .46 + .045 * (shrug || 0);
  const s = ik2([0, P[1], P[2]], [0, bar[1], bar[2]], R, D, [0, 1, .6]).mid;
  return Math.atan2(s[2] - P[2], s[1] - P[1]);
}
/* hauteur de barre coudes verrouillés au-dessus de la tête, barre à l'aplomb z donné.
   Résolue sur la pose finale elle-même (haussement d'épaules, cassure du poignet, paume) :
   une formule fermée qui les ignore laisse les coudes pliés à ~150°. */
function overheadY(o, z) {
  const Sh = shoulderYZ(o.P, o.phi, 0, o.shrug);
  const gap = y => { const J = solve({ ...o, bar: [0, y, z] }).J;
    return Math.min(v.len(v.sub(J.wrist[0], J.shoulder[0])), v.len(v.sub(J.wrist[1], J.shoulder[1]))) - ARM_LEN; };
  return bisect(gap, Sh[1] + .25, Sh[1] + .80, 16);
}
const POLE = {
  out: pair(1, .15, -.3), front: pair(.45, -.2, 1), back: pair(.3, -1, -.6), down: pair(1, -.6, .1),
  row: pair(.4, 1, -.8), curl: pair(.1, -1, -.4), press: pair(.3, -1, .35), side: pair(1, -.2, -.2)
};
const vpair = (a, b, k) => [v.lerp(a[0], b[0], k), v.lerp(a[1], b[1], k)];
const STAND = { sig: rad(4), tau: rad(86) }, DEEP = { sig: rad(37), tau: rad(-2) };
const squatHip = s => hipFrom(lerp(STAND.sig, DEEP.sig, s), lerp(STAND.tau, DEEP.tau, s));
/* barre en rack avant / sur les trapèzes, relative au tronc */
const frontRack = (P, phi) => { const S = shoulderYZ(P, phi, 0, 0); return [0, S[1] - Math.sin(phi) * .072 + Math.cos(phi) * .045, S[2] + Math.cos(phi) * .072 + Math.sin(phi) * .045]; };
const backRack = (P, phi) => { const S = shoulderYZ(P, phi, 0, 0); return [0, S[1] + Math.sin(phi) * .078 + Math.cos(phi) * .072, S[2] - Math.cos(phi) * .078 + Math.sin(phi) * .072]; };
const phiFor = (P, rack, z) => bisect(p => rack(P, p)[2] - z, -.6, 1.2);
const phiShoulderAt = (P, z) => Math.asin(Math.max(-.9, Math.min(.9, (z - P[2]) / .46)));
/* Catmull-Rom sur des images clés régulières (tableaux de nombres) */
function keyframes(keys, u) {
  const n = keys.length - 1, x = clamp01(u) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i;
  const p0 = keys[Math.max(0, i - 1)], p1 = keys[i], p2 = keys[i + 1], p3 = keys[Math.min(n, i + 2)];
  return p1.map((_, j) => .5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * k + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * k * k + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * k * k * k));
}
const RIG_BAR = [0, 2.35, 0], HANG_GRIP = .32;
const rigHands = () => ({ hands: pair(HANG_GRIP, RIG_BAR[1], RIG_BAR[2]), handMode: "grip", handDir: [0, 1, 0] });
/* suspension bras tendus sous la barre du rig : hauteur de la ligne d'épaules */
const HANG_SH_Y = RIG_BAR[1] - B.palm - Math.sqrt((B.ua + B.fa - .004) ** 2 - (HANG_GRIP - B.sh + .015) ** 2);

/* inclinaison de départ du tirage : bras tendus, barre au sol contre les tibias */
export const SNATCH_GRIP = .57;
const PULL_PHI0 = phiStraightArms(hipFrom(rad(18), rad(12)), [0, B.plateR, .086], SNATCH_GRIP, 0);

/* ================= mouvements ================= */
export const MOTIONS = {
  /* --- squats --- */
  pfs(t) {   // pause front squat
    const s = t < .30 ? smooth(t / .30) : t < .55 ? 1 : t < .82 ? 1 - smooth(seg(t, .55, .82)) : 0;
    const P = squatHip(s), phi = phiFor(P, frontRack, B.MF + .03);
    return { P, phi, bar: frontRack(P, phi), grip: .29, armPole: pair(.05, -.45, 1), handDir: dirPhi(-Math.PI / 2 - .32 + phi * .6), headBend: -phi * .8, ...planted(.16) };
  },
  bsq(t) {   // back squat
    const s = smooth(.5 - .5 * Math.cos(Math.PI * 2 * t));
    const P = squatHip(s * .96), phi = phiFor(P, backRack, B.MF);
    return { P, phi, bar: backRack(P, phi), grip: .34, armPole: POLE.back, wrist: .25, headBend: -phi * .7, ...planted(.17) };
  },
  ohs(t) {   // overhead squat
    const s = smooth(.5 - .5 * Math.cos(Math.PI * 2 * t));
    return overheadSquat(s, 1);
  },
  sbalance(t) {   // snatch balance : flexion, impulsion, passage sous la barre, réception, remontée
    let s = 0, w = 0, heel = 0, k;
    if (t < .12) { } else if (t < .22) s = .13 * smooth(seg(t, .12, .22));
    else if (t < .30) { k = smooth(seg(t, .22, .30)); s = .13 * (1 - k); heel = k; }
    else if (t < .42) { k = seg(t, .30, .42); s = 1 - Math.pow(1 - k, 2.2); w = smooth(k * 1.15); heel = 1 - smooth(k * 2.5); }
    else if (t < .56) { s = 1; w = 1; } else if (t < .80) { s = 1 - smooth(seg(t, .56, .80)); w = 1; }
    else w = 1 - smooth(seg(t, .80, 1));
    return overheadSquat(s, w, heel);
  },
  /* --- développé militaire --- */
  press(t) {
    const w = t < .15 ? 0 : t < .45 ? smooth(seg(t, .15, .45)) : t < .58 ? 1 : t < .88 ? 1 - smooth(seg(t, .58, .88)) : 0;
    const P = hipFrom(STAND.sig, STAND.tau), pass = Math.sin(Math.PI * clamp01(w * 1.5));
    const phi0 = phiFor(P, frontRack, B.MF + .02), phi1 = phiShoulderAt(P, B.MF - .015);
    const phi = lerp(phi0, phi1, smooth(seg(w, .35, 1))) - .05 * pass;
    const feet = planted(.13, .22), r = frontRack(P, phi), z1 = B.MF;
    const top = overheadY({ P, phi: phi1, grip: .27, armPole: POLE.out, wrist: .55, shrug: .6, ...feet }, z1);
    const bar = [0, lerp(r[1], top, w), lerp(r[2], z1, smooth(seg(w, .45, .95)))];
    return { P, phi, bar, grip: .27, armPole: vpair(POLE.press, POLE.out, smooth(w)), wrist: lerp(.95, .55, w),
      headBend: -phi * .55 - .34 * pass, shrug: .6 * smooth(seg(w, .6, 1)), ...feet };
  },
  /* --- rowing barre buste penché --- */
  row(t) {
    const k = clamp01(1.12 * (.5 - .5 * Math.cos(Math.PI * 2 * t)));
    const P = hipFrom(rad(3), rad(48)), phi = 1.0 - .05 * k, S = shoulderYZ(P, phi, 0, 0);
    const lo = [0, S[1] - armReach(.09), S[2] - .01];
    const d = dirPhi(phi), f = [0, -Math.sin(phi), Math.cos(phi)], hi = v.mad(v.mad(P, d, .30), f, .16);
    const bar = v.lerp(lo, hi, k); bar[2] += .02 * Math.sin(Math.PI * k);
    return { P, phi, bar, grip: .28, armPole: POLE.row, headBend: -.38, shrug: -.3 * k, ...planted(.13, .2) };
  },
  /* --- curl barre --- */
  curl(t) {
    const k = smooth(.5 - .5 * Math.cos(Math.PI * 2 * t)), P = hipFrom(STAND.sig, STAND.tau), phi = -.035 - .05 * k;
    const S = shoulderYZ(P, phi, 0, 0), E = [0, S[1] - B.ua + .004, S[2] - .015 + .03 * k], th = lerp(.36, 2.50, k), L = B.fa + B.palm;
    const bar = [0, E[1] - Math.cos(th) * L, E[2] + Math.sin(th) * L];
    return { P, phi, bar, grip: .21, sup: true, armPole: POLE.curl, headBend: .03, ...planted(.12, .2) };
  },
  /* --- tirage snatch : sol, passage des genoux, position de puissance, extension --- */
  pull(t) {
    const u = t < .15 ? 0 : t < .47 ? Math.pow(seg(t, .15, .47), 1.5) : t < .56 ? 1 : t < .92 ? 1 - smooth(seg(t, .56, .92)) : 0;
    //            sigma  tau  phi       barZ  épaules talons
    const K = [[18, 12, PULL_PHI0, .086, 0, 0], [3, 41, 1.0, .092, 0, 0], [10, 71, .16, .088, .1, 0], [1, 89, -.09, .116, 1, 1]];
    const q = keyframes(K, u), heel = clamp01(q[5]), shrug = clamp01(q[4]), phi = q[2];
    const P = hipFrom(rad(q[0]), rad(q[1]), B.ankleY + .06 * heel, .012 * heel), S = shoulderYZ(P, phi, 0, shrug);
    const D = armReach(SNATCH_GRIP - (B.sh - .015 * shrug)), bar = [0, Math.max(B.plateR, S[1] - Math.sqrt(Math.max(.01, D * D - (q[3] - S[2]) ** 2))), q[3]];
    return { P, phi, bar, grip: SNATCH_GRIP, armPole: POLE.side, shrug, headBend: -phi * .72, floorBar: u < .02,
      ...planted(.12, .22, B.ankleY + .06 * heel, .55 * heel) };
  },
  /* --- suspendu au rig --- */
  pullup(t) {
    const k = t < .1 ? 0 : t < .45 ? smooth(seg(t, .1, .45)) : t < .56 ? 1 : t < .9 ? 1 - smooth(seg(t, .56, .9)) : 0;
    return hang(k, .14 + .08 * k, .12);
  },
  hang(t) {   // suspension active : les omoplates montent et descendent
    const b = .5 - .5 * Math.cos(Math.PI * 2 * t), o = hang(0, .12, .1);
    o.shrug = 1 - .75 * b; o.P = v.add(o.P, [0, .034 * b, 0]); return o;
  },
  t2b(t) {
    const k = t < .15 ? 0 : t < .5 ? smooth(seg(t, .15, .5)) : t < .6 ? 1 : t < .95 ? 1 - smooth(seg(t, .6, .95)) : 0;
    const Bw = [0, RIG_BAR[1] - B.palm, RIG_BAR[2] - B.palmN], shrug = 1 - .5 * k;
    const D = Math.sqrt((B.ua + B.fa - .004) ** 2 - (HANG_GRIP - B.sh + .015 * shrug) ** 2), R = .46 + .045 * shrug;
    const rho = lerp(D + R - .002, .86, k), g = -.16 * k;   // .86 : bassin rapproché de la barre, buste en arrière → cuisse/tronc ≈ 39° (19° avant : jambes dans le ventre)
    const P = [0, Bw[1] - rho * Math.cos(g), Bw[2] + rho * Math.sin(g)];
    const S = ik2(Bw, P, D, R, [0, 0, -1]).mid, phi = Math.atan2(S[2] - P[2], S[1] - P[1]);
    const aTop = Math.atan2(RIG_BAR[2] - P[2] + .0, -(RIG_BAR[1] - P[1]));
    return { P, phi, shrug, curl: .34 * k, ...rigHands(), armPole: POLE.down, headBend: .12 * k - phi * .3,
      legs: "fk", alpha: lerp(.1, aTop < 0 ? aTop + 2 * Math.PI : aTop, k), beta: lerp(.14, .05, k), pointed: lerp(.6, .9, k) };
  },
  /* --- au sol --- */
  hollow(t) {
    const b = Math.sin(Math.PI * 2 * t), P = [0, .112 + .005 * b, 0], phi = -1.26 - .03 * b, C = chestOf(P, phi, .5);
    return { P, phi, curl: .5, headBend: .2, hands: [v.add(C, [-.15, .05, -.555]), v.add(C, [.15, .05, -.555])], handMode: "free", fingers: .12,
      armPole: pair(.3, 1, 0), legs: "fk", alpha: 1.83 + .03 * b, beta: .03, pointed: .88 };
  },
  plank(t) {   // planche lestée, sur les avant-bras
    const b = Math.sin(Math.PI * 2 * t), phi = 1.43, P = [0, .282 + .004 * b, -.05], S = shoulderYZ(P, phi, 0, 0);
    const el = [S[2] - .005, .05];
    return { P, phi, headBend: .06, hands: pair(.13, .028, el[0] + .325), handMode: "floor", handDir: [0, 0, 1], armPole: pair(.25, -1, -.1),
      legs: "plant", ankles: pair(.09, .155, -.912), legPole: pair(0, -1, 0), footF0: [0, 0, 1], footDir: [0, -.92, .39], backPlate: true };
  },
  /* --- sans barre : pompe, kettlebell swing, wall ball, ring row, burpee --- */
  pushup(t) {
    const k = t < .08 ? 0 : t < .44 ? smooth(seg(t, .08, .44)) : t < .54 ? 1 : t < .9 ? 1 - smooth(seg(t, .54, .9)) : 0;
    const az = -.95, b = plankAt(lerp(PU.top, PU.low, k), az);
    return { P: b.P, phi: b.phi, headBend: -.32, hands: pair(PU.hx, PU.wy, b.hz), handMode: "floor", handDir: [0, 0, 1], armPole: pair(PU.pole[0], PU.pole[1], PU.pole[2]),
      legs: "plant", ankles: pair(.09, PU.ay, az), legPole: pair(0, -1, 0), footF0: [0, 0, 1], footPitch: PU.pitch };
  },
  kbs(t) {   // swing « russe » : charnière de hanche, bras tendus, kettlebell à hauteur des yeux
    const s = .5 - .5 * Math.cos(Math.PI * 2 * t), h = 1 - smooth(seg(s, .02, .5));   // les hanches s'ouvrent pendant que le kettlebell passe devant
    const P = hipFrom(rad(lerp(6, 13, h)), rad(lerp(80, 60, h))), phi = lerp(-.06, 1.08, h), S = shoulderYZ(P, phi, 0, 0);
    const be = rad(lerp(-38, 112, s)), dir = [0, -Math.cos(be), Math.sin(be)], reach = armReach(B.sh - KB_GRIP) - .008;
    return { P, phi, hands: pair(KB_GRIP, S[1] + dir[1] * reach, S[2] + dir[2] * reach), handMode: "grip", armPole: POLE.side, headBend: -phi * .55, kb: { dir }, ...planted(.17, .32) };
  },
  wallball(t) {
    const b = wbBody(t), R = wbBody(WB.t0).vb, K = wbBody(WB.t1).vb, Tg = [0, WB.target[1], WB.target[2] - WB.r], held = t <= WB.t0 || t >= WB.t1;
    let ball = b.vb;
    if (!held) { const f = seg(t, WB.t0, WB.t1); ball = f < .42 ? v.lerp(R, Tg, 1 - Math.pow(1 - f / .42, 1.7)) : v.lerp(Tg, K, Math.pow((f - .42) / .58, 1.8)); }
    const look = held ? smooth(seg(b.e, .2, .8)) : 1;
    return { P: b.P, phi: b.phi, headBend: -b.phi * .6 - .3 * look, ...ballHands(b.vb), armPole: vpair(pair(.55, -1, .05), pair(.7, -.25, .6), smooth(b.e)),
      ball, held, spin: -t * Math.PI * 2, ...planted(.17, .4, B.ankleY + .05 * b.heel, .45 * b.heel) };
  },
  ringrow(t) {
    const k = t < .08 ? 0 : t < .42 ? smooth(seg(t, .08, .42)) : t < .56 ? 1 : t < .92 ? 1 - smooth(seg(t, .56, .92)) : 0;
    const b = RR.body(lerp(RR.th0, RR.th1, k)), tgt = v.add(b.S, v.lerp(RR.v0, RR.v1, k)), G = v.mad(RR.anchor, v.norm(v.sub(tgt, RR.anchor)), RR.Lg);
    const poleOf = sx => v.add(v.add(v.mul(b.f, -1), v.mul(b.u, -.45)), [sx * .4, 0, 0]);   // coudes vers l'arrière, près du corps
    const pre = ik2([B.sh, b.S[1], b.S[2]], [RR.gx, G[1], G[2]], B.ua, B.fa, poleOf(1)), f = v.norm(v.sub(pre.end, pre.mid)), Xh = v.norm([0, f[2], -f[1]]);   // prise neutre : paumes face à face
    return { P: b.P, phi: b.phi, headBend: .12, hands: pair(RR.gx, G[1], G[2]), handMode: "grip", handX: [Xh, Xh], armPole: [poleOf(-1), poleOf(1)],
      legs: "plant", ankles: pair(.09, RR.A[1], RR.A[2]), legPole: pair(0, b.f[1], b.f[2]), footF0: [0, 0, 1], footDir: [0, .74, .67],
      rings: { anchors: pair(RR.ax, RIG_BAR[1], RIG_BAR[2]) } };
  },
  burpee(t) {
    let i = 0; while (i < BP.seq.length - 2 && t >= BP.seq[i + 1][0]) i++;
    const a = BP.seq[i], b = BP.seq[i + 1], k = BP.ease[a[2] || "s"](seg(t, a[0], b[0])), q = {};
    for (const n in a[1]) { const x = a[1][n], y = b[1][n]; q[n] = typeof x === "number" ? lerp(x, y, k) : x.map((c, j) => lerp(c, y[j], k)); }
    if (a[3]) q.A[0] += a[3] * Math.sin(Math.PI * k);   // les pieds sautent d'un appui à l'autre
    const o = { P: [0, q.P[0], q.P[1] + BP.z0], phi: q.phi, headBend: q.hb, hands: pair(q.H[0], q.H[1], q.H[2] + BP.z0), handMode: "free", fingers: q.fg, armPole: pair(q.pole[0], q.pole[1], q.pole[2]),
      legs: "plant", ankles: pair(q.ax, q.A[0], q.A[1] + BP.z0), legPole: pair(q.lp[0], q.lp[1], q.lp[2]), footF0: [0, 0, 1], footPitch: q.pitch };
    if (q.fl > .001) { const nat = solve(o).bones, w = smooth(q.fl); o.handDir = ["handL", "handR"].map(n => v.norm(v.lerp(nat[n].y, [0, 0, 1], w))); }   // la main se pose à plat, doigts vers l'avant
    return o;
  },
  /* --- repli : debout, au repos --- */
  idle(t) {
    const b = Math.sin(Math.PI * 2 * t), P = hipFrom(STAND.sig, STAND.tau), phi = .0;
    P[0] = .008 * Math.sin(Math.PI * 2 * t + 1);
    const S = shoulderYZ(P, phi, 0, 0);
    return { P, phi, headBend: .02 + .02 * b, shrug: .06 + .06 * b, hands: pair(B.sh + .085, S[1] - .592, S[2] + .03), handMode: "free",
      handX: [[.12, 0, .99], [-.12, 0, .99]], fingers: .34, armPole: pair(-.12, 0, -1), ...planted(.115, .2) };
  }
};

function overheadSquat(s, w, heel) {
  heel = heel || 0;
  const P = hipFrom(lerp(STAND.sig, DEEP.sig + rad(1), s), lerp(STAND.tau, DEEP.tau, s), B.ankleY + .035 * heel);
  const phiO = phiShoulderAt(P, B.MF - .03), phiB = phiFor(P, backRack, B.MF);
  const phi = lerp(phiB, phiO, w), grip = SNATCH_GRIP, feet = planted(.17, .4, B.ankleY + .035 * heel, .3 * heel);
  const over = [0, overheadY({ P, phi: phiO, grip, armPole: POLE.out, wrist: .6, shrug: .7, ...feet }, B.MF), B.MF], back = backRack(P, phi);
  const bar = v.lerp(back, over, w); bar[2] -= .10 * Math.sin(Math.PI * w); bar[1] += .02 * heel;
  return { P, phi, bar, grip, armPole: vpair(POLE.back, POLE.out, smooth(w * 1.5)), wrist: lerp(.25, .6, w),
    headBend: -phi * .75, shrug: .7 * smooth(seg(w, .7, 1)), ...feet };
}
function hang(k, alpha, beta) {
  const phi = lerp(0, -.2, k), shrug = 1 - k;
  const Sy = lerp(HANG_SH_Y, RIG_BAR[1] - .17, k), Sz = lerp(-B.palmN, -.135, k);
  const d = dirPhi(phi), C = v.mad([0, Sy, Sz], d, .04 - .045 * shrug), P = v.mad(C, d, -B.torso);
  return { P, phi, shrug, ...rigHands(), armPole: POLE.down, headBend: -phi * .5 + .1 * k, legs: "fk", alpha, beta, pointed: .6 };
}

/* ---------- mouvements sans barre : constantes et poses ---------- */
/* planche sur les mains : corps droit des chevilles aux épaules, pointes de pied au sol */
const PU = (() => {
  const leg = B.thigh + B.shin - .002, L = leg + .46, ay = .155, hx = .25, wy = .03, lead = .07;
  const top = wy + Math.sqrt(ARM_LEN ** 2 - (hx - B.sh) ** 2 - lead ** 2) - .005;   // épaules bras tendus, un peu en avant des poignets
  return { leg, L, ay, hx, wy, top, low: .165, pitch: 1.17, pole: [.55, .4, -1], reachZ: Math.sqrt(L * L - (top - ay) ** 2) - lead };
})();
function plankAt(ys, az) {   // ys : hauteur des épaules ; az : z des chevilles
  const th = Math.asin((ys - PU.ay) / PU.L);
  return { P: [0, PU.ay + PU.leg * Math.sin(th), az + PU.leg * Math.cos(th)], phi: Math.PI / 2 - th, hz: az + PU.reachZ };
}
const KB_GRIP = .045;
/* wall ball : ballon de 35 cm, cible à 3,05 m ; repère de l'athlète (il fait face à la cible) */
const WB = { r: .175, target: [0, 3.01, .75], t0: .52, t1: .92 };
function wbBody(t) {
  const s = t < .26 ? smooth(t / .26) : t < .32 ? 1 : 1 - smooth(seg(t, .32, .5));
  const e = t < .22 ? lerp(.55, 0, smooth(t / .22)) : t < .38 ? 0 : t < .52 ? Math.pow(seg(t, .38, .52), 1.6) : t < .66 ? lerp(1, .85, smooth(seg(t, .52, .66))) : t < .92 ? .85 : lerp(.85, .55, Math.pow(seg(t, .92, 1), 1.5));
  const heel = Math.sin(Math.PI * seg(t, .44, .64)) ** 2;
  const P = hipFrom(lerp(rad(6), DEEP.sig, s), lerp(rad(80), DEEP.tau, s), B.ankleY + .05 * heel), phi = lerp(.02, .44, s) - .05 * smooth(seg(e, .5, 1)), S = shoulderYZ(P, phi, 0, 0);
  /* ballon sous le menton en bas, bras tendus en haut ; il contourne le visage par l'avant */
  return { P, phi, s, e, heel, vb: [0, S[1] + lerp(-.03, .70, e), S[2] + lerp(.25, .18, e) + .14 * Math.sin(Math.PI * e)] };
}
function ballHands(Bc) {   // paumes sur les côtés et sous le ballon, doigts vers le haut
  const hands = [], handDir = [], handX = [];
  for (let i = 0; i < 2; i++) {
    const n = v.norm([(i ? 1 : -1) * .76, -.55, -.34]), up = [0, 1, -.2], Y = v.norm(v.mad(up, n, -v.dot(up, n))), Pn = v.mul(n, -1);
    hands.push(v.mad(v.mad(Bc, n, WB.r + .014), Y, -B.palm)); handDir.push(Y); handX.push(i ? v.cross(Pn, Y) : v.cross(Y, Pn));
  }
  return { hands, handDir, handX, handMode: "free", fingers: .16 };
}
/* ring row : talons au sol sous le rig, corps gainé qui pivote autour des talons, sangles de longueur fixe */
const RR = (() => {
  const A = [0, .085, .37], gx = .21, anchor = [0, RIG_BAR[1], RIG_BAR[2]], reach = armReach(gx - B.sh) - .003;
  const body = th => { const u = [0, Math.sin(th), -Math.cos(th)], f = [0, Math.cos(th), Math.sin(th)]; return { u, f, P: v.mad(A, u, PU.leg), S: v.mad(A, u, PU.L), phi: th - Math.PI / 2 }; };
  const th0 = rad(22), th1 = rad(47), b0 = body(th0), b1 = body(th1);
  const G1 = v.add(v.mad(b1.S, b1.u, -.13), v.mul(b1.f, .15)), Lg = v.len(v.sub(G1, anchor));   // en haut : anneaux au bas de la poitrine
  const G0 = ik2(anchor, b0.S, Lg, reach, [0, .3, 1]).mid;                                       // en bas : bras tendus
  return { A, gx, ax: .22, anchor, body, th0, th1, Lg, v0: v.sub(G0, b0.S), v1: v.sub(G1, b1.S) };
})();
/* burpee : poses clés [instant, pose, courbe, saut des pieds] ; valeurs dans le plan sagittal, pieds debout en z = 0 */
const BP = (() => {
  const toeY = p => B.ankleY + .0727 * p, st = hipFrom(STAND.sig, STAND.tau), Ss = shoulderYZ(st, 0, 0, 0), hz = .30, az = hz - PU.reachZ;
  const plank = ys => { const b = plankAt(ys, az); return { P: [b.P[1], b.P[2]], phi: b.phi, A: [PU.ay, az], pitch: PU.pitch, H: [PU.hx, PU.wy, hz], fl: 1, pole: PU.pole, lp: [0, -1, .12], hb: -.32, fg: .04, ax: .09 }; };
  const up = (lift, pitch, hx, dy, hzv, phi) => { const ay = toeY(pitch) + lift; return { P: [ay + PU.leg, 0], phi, A: [ay, 0], pitch, H: [hx, ay + PU.leg + .46 + dy, hzv], fl: 0, pole: [1, .15, -.3], lp: [.12, 0, 1], hb: -.08, fg: .15, ax: .1 }; };
  const cr = hipFrom(rad(30), rad(20), toeY(.35)), ld = hipFrom(rad(14), rad(68)), Sl = shoulderYZ(ld, .12, 0, 0);
  const stand = { P: [st[1], st[2]], phi: 0, A: [B.ankleY, 0], pitch: 0, H: [B.sh + .085, Ss[1] - .572, Ss[2] + .03], fl: 0, pole: [-.12, 0, -1], lp: [.12, 0, 1], hb: .02, fg: .34, ax: .1 };
  const crouch = { P: [cr[1], cr[2]], phi: 1.62, A: [toeY(.35), 0], pitch: .35, H: [PU.hx, PU.wy, hz], fl: 1, pole: [.6, .3, -1], lp: [.3, 0, 1], hb: -.55, fg: .04, ax: .1 };
  const land = { P: [ld[1], ld[2]], phi: .12, A: [B.ankleY, 0], pitch: 0, H: [.3, Sl[1] - .36, Sl[2] + .2], fl: 0, pole: [.3, -.6, -.6], lp: [.12, 0, 1], hb: 0, fg: .25, ax: .1 };
  const top = plank(PU.top), floor = plank(PU.low);
  const fd = hipFrom(rad(22), rad(45), toeY(.15)), fold = { P: [fd[1], fd[2]], phi: .9, A: [toeY(.15), 0], pitch: .15, H: [PU.hx, .62, .33], fl: .35, pole: [.3, .1, -1], lp: [.2, 0, 1], hb: -.3, fg: .2, ax: .1 };   // on se plie avant de poser les mains
  const seq = [[0, stand, "in"], [.055, fold, "out"], [.10, crouch, "s", .05], [.21, top], [.32, floor], [.36, floor], [.47, top, "s", .05], [.58, crouch, "in"], [.70, up(0, .6, .17, .5, .04, -.03), "out"], [.775, up(.15, .95, .07, .555, -.02, -.04), "in"], [.86, land, "out"], [1, stand]];
  return { z0: .25, seq, ease: { s: smooth, in: k => k * k, out: k => 1 - (1 - k) * (1 - k) } };
})();

/* durée d'un cycle (s) et station par mouvement */
export const MOTION_INFO = {
  sbalance: { dur: 3.8, station: "platform" }, ohs: { dur: 3.4, station: "platform" }, pfs: { dur: 4.2, station: "platform" },
  bsq: { dur: 3.4, station: "platform" }, pull: { dur: 3.2, station: "platform" }, press: { dur: 3.2, station: "platform" },
  row: { dur: 2.6, station: "platform" }, curl: { dur: 2.6, station: "platform" }, pullup: { dur: 3.4, station: "rig" },
  hang: { dur: 4.5, station: "rig" }, t2b: { dur: 2.8, station: "rig" }, hollow: { dur: 4, station: "mat" },
  plank: { dur: 4, station: "mat" }, idle: { dur: 5, station: "platform" },
  pushup: { dur: 2.6, station: "mat" }, burpee: { dur: 3.6, station: "mat" }, ringrow: { dur: 3, station: "rig", cam: { az: 1.15, pol: 1.3, r: 4.3, ty: .8 } },
  kbs: { dur: 2.2, station: "platform", clear: true },                                   // clear : la barre posée s'écarte
  wallball: { dur: 2.9, station: "wall", ball: WB.r, target: WB.target, cam: { az: .85, pol: 1.44, r: 4.9, ty: 1.6, tyLow: 1.05 } }                 // cible du rig, athlète tourné vers elle
};

/* ---------- mesures (tests et réglages) ---------- */
function distSeg2(p, a, b) {   // distance dans le plan sagittal (y, z) d'un point à un segment
  const ay = a[1], az = a[2], dy = b[1] - ay, dz = b[2] - az, l2 = dy * dy + dz * dz || 1e-9;
  const k = clamp01(((p[1] - ay) * dy + (p[2] - az) * dz) / l2);
  return Math.hypot(p[1] - ay - k * dy, p[2] - az - k * dz);
}
/* jeu (m) entre la barre et le corps : négatif = la barre traverse */
export function clearances(S) {
  const o = S.pose, J = S.J; if (!o.bar) return null;
  const bar = o.bar, r = B.barR, back = (a, n) => [a[0], a[1], a[2] - n];
  return {
    head: Math.hypot(bar[1] - J.headC[1], bar[2] - J.headC[2]) - B.headR - r,
    thigh: Math.min(distSeg2(bar, J.hip[0], J.knee[0]), distSeg2(bar, J.hip[1], J.knee[1])) - .074 - r,
    shin: Math.min(distSeg2(bar, back(J.knee[0], .012), back(J.ankle[0], .012)), distSeg2(bar, back(J.knee[1], .012), back(J.ankle[1], .012))) - .036 - r,
    torso: distSeg2(bar, v.mad(J.P, dirPhi(o.phi), .06), v.mad(J.P, dirPhi(o.phi), .40)) - .105 - r
  };
}
/* centre de masse (z) de l'athlète de 80 kg et de sa barre */
export function comZ(S, loadKg) {
  const J = S.J, mid = (a, b) => (a[2] + b[2]) / 2; let m = 0, z = 0;
  const add = (w, zz) => { m += w; z += w * zz; };
  add(.08 * 80, J.headC[2]); add(.50 * 80, (J.P[2] + J.C[2]) / 2);
  for (let i = 0; i < 2; i++) {
    add(.027 * 80, mid(J.shoulder[i], J.elbow[i])); add(.022 * 80, mid(J.elbow[i], J.wrist[i]));
    add(.10 * 80, mid(J.hip[i], J.knee[i])); add(.0465 * 80, mid(J.knee[i], J.ankle[i])); add(.0145 * 80, J.ankle[i][2] + .07);
  }
  if (S.pose.bar && loadKg) add(loadKg, S.pose.bar[2]);
  return z / m;
}
