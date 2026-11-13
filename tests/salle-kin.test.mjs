/* Tests Node de la cinématique de la Salle (salle/kin.js) : ce qu'un œil d'haltérophile vérifierait.
   Lancer :  node tests/salle-kin.test.mjs                                                        */
import assert from "node:assert";
import { MOTIONS, MOTION_INFO, solve, clearances, comZ, BODY as B, REST, v } from "../salle/kin.js";

let n = 0, failed = 0;
const t = (name, fn) => { try { fn(); n++; console.log("  ✓ " + name); } catch (e) { failed++; console.error("  ✗ " + name + "\n    " + String(e.message).split("\n").slice(0, 6).join("\n    ")); } };
const N = 160, each = (k, fn) => { for (let i = 0; i < N; i++) { const tt = i / N, o = MOTIONS[k](tt); fn(solve(o), o, tt); } };
const BAR = ["sbalance", "ohs", "pfs", "bsq", "pull", "press", "row", "curl"], RIG = ["pullup", "hang", "t2b"], ALL = Object.keys(MOTIONS);
const ang = (a, b, c) => { const u = v.norm(v.sub(a, b)), w = v.norm(v.sub(c, b)); return Math.acos(Math.max(-1, Math.min(1, v.dot(u, w)))) * 180 / Math.PI; };
const flat = S => Object.values(S.bones).flatMap(b => [...b.o, ...b.x, ...b.y]);

t("les 11 mouvements du prototype existent, plus le repli « idle »", () => {
  ["sbalance", "ohs", "pfs", "pull", "press", "row", "curl", "pullup", "t2b", "hollow", "plank", "idle"].forEach(k => assert.ok(MOTIONS[k], k + " absent"));
  ALL.forEach(k => assert.ok(MOTION_INFO[k] && MOTION_INFO[k].dur > 0 && ["platform", "rig", "mat"].includes(MOTION_INFO[k].station), k + " sans durée ni station"));
});

t("toutes les poses sont finies et bouclent sans saut (t = 0 et t = 1 se rejoignent)", () => {
  ALL.forEach(k => {
    each(k, S => flat(S).forEach(x => assert.ok(Number.isFinite(x), k + " : valeur non finie")));
    const a = flat(solve(MOTIONS[k](0))), b = flat(solve(MOTIONS[k](.9999)));
    a.forEach((x, i) => assert.ok(Math.abs(x - b[i]) < .02, k + " : saut à la boucle (" + (x - b[i]).toFixed(3) + ")"));
  });
});

t("les segments gardent leur longueur (pas de membre qui s'étire)", () => {
  ALL.forEach(k => each(k, S => { const J = S.J; for (let i = 0; i < 2; i++) {
    assert.ok(Math.abs(v.len(v.sub(J.elbow[i], J.shoulder[i])) - B.ua) < 1e-3, k + " : bras");
    assert.ok(Math.abs(v.len(v.sub(J.wrist[i], J.elbow[i])) - B.fa) < 1e-3, k + " : avant-bras");
    assert.ok(Math.abs(v.len(v.sub(J.knee[i], J.hip[i])) - B.thigh) < 1e-3, k + " : cuisse");
    assert.ok(Math.abs(v.len(v.sub(J.ankle[i], J.knee[i])) - B.shin) < 1e-3, k + " : tibia"); } }));
});

t("mains toujours sur la barre (écart < 1 mm), jamais hors de portée", () => {
  BAR.forEach(k => each(k, (S, o) => { assert.ok(!S.J.armClamped, k + " : barre hors de portée des bras");
    for (let i = 0; i < 2; i++) assert.ok(v.len(v.sub(S.J.grip[i], [(i ? 1 : -1) * o.grip, o.bar[1], o.bar[2]])) < 1e-3, k + " : main décollée de la barre"); }));
  RIG.forEach(k => each(k, (S, o) => { assert.ok(!S.J.armClamped, k + " : barre du rig hors de portée");
    for (let i = 0; i < 2; i++) assert.ok(v.len(v.sub(S.J.grip[i], o.hands[i])) < 1e-3, k + " : main décollée du rig"); }));
});

t("la barre ne traverse ni la tête, ni les cuisses, ni les tibias", () => {
  BAR.forEach(k => each(k, (S, o, tt) => { const c = clearances(S), at = " (" + k + ", t = " + tt.toFixed(2) + ")";
    assert.ok(c.head > 0, "tête : " + c.head.toFixed(3) + at);
    assert.ok(c.thigh > -.012, "cuisses : " + c.thigh.toFixed(3) + at);
    assert.ok(c.shin > -.006, "tibias : " + c.shin.toFixed(3) + at); }));
});

t("tractions et toes to bar : la tête passe derrière la barre du rig", () => {
  ["pullup", "t2b"].forEach(k => each(k, (S, o, tt) => { const h = S.J.headC, d = Math.hypot(h[1] - 2.35, h[2] - 0) - B.headR - .016;
    assert.ok(d > 0, k + " : la tête touche la barre à t = " + tt.toFixed(2) + " (" + d.toFixed(3) + ")"); }));
});

t("barre au-dessus du milieu du pied (± 7 cm) pour les squats, le développé et le tirage", () => {
  ["sbalance", "ohs", "pfs", "bsq", "press", "pull"].forEach(k => each(k, (S, o, tt) => {
    const lim = k === "sbalance" ? .13 : .07;   // le snatch balance contourne la tête par l'arrière
    assert.ok(Math.abs(o.bar[2] - B.MF) <= lim, k + " : barre à " + (o.bar[2] - B.MF).toFixed(3) + " m du milieu du pied à t = " + tt.toFixed(2)); }));
});

t("centre de masse au-dessus de la base d'appui (talon → pointe) pour les mouvements debout", () => {
  BAR.forEach(k => each(k, (S, o, tt) => { const z = comZ(S, k === "curl" ? 30 : 60); assert.ok(z > -.06 && z < .20, k + " : centre de masse à z = " + z.toFixed(3) + " à t = " + tt.toFixed(2)); }));
});

t("bras tendus : départ et premier tirage du snatch, verrouillage au-dessus de la tête, suspension", () => {
  [0, .2, .28].forEach(tt => { const S = solve(MOTIONS.pull(tt)); for (let i = 0; i < 2; i++) assert.ok(ang(S.J.shoulder[i], S.J.elbow[i], S.J.wrist[i]) > 165, "tirage : coude plié à t = " + tt); });
  [["ohs", .5], ["sbalance", .5], ["press", .5]].forEach(([k, tt]) => { const S = solve(MOTIONS[k](tt)); for (let i = 0; i < 2; i++) assert.ok(ang(S.J.shoulder[i], S.J.elbow[i], S.J.wrist[i]) > 160, k + " : coudes non verrouillés"); });
  { const S = solve(MOTIONS.pullup(0)); for (let i = 0; i < 2; i++) assert.ok(ang(S.J.shoulder[i], S.J.elbow[i], S.J.wrist[i]) > 165, "suspension : coude plié"); }
});

t("squat : hanches sous les genoux en bas, genoux dans l'axe des pieds (jamais vers l'intérieur)", () => {
  ["pfs", "ohs", "bsq"].forEach(k => {
    let deep = null; each(k, S => { if (!deep || S.J.P[1] < deep.J.P[1]) deep = S; });
    assert.ok(deep.J.hip[1][1] < deep.J.knee[1][1] + .01, k + " : hanches au-dessus des genoux en bas");
    each(k, (S, o) => { for (let i = 0; i < 2; i++) { const sx = i ? 1 : -1, K = S.J.knee[i], A = S.J.ankle[i], yaw = o.footYaw[i];
      const footX = A[0] + yaw[0] / yaw[2] * (K[2] - A[2]);   // où passe l'axe du pied à la profondeur du genou
      assert.ok(sx * (K[0] - footX) > -.05, k + " : genou " + (sx * (K[0] - footX)).toFixed(3) + " m à l'intérieur de l'axe du pied");
      assert.ok(sx * K[0] >= sx * S.J.hip[i][0] - .005, k + " : genou en dedans de la hanche"); } });
  });
});

t("squat : hanches et genoux se plient ensemble ; tirage : les hanches ne montent pas avant la barre", () => {
  const a = solve(MOTIONS.pfs(0)), b = solve(MOTIONS.pfs(.15)), kneeFlex = S => 180 - ang(S.J.hip[1], S.J.knee[1], S.J.ankle[1]), hipFlex = S => 180 - ang(S.J.C, S.J.P, [0, S.J.knee[1][1], S.J.knee[1][2]]);
  assert.ok(kneeFlex(b) - kneeFlex(a) > 20 && hipFlex(b) - hipFlex(a) > 15, "le squat démarre par un seul des deux");
  const p0 = MOTIONS.pull(.16), p1 = MOTIONS.pull(.3), s0 = solve(p0), s1 = solve(p1);
  assert.ok((p1.bar[1] - p0.bar[1]) > .6 * (s1.J.P[1] - s0.J.P[1]), "les hanches montent seules (barre " + (p1.bar[1] - p0.bar[1]).toFixed(2) + ", hanches " + (s1.J.P[1] - s0.J.P[1]).toFixed(2) + ")");
  assert.ok(Math.abs(p1.phi - p0.phi) < .15, "le dos change d'angle pendant le premier tirage");
});

t("tirage : les talons décollent en fin d'extension, la pointe reste au sol", () => {
  const top = solve(MOTIONS.pull(.5)), start = solve(MOTIONS.pull(0));
  assert.ok(top.J.ankle[0][1] - start.J.ankle[0][1] > .04, "talons au sol en haut du tirage");
  assert.ok(Math.abs(top.J.ball[0][1] - start.J.ball[0][1]) < .02, "la pointe du pied quitte le sol");
  assert.ok(top.pose.shrug > .8, "pas de haussement d'épaules en haut");
  each("pfs", S => assert.ok(Math.abs(S.J.ankle[0][1] - B.ankleY) < 1e-3, "le pied bouge pendant le squat"));
});

t("pose de repos : symétrique, debout, pieds au sol", () => {
  const S = solve(REST), J = S.J;
  assert.ok(Math.abs(J.shoulder[0][0] + J.shoulder[1][0]) < 1e-9 && Math.abs(J.wrist[0][1] - J.wrist[1][1]) < 1e-9);
  assert.ok(J.headC[1] > 1.6 && J.ankle[0][1] < .08);
});

console.log(failed ? `${failed} échec(s) sur ${n + failed}` : `${n} tests OK`);
process.exit(failed ? 1 : 0);
