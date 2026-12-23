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
  ALL.forEach(k => assert.ok(MOTION_INFO[k] && MOTION_INFO[k].dur > 0 && ["platform", "rig", "mat", "wall"].includes(MOTION_INFO[k].station), k + " sans durée ni station"));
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

/* ---------- mouvements sans barre : pompe, kettlebell swing, wall ball, ring row, burpee ---------- */
const NEW = ["pushup", "kbs", "wallball", "ringrow", "burpee"];
const elbow = (S, i) => ang(S.J.shoulder[i], S.J.elbow[i], S.J.wrist[i]);
const sag = p => [0, p[1], p[2]], bodyLine = S => ang(sag(S.J.shoulder[1]), sag(S.J.hip[1]), sag(S.J.ankle[1]));
const range = (k, f) => { let lo = Infinity, hi = -Infinity; each(k, (S, o, tt) => { const x = f(S, o, tt); if (x < lo) lo = x; if (x > hi) hi = x; }); return [lo, hi]; };

t("les 5 mouvements sans barre existent ; bras et jambes jamais hors de portée, rien sous le sol", () => {
  NEW.forEach(k => { assert.ok(MOTIONS[k] && MOTION_INFO[k], k + " absent");
    each(k, (S, o, tt) => { const J = S.J, at = " (" + k + ", t = " + tt.toFixed(2) + ")";
      assert.ok(!J.armClamped, "bras hors de portée" + at); assert.ok(!J.legClamped, "jambe hors de portée" + at);
      for (let i = 0; i < 2; i++) { assert.ok(J.wrist[i][1] > .015, "poignet sous le sol" + at); assert.ok(J.elbow[i][1] > .04, "coude sous le sol" + at);
        assert.ok(J.ankle[i][1] > .06, "cheville sous le sol" + at); assert.ok(J.knee[i][1] > .05, "genou sous le sol" + at); assert.ok(J.ball[i][1] > -.012, "pointe du pied sous le sol" + at); }
      assert.ok(J.P[1] > .1 && J.headC[1] > .12, "bassin ou tête sous le sol" + at); }); });
});

t("pompe : mains et pieds fixes, corps gainé, poitrine près du sol, bras tendus en haut", () => {
  const w0 = solve(MOTIONS.pushup(0)).J;
  each("pushup", (S, o, tt) => { for (let i = 0; i < 2; i++) { assert.ok(v.len(v.sub(S.J.wrist[i], w0.wrist[i])) < 1e-3, "la main glisse à t = " + tt); assert.ok(v.len(v.sub(S.J.ankle[i], w0.ankle[i])) < 1e-3, "le pied glisse"); }
    assert.ok(bodyLine(S) > 172, "corps cassé (" + bodyLine(S).toFixed(0) + "°) à t = " + tt); });
  const [lo, hi] = range("pushup", S => S.J.shoulder[0][1]);
  assert.ok(lo < .2 && lo > .13, "épaules à " + lo.toFixed(2) + " m en bas"); assert.ok(hi - lo > .35, "amplitude " + (hi - lo).toFixed(2));
  assert.ok(elbow(solve(MOTIONS.pushup(0)), 0) > 160, "bras pliés en haut"); assert.ok(range("pushup", S => elbow(S, 0))[0] < 95, "coudes trop peu pliés en bas");
});

t("kettlebell swing : bras tendus, pieds à plat, hanches ouvertes en haut, kettlebell entre les cuisses en bas", () => {
  each("kbs", (S, o, tt) => { assert.ok(o.kb && o.kb.dir, "pose sans kettlebell");
    for (let i = 0; i < 2; i++) { assert.ok(elbow(S, i) > 158, "coude plié (" + elbow(S, i).toFixed(0) + "°) à t = " + tt); assert.ok(Math.abs(S.J.ankle[i][1] - B.ankleY) < 1e-3, "le pied décolle"); } });
  let top = null, bot = null; each("kbs", S => { if (!top || S.J.grip[0][1] > top.J.grip[0][1]) top = S; if (!bot || S.J.grip[0][2] < bot.J.grip[0][2]) bot = S; });
  assert.ok(bodyLine(top) > 170, "hanches fermées en haut (" + bodyLine(top).toFixed(0) + "°)");
  assert.ok(Math.abs(top.J.grip[0][1] - top.J.headC[1]) < .2, "le kettlebell ne monte pas à hauteur des yeux");
  assert.ok(bot.J.grip[0][2] < bot.J.ankle[0][2] - .05 && bot.J.grip[0][1] < bot.J.P[1] && bot.J.grip[0][1] > .3, "kettlebell mal placé en bas");
  assert.ok(bot.pose.phi > .8 && ang(bot.J.hip[1], bot.J.knee[1], bot.J.ankle[1]) > 120, "le bas doit être une charnière de hanche, pas un squat");
  each("kbs", (S, o, tt) => { const z = comZ(S, 0); assert.ok(z > -.1 && z < .22, "déséquilibre (z = " + z.toFixed(2) + ") à t = " + tt); });
});

t("wall ball : squat complet, ballon dans les mains puis jusqu'à la cible, jamais dans la tête", () => {
  const info = MOTION_INFO.wallball; assert.ok(info.ball > .1 && info.target && info.target[1] > 2.7, "rayon du ballon ou cible absents");
  let deep = null, maxY = 0, prev = null, held = 0, free = 0;
  each("wallball", (S, o, tt) => { const J = S.J; assert.ok(o.ball, "pose sans ballon");
    if (!deep || J.P[1] < deep.J.P[1]) deep = S; maxY = Math.max(maxY, o.ball[1]);
    assert.ok(v.len(v.sub(o.ball, J.headC)) > info.ball + B.headR - .01, "ballon dans la tête à t = " + tt.toFixed(2));
    if (prev) assert.ok(v.len(v.sub(o.ball, prev)) < .16, "le ballon saute à t = " + tt.toFixed(2)); prev = o.ball;
    const d = Math.max(v.len(v.sub(J.wrist[0], o.ball)), v.len(v.sub(J.wrist[1], o.ball)));
    if (o.held) { held++; assert.ok(d > info.ball - .01 && d < info.ball + .13, "mains à " + d.toFixed(2) + " m du centre du ballon à t = " + tt.toFixed(2)); } else free++;
    for (let i = 0; i < 2; i++) assert.ok(Math.abs(J.ankle[i][2]) < .03, "le pied se déplace"); });
  assert.ok(held > 60 && free > 30, "tenue " + held + ", vol " + free);
  assert.ok(deep.J.hip[1][1] < deep.J.knee[1][1] + .01, "squat trop haut"); assert.ok(deep.pose.held && deep.pose.ball[1] < deep.J.headC[1], "ballon mal tenu en bas");
  assert.ok(Math.abs(maxY - info.target[1]) < .12, "le ballon monte à " + maxY.toFixed(2) + " m, cible à " + info.target[1]);
  assert.ok(range("wallball", (S, o) => o.ball[2])[1] <= info.target[2] - info.ball + .01, "le ballon traverse la cible");
});

t("ring row : corps gainé, talons fixes, sangles de longueur constante, anneaux à la poitrine", () => {
  const a0 = MOTIONS.ringrow(0), len = (S, o) => Math.hypot(S.J.grip[1][1] - o.rings.anchors[1][1], S.J.grip[1][2] - o.rings.anchors[1][2]), L0 = len(solve(a0), a0), h0 = solve(a0).J.ankle;
  each("ringrow", (S, o, tt) => { assert.ok(Math.abs(len(S, o) - L0) < .004, "la sangle s'étire de " + (len(S, o) - L0).toFixed(3) + " à t = " + tt);
    assert.ok(bodyLine(S) > 172, "corps cassé à t = " + tt); for (let i = 0; i < 2; i++) assert.ok(v.len(v.sub(S.J.ankle[i], h0[i])) < 1e-3, "le talon glisse");
    assert.ok(S.J.grip[1][1] < o.rings.anchors[1][1] - .8, "anneaux trop hauts"); });
  assert.ok(elbow(solve(a0), 0) > 158, "bras pliés en bas (" + elbow(solve(a0), 0).toFixed(0) + "°)");
  const top = solve(MOTIONS.ringrow(.5)); assert.ok(elbow(top, 0) < 80, "coudes peu pliés en haut"); assert.ok(v.len(v.sub(top.J.grip[1], top.J.shoulder[1])) < .3, "anneaux loin de la poitrine");
  assert.ok(top.J.shoulder[0][1] - solve(a0).J.shoulder[0][1] > .3, "le corps ne monte pas");
  { const th = top.pose.phi + Math.PI / 2, front = [0, Math.cos(th), Math.sin(th)]; assert.ok(v.dot(v.sub(top.J.elbow[1], top.J.shoulder[1]), front) < -.1, "les coudes doivent passer derrière le buste"); }
});

t("burpee : mains au sol pendant la planche, poitrine au sol, saut bras au-dessus de la tête", () => {
  const sh = range("burpee", S => S.J.shoulder[0][1]); assert.ok(sh[0] < .2, "la poitrine ne descend pas au sol (" + sh[0].toFixed(2) + ")");
  each("burpee", (S, o, tt) => { if (tt > .12 && tt < .56) for (let i = 0; i < 2; i++) assert.ok(S.J.wrist[i][1] < .04, "main décollée du sol à t = " + tt.toFixed(2)); });
  let air = null; each("burpee", S => { if (!air || S.J.ball[0][1] > air.J.ball[0][1]) air = S; });
  assert.ok(air.J.ball[0][1] > .08, "pas de saut"); assert.ok(air.J.wrist[0][1] > air.J.headC[1] + .1, "mains sous la tête pendant le saut"); assert.ok(bodyLine(air) > 165, "corps plié en l'air");
  const plank = solve(MOTIONS.burpee(.47)); assert.ok(bodyLine(plank) > 170 && elbow(plank, 0) > 155, "pas de planche bras tendus avant de ramener les pieds");
  const feet = range("burpee", S => S.J.ankle[0][2]); assert.ok(feet[1] - feet[0] > .8, "les pieds ne partent pas en arrière");
});

console.log(failed ? `${failed} échec(s) sur ${n + failed}` : `${n} tests OK`);
process.exit(failed ? 1 : 0);
