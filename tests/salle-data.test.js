/* Tests Node des données de la Salle (salle-data.js) : thermostat, correspondance des mouvements,
   blob `salle`, bol kintsugi calculé depuis l'historique réel.
   Lancer :  node tests/salle-data.test.js                                                      */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const S = require("../salle-data.js");
const C = require("../cycle.js");
const P = require("../progression.js");
const { makeSampleCycle } = require("./fixtures/cycle-sample.js");
const DEFAULT_PROGRAMS = new Function(fs.readFileSync(path.join(__dirname, "..", "programs.js"), "utf8") + ";return DEFAULT_PROGRAMS")();
const MOTIONS = ["sbalance", "ohs", "pfs", "bsq", "pull", "press", "row", "curl", "pullup", "hang", "t2b", "hollow", "plank", "idle", "pushup", "kbs", "wallball", "ringrow", "burpee"];

let n = 0, failed = 0;
const t = (name, fn) => { try { fn(); n++; console.log("  ✓ " + name); } catch (e) { failed++; console.error("  ✗ " + name + "\n    " + String(e.message).split("\n").slice(0, 8).join("\n    ")); } };

t("thermostat : trois zones, charges à 100 / 90 / 80 % arrondies à 2,5 kg", () => {
  assert.equal(S.zoneKey(0), "rouge"); assert.equal(S.zoneKey(33), "rouge"); assert.equal(S.zoneKey(34), "jaune"); assert.equal(S.zoneKey(66), "jaune"); assert.equal(S.zoneKey(67), "vert"); assert.equal(S.zoneKey(100), "vert");
  const ex = { sets: 4, kg: 65, rpe: 8 };
  assert.equal(S.loadFor(ex, S.adj(80)), 65); assert.equal(S.loadFor(ex, S.adj(50)), 57.5); assert.equal(S.loadFor(ex, S.adj(10)), 52.5);
  assert.equal(S.loadFor({ kg: 22 }, S.adj(10)), 20, "jamais sous la barre à vide");
  assert.equal(S.loadFor({ sets: 3 }, S.adj(80)), null, "poids du corps");
});

t("thermostat : volume, RPE cible et tempo suivent la zone ; l'interrupteur garde la séance prévue", () => {
  const ex = { sets: 4, kg: 65, rpe: 8, plate: 20 };
  assert.equal(S.setsFor(ex, S.adj(10)), 3); assert.equal(S.setsFor(ex, S.adj(50)), 4); assert.equal(S.setsFor({ sets: 2 }, S.adj(10)), 2); assert.equal(S.setsFor({ sets: 1 }, S.adj(10)), 1);
  assert.equal(S.rpeFor(ex, S.adj(10)), 6); assert.equal(S.rpeFor(ex, S.adj(50)), 7); assert.equal(S.rpeFor(ex, S.adj(90)), 8);
  assert.ok(S.adj(10).tempo < S.adj(50).tempo && S.adj(50).tempo < S.adj(90).tempo);
  assert.equal(S.plateFor(ex, S.adj(90)), 20); assert.equal(S.plateFor(ex, S.adj(10)), 15);
  assert.deepStrictEqual(S.adj(10, true), S.ZONES.vert);
});

t("mouvements : chaque clé d'animation de programs.js donne un mouvement 3D connu, sinon le repli « idle »", () => {
  const keys = new Set(); DEFAULT_PROGRAMS.forEach(p => p.sessions.forEach(s => s.blocks.forEach(b => b.ex.forEach(e => { keys.add(e.anim);
    assert.ok(MOTIONS.includes(S.motionFor(e.name, e.anim)), e.name + " → " + S.motionFor(e.name, e.anim)); }))));
  ["pullup", "press", "row", "curl", "crunch", "raise", "hold", "roll", "rotate", "carry", "pulse"].forEach(k => assert.ok(MOTIONS.includes(S.motionFor("Exercice", k)), k));
  assert.equal(S.motionFor("Exercice", "pullup"), "pullup"); assert.equal(S.motionFor("Exercice", "press"), "press"); assert.equal(S.motionFor("Exercice", "row"), "row");
  assert.equal(S.motionFor("Exercice", "curl"), "curl"); assert.equal(S.motionFor("Exercice", "hold"), "plank"); assert.equal(S.motionFor("Exercice", "raise"), "t2b");
  ["roll", "rotate", "carry", "pulse", "dip", "bench", undefined, "inconnue"].forEach(k => assert.equal(S.motionFor("Exercice", k), "idle", String(k)));
});

t("mouvements : le nom de l'exercice prime sur la clé (pas de développé pour un élastique)", () => {
  assert.equal(S.motionFor("Snatch balance", "press"), "sbalance"); assert.equal(S.motionFor("Overhead squat"), "ohs"); assert.equal(S.motionFor("Pause front squat"), "pfs");
  assert.equal(S.motionFor("Tirage snatch"), "pull"); assert.equal(S.motionFor("Toes-to-bar", "raise"), "t2b"); assert.equal(S.motionFor("Hollow hold", "hold"), "hollow");
  assert.equal(S.motionFor("Planche longue / lestée", "hold"), "plank"); assert.equal(S.motionFor("Traction stricte lestée", "pullup"), "pullup"); assert.equal(S.motionFor("Dead hang lesté", "hang"), "hang");
  assert.equal(S.motionFor("Band dislocations (cassé en haut)", "press"), "idle"); assert.equal(S.motionFor("Sled push lourd (15-20 m)", "carry"), "idle"); assert.equal(S.motionFor("Footing Z2 continu", "carry"), "idle");
  /* mouvements sans barre : pompe, kettlebell swing, wall ball, ring row, burpee */
  assert.equal(S.motionFor("Wall balls", "press"), "wallball"); assert.equal(S.motionFor("Pompes (surélevées → sol → lestées)", "dip"), "pushup"); assert.equal(S.motionFor("Push-ups (pompes)"), "pushup");
  assert.equal(S.motionFor("Ring row tempo (3″ de descente)", "row"), "ringrow"); assert.equal(S.motionFor("Kettlebell swings 16 kg"), "kbs"); assert.equal(S.motionFor("Burpees par-dessus la barre"), "burpee");
  assert.equal(S.motionFor("Handstand push-up"), "idle"); assert.equal(S.motionFor("Scapula push-ups", "curl"), "idle"); assert.equal(S.motionFor("Burpee broad jumps (réception amortie)", "explo"), "idle");
  assert.equal(S.motionFor("Farmer hold kettlebells 24 kg"), "idle");
  assert.equal(S.motionFor("Développé militaire"), "press"); assert.equal(S.motionFor("Rowing barre"), "row"); assert.equal(S.motionFor("Curl barre / haltères", "curl"), "curl");
});

t("sources : les programmes des bibliothèques deviennent des séances de la Salle, avec la dernière charge notée", () => {
  const progress = { upper: { w1: {}, w2: {} } }, up = DEFAULT_PROGRAMS.find(p => p.id === "upper"), s0 = up.sessions[0], e0 = s0.blocks.flatMap(b => b.ex).find(e => e.load);
  progress.upper.w1[s0.id] = { [e0.k]: { done: [true], load: ["40", ""] } }; progress.upper.w2[s0.id] = { [e0.k]: { done: [], load: ["42,5", "45"] } };
  const src = S.librarySources(DEFAULT_PROGRAMS.filter(p => !p.assign || p.assign.includes("moss")), progress, () => 2);
  assert.ok(src.length >= 3); const u = src.find(x => x.id === "lib:upper"); assert.equal(u.sessions.length, up.sessions.length);
  const ex = u.sessions[0].ex.find(e => e.id === e0.k); assert.equal(ex.kg, 45); assert.ok(ex.sets >= 1 && MOTIONS.includes(ex.motion));
  assert.equal(S.librarySources(DEFAULT_PROGRAMS, undefined, undefined).length > 0, true, "sans progression");
  S.DEMO.forEach(d => d.sessions[0].ex.forEach(e => assert.ok(MOTIONS.includes(e.motion))));
  assert.equal(S.DEMO.reduce((a, d) => a + d.sessions[0].ex.length, 0), 11, "les 11 exercices du prototype");
});

t("sources : la prochaine séance de la Programmation devient « Du jour » (blocs de force animés, charges calculées)", () => {
  const cycle = makeSampleCycle("2026-11-23"), athlete = C.newAthlete(); C.setMax(athlete, "back_squat", 100, "2026-11-01");
  const src = S.cycleSource(C, cycle, athlete, "2026-11-23"); assert.ok(src && src.cycle);
  const ses = src.sessions[0]; assert.equal(ses.id, "w1s1"); assert.equal(ses.ex.length, 1);
  assert.equal(ses.ex[0].motion, "bsq"); assert.equal(ses.ex[0].kg, 80); assert.equal(ses.ex[0].sets, 6); assert.equal(ses.board.length, 4);
  assert.equal(S.cycleSource(C, null, athlete, "2026-11-23"), null); assert.equal(S.cycleSource(null, cycle, athlete, "2026-11-23"), null);
});

t("Programmation : séries exactes de l'échelle écrite, jamais résumées (72,5 → 85 → 4 × 95, pas 6 × 95)", () => {
  const cycle = makeSampleCycle("2026-11-23"), athlete = C.newAthlete(); C.setMax(athlete, "back_squat", 120, "2026-11-01");
  const ex = S.cycleSource(C, cycle, athlete, "2026-11-23").sessions[0].ex[0];
  assert.deepStrictEqual(ex.series.map(x => x.reps + "@" + x.kg), ["5@72.5", "3@85", "3@95", "3@95", "3@95", "3@95"]);
  assert.deepStrictEqual(ex.series.map(x => x.pct), ["60", "70", "80", "80", "80", "80"]);
  const lines = C.strengthLines(cycle, athlete.maxes, cycle.weeks[0].sessions[0].blocks[1]);
  assert.equal(ex.series.length, lines.reduce((a, l) => a + +l.sets, 0));
  assert.deepStrictEqual(S.seriesFor(ex, S.adj(90)), ex.series);
  assert.equal(S.cycleSource(C, cycle, athlete, "2026-11-23").sessions[0].board[1].s, "1×5 72,5 · 1×3 85 · 4×3 95 kg");
});

t("Programmation : la récupération ne touche ni les charges ni les séries ; elle suggère seulement", () => {
  const cycle = makeSampleCycle("2026-11-23"), athlete = C.newAthlete(); C.setMax(athlete, "back_squat", 120, "2026-11-01");
  const ex = S.cycleSource(C, cycle, athlete, "2026-11-23").sessions[0].ex[0];
  [0, 20, 50, 90].forEach(v => { assert.equal(S.loadFor(ex, S.adj(v)), 95, "charge à " + v); assert.equal(S.setsFor(ex, S.adj(v)), 6, "séries à " + v);
    assert.deepStrictEqual(S.seriesFor(ex, S.adj(v)).map(x => x.kg), [72.5, 85, 95, 95, 95, 95]); });
  ["rouge", "jaune", "vert"].forEach(k => assert.ok(/charges? (restent celles du programme|du programme)|telle que programmée/.test(S.cfTip({ rouge: 10, jaune: 50, vert: 90 }[k])), k));
  const demo = { sets: 4, kg: 80, rpe: 8, reps: "3" };   // les exemples gardent le thermostat
  assert.equal(S.seriesFor(demo, S.adj(10)).length, 3); assert.equal(S.seriesFor(demo, S.adj(10))[0].kg, 65);
});

t("bloc de force ouvert depuis Ta semaine : séance et bloc retrouvés, autres blocs refusés", () => {
  const cycle = makeSampleCycle("2026-11-23"), athlete = C.newAthlete(); C.setMax(athlete, "back_squat", 120, "2026-11-01");
  const b = S.blockSource(C, cycle, athlete, "w1s1", 1);
  assert.equal(b.block.sid, "w1s1"); assert.equal(b.block.i, 1); assert.equal(b.block.rest, "2 min");
  assert.equal(b.sessions[0].ex.length, 1); assert.equal(b.sessions[0].ex[0].motion, "bsq"); assert.equal(b.sessions[0].board.length, 4);
  assert.equal(S.blockSource(C, cycle, athlete, "w1s1", 0), null, "échauffement"); assert.equal(S.blockSource(C, cycle, athlete, "w1s1", 9), null);
  assert.equal(S.blockSource(C, cycle, athlete, "inconnue", 1), null); assert.equal(S.blockSource(C, null, athlete, "w1s1", 1), null);
});

t("fiche mouvement → démo 3D si le mouvement est animé, sinon rien", () => {
  const cycle = makeSampleCycle("2026-11-23");
  const m = S.moveSource(cycle, "back_squat"); assert.equal(m.sessions[0].ex[0].motion, "bsq"); assert.equal(m.sessions[0].ex[0].kg, null);
  assert.equal(S.moveSource(cycle, "wall_ball").sessions[0].ex[0].motion, "wallball"); assert.equal(S.moveSource(cycle, "wall_ball").sessions[0].ex[0].kg, null); assert.equal(S.moveSource(cycle, "inconnu"), null); assert.equal(S.moveSource(null, "back_squat"), null);
});

t("athlète personnalisé : valeurs contrôlées, défaut sûr, voyage avec le blob, le plus récent l'emporte", () => {
  assert.deepStrictEqual(S.lookOf(S.newSalle()), S.DEFAULT_LOOK);
  const l = S.normLook({ skin: "#7E4E33", muscle: 3, build: -1, waist: "x", hairStyle: "crête", beard: "pleine", tee: "#123456", belt: true, sleeves: "oui" });
  assert.equal(l.skin, "#7e4e33"); assert.equal(l.muscle, 1); assert.equal(l.build, 0); assert.equal(l.waist, .5);
  assert.equal(l.hairStyle, "court", "coupe inconnue → défaut"); assert.equal(l.beard, "pleine"); assert.equal(l.tee, S.DEFAULT_LOOK.tee, "couleur hors palette refusée");
  assert.equal(l.belt, true); assert.equal(l.sleeves, false);
  assert.equal(l.sex, "m"); assert.equal(l.render, "cel", "personnage stylisé : homme en cel-shading par défaut");
  const g = S.normLook({ sex: "F", render: "peint", hairStyle: "chignons" }); assert.equal(g.sex, "f"); assert.equal(g.render, "cel", "rendu peint retiré : un profil enregistré en peint retombe sur cel"); assert.equal(g.hairStyle, "chignons");
  assert.equal(S.normLook({ render: "mixte" }).render, "mixte", "rendu mixte"); assert.equal(S.normLook({ sex: "x", render: "3d" }).sex, "m"); assert.equal(S.normLook({ render: "3d" }).render, "cel");
  /* tenue : motif gagné seulement, liserés qui suivent les chaussures tant qu'ils ne sont pas choisis */
  assert.equal(S.normLook({ teePrint: "cycle1" }).teePrint, "mosslab", "motif verrouillé refusé"); assert.equal(S.normLook({ teePrint: "NOREP" }).teePrint, "norep");
  assert.equal(S.normLook({ shoe: "#2f5d8c" }).trim, "#2f5d8c"); assert.equal(S.normLook({ shoe: "#2f5d8c", trim: "#c9962e" }).trim, "#c9962e"); assert.equal(S.normLook({ socks: "#16181b" }).socks, "#16181b");
  /* vestiaire : coupes, imprimés de collection, encre ; pièces propres au gabarit ; catalogue cohérent */
  const v = S.normLook({ top: "oversize", teePrint: "kintsugi", shortsPrint: "camo", ink: "trim", tee: "#E6E0D2", bottom: "jogger" });
  assert.deepStrictEqual([v.top, v.teePrint, v.shortsPrint, v.ink, v.tee, v.bottom], ["oversize", "kintsugi", "camo", "trim", "#e6e0d2", "jogger"]);
  assert.equal(S.normLook({ top: "sweatcrop" }).top, "sweat", "sweat court : gabarit féminin seulement"); assert.equal(S.normLook({ sex: "f", top: "sweatcrop" }).top, "sweatcrop");
  assert.equal(S.normLook({ shortsPrint: "fleurs", ink: "or" }).shortsPrint, "uni"); assert.equal(S.normLook({ ink: "or" }).ink, "ton");
  S.WARDROBE.items.forEach(it => { assert.ok(it.type && it.line && (it.set || it.tog), it.id);
    (it.ways || []).forEach(w => assert.ok(S.LOOK.cloth.includes(w.h) || S.LOOK.sole.includes(w.h), it.id + " : coloris hors palette " + w.h));
    if (it.set) Object.keys(it.set).forEach(k => assert.ok(k === "teePrint" ? true : S.LOOK[k].includes(it.set[k]), it.id + " : " + k)); });
  assert.equal(S.LOOK.cloth.length, S.LOOK.clothNames.length, "un nom par couleur");
  assert.equal(S.pieceTitle(S.WARDROBE.items.find(i => i.id === "ov-kintsugi"), { tee: "#9fbcb5" }), "T-shirt Oversize | Kintsugi | Vert brume");
  S.WARDROBE.presets.forEach(p => { const n = S.normLook(p.look); Object.keys(p.look).forEach(k => assert.deepStrictEqual(n[k], p.look[k], p.id + " : " + k)); });
  assert.equal(S.normLook({ bagColor: "#2f5d8c" }).bagColor, S.DEFAULT_LOOK.bagColor, "couleur hors nuancier du sac refusée");
  /* sac : patchs et objets gagnés seulement, 3 emplacements, sans doublon ; valeur inconnue ignorée */
  const k = S.normLook({ bagColor: "#B8382C", patches: ["chalk", "pr", "chalk", "inconnu", "jour1", "base", "norep"], items: ["ceinture", "gourde", "gourde", 3] });
  assert.equal(k.bagColor, "#b8382c"); assert.deepStrictEqual(k.patches, ["chalk", "jour1", "base"]); assert.deepStrictEqual(k.items, ["gourde"]);
  assert.deepStrictEqual(S.normLook({ patches: "x", items: null }).patches, S.DEFAULT_LOOK.patches); assert.deepStrictEqual(S.normLook({ patches: [] }).patches, []);
  assert.notStrictEqual(S.normLook({}).patches, S.DEFAULT_LOOK.patches, "le défaut n'est jamais partagé");
  const a = S.setAvatar(S.newSalle(), { tee: "#b8382c" }, 10), b = S.setAvatar(S.newSalle(), { tee: "#2f5d8c" }, 20);
  assert.equal(S.mergeSalle(a, b).avatar.tee, "#2f5d8c"); assert.equal(S.mergeSalle(b, a).avatar.tee, "#2f5d8c");
  assert.equal(S.mergeSalle(S.newSalle(), S.newSalle()).avatar, undefined);
  assert.equal(S.lookOf(JSON.parse(JSON.stringify(a))).tee, "#b8382c", "le look survit à l'export JSON");
});

t("repos : « 2 min », « 90 s », « 2-3 min », « 1 min 30 » → secondes", () => {
  assert.deepStrictEqual(["2 min", "90 s", "2-3 min", "1 min 30", "3'", "1,5 min", "", "libre", "45"].map(S.restSeconds), [120, 90, 120, 90, 180, 90, null, null, 45]);
});

t("blob salle : score du jour, dernier score connu, séances sans doublon", () => {
  let b = S.newSalle(); assert.deepStrictEqual(S.readyFor(b, "2026-11-13"), { v: 72, today: false, d: null });
  b = S.setReady(b, "2026-11-12", 55, 1000); assert.deepStrictEqual(S.readyFor(b, "2026-11-13"), { v: 55, today: false, d: "2026-11-12" });
  b = S.setReady(b, "2026-11-13", 140, 2000); assert.deepStrictEqual(S.readyFor(b, "2026-11-13"), { v: 100, today: true, d: "2026-11-13" });
  b = S.addSession(b, { d: "2026-11-13", src: "lib:upper", s: "s1", n: 8 }); b = S.addSession(b, { d: "2026-11-13", src: "lib:upper", s: "s1", n: 12 });
  assert.equal(b.sessions.length, 1); assert.equal(b.sessions[0].n, 12);
  assert.deepStrictEqual(S.norm(null), S.newSalle()); assert.deepStrictEqual(S.norm({ ready: 3, sessions: "x" }), S.newSalle());
});

t("blob salle : fusion appareil / serveur (union des séances, score le plus récent du jour)", () => {
  const a = { v: 1, ready: { "2026-11-12": { v: 40, t: 10 }, "2026-11-13": { v: 70, t: 50 } }, sessions: [{ d: "2026-11-12", src: "a", s: "1" }], perWeek: 5 };
  const b = { v: 1, ready: { "2026-11-13": { v: 30, t: 90 }, "2026-11-11": { v: 80, t: 5 } }, sessions: [{ d: "2026-11-12", src: "a", s: "1" }, { d: "2026-11-10", src: "b", s: "2" }], perWeek: 5 };
  const m = S.mergeSalle(a, b);
  assert.equal(m.ready["2026-11-13"].v, 30); assert.equal(m.ready["2026-11-12"].v, 40); assert.equal(m.ready["2026-11-11"].v, 80);
  assert.deepStrictEqual(m.sessions.map(s => s.d), ["2026-11-10", "2026-11-12"]);
  assert.deepStrictEqual(S.mergeSalle(m, null), m); assert.deepStrictEqual(S.mergeSalle(S.mergeSalle(a, b), S.mergeSalle(b, a)), m);
});

const days = list => new Set(list);
t("bol : 5 semaines, un segment par séance prévue ; tenue, manquée, à venir", () => {
  // vendredi 13/11/2026 ; semaines du lundi 12/10 au dimanche 15/11
  const r = S.bowlSlots({ today: "2026-11-13", target: () => 5, since: "2026-09-01",
    days: days(["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16", "2026-10-19", "2026-10-20", "2026-10-21", "2026-11-09", "2026-11-11"]) });
  assert.equal(r.slots.length, 25); assert.deepStrictEqual(r.weeks, [5, 5, 5, 5, 5]);
  assert.equal(r.slots.join(""), "ddddd" + "dddxx" + "xxxxx" + "xxxxx" + "ddppp");
  assert.equal(r.held, 10); assert.equal(r.cracks, 12); assert.deepStrictEqual(r.cur, { done: 2, n: 5 });
});

t("bol : une séance en plus dore la plus ancienne fissure ; rien n'est doré sans fissure", () => {
  const base = ["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23"];
  const full = ["2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31"];   // 6 séances : la 6e répare
  const r = S.bowlSlots({ today: "2026-11-13", target: () => 5, since: "2026-09-01", days: days(base.concat(full)) });
  assert.equal(r.slots.slice(0, 15).join(""), "ddddg" + "ddddd" + "ddddd"); assert.equal(r.cracks, 5);
  const r2 = S.bowlSlots({ today: "2026-11-13", target: () => 5, since: "2026-09-01", days: days(["2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"]) });
  assert.equal(r2.slots.slice(20).join(""), "ddddd"); assert.equal(r2.slots.filter(s => s === "g").length, 2, "les 2 séances en plus de la semaine en cours dorent 2 fissures");
});

t("bol : pas de fissure avant le premier jour d'usage ni pendant la première semaine", () => {
  const r = S.bowlSlots({ today: "2026-11-13", target: () => 5, since: "2026-11-04", days: days(["2026-11-04", "2026-11-10"]) });
  assert.equal(r.slots.join(""), "ppppp" + "ppppp" + "ppppp" + "dpppp" + "dpppp"); assert.equal(r.cracks, 0);
  const vide = S.bowlSlots({ today: "2026-11-13", target: () => 5, days: days([]) }); assert.equal(vide.slots.join(""), "p".repeat(25));
});

t("bol : l'objectif de la semaine vient du cycle qui la couvre (4 séances), sinon du profil", () => {
  const cycle = makeSampleCycle("2026-11-02"), target = S.weekTarget([cycle], 5);
  assert.equal(target("2026-10-26"), 5); assert.equal(target("2026-11-02"), 4); assert.equal(target("2026-11-09"), 4); assert.equal(target("2026-11-16"), 5);
  const r = S.bowlSlots({ today: "2026-11-13", target, since: "2026-09-01", days: days([]) }); assert.deepStrictEqual(r.weeks, [5, 5, 5, 4, 4]); assert.equal(r.slots.length, 23);
});

t("historique réel : journal des bibliothèques + séances de la Programmation + séances de la Salle", () => {
  const athlete = C.newAthlete(); athlete.logs["cycle-1"] = C.newLog(); C.markDone(athlete.logs["cycle-1"], "w1s1", "2026-11-10");
  const d = S.historyDays([{ d: "2026-11-09", prog: "upper", s: "s1", w: 1 }, { d: "2026-11-10", prog: "core", s: "s1", w: 1 }], athlete, { sessions: [{ d: "2026-11-12", src: "demo:pre", s: "s" }] });
  assert.deepStrictEqual([...d].sort(), ["2026-11-09", "2026-11-10", "2026-11-12"]);
  assert.equal(S.historyDays(null, null, null).size, 0);
});

t("sauvegarde JSON : le blob salle voyage avec les profils et une ancienne sauvegarde ne l'efface pas", () => {
  const state = { moss: { programs: [], progress: {}, weeks: {}, progression: {}, log: [], micro: null, cycle: null, salle: { v: 1, ready: { "2026-11-13": { v: 60, t: 1 } }, sessions: [], perWeek: 5 } } };
  P.mergeProfilesDoc(state, { schema: "perflab-profiles-v1", profiles: [{ id: "moss", name: "Moss", programs: [] }] });
  assert.equal(state.moss.salle.ready["2026-11-13"].v, 60, "une sauvegarde sans clé salle a effacé le blob");
  P.mergeProfilesDoc(state, { schema: "perflab-profiles-v1", profiles: [{ id: "souad", name: "Souad", programs: [], salle: { v: 1, ready: {}, sessions: [{ d: "2026-11-01", src: "x", s: "y" }], perWeek: 5 } }] });
  assert.equal(state.souad.salle.sessions.length, 1);
  const src = fs.readFileSync(path.join(__dirname, "..", "backend.js"), "utf8");
  assert.equal((src.match(/salle:\s+readLS\(Kp\(p\.id,"salle"\), null\)/g) || []).length, 2, "exportAll et importProfilesDoc doivent lire la clé salle");
});

/* ---------- Salle en image ---------- */
t("salle en image : la barre prend la charge de la série de travail, calculée sur le vrai max", () => {
  const cycle = makeSampleCycle("2026-11-02"), athlete = C.setMax(C.newAthlete(), "back_squat", 120, "2026-11-01");
  const r = S.roomFor(C, cycle, athlete, "w1s1");
  assert.equal(r.sid, "w1s1"); assert.equal(r.bar.pos, "rack"); assert.equal(r.bar.lift, "back_squat"); assert.equal(r.bar.kg, 95); assert.equal(r.done, false);
  assert.deepStrictEqual(r.layers.filter(l => l.startsWith("rack")), ["rack=20", "rack=95"], "barre nue puis disques");
  assert.ok(r.postes.some(p => p.id === "bar") && r.postes.every(p => p.at && p.name), "chaque poste a un nom et une place");
  C.setMax(athlete, "back_squat", 140, "2026-11-08"); assert.equal(S.roomFor(C, cycle, athlete, "w1s1").bar.kg, 112.5, "un nouveau max change la barre");
});

t("salle en image : charge bornée de 20 à 200 kg par 2,5, un fichier par charge", () => {
  assert.equal(S.barLoad(0), 20); assert.equal(S.barLoad(null), 20); assert.equal(S.barLoad(61), 60); assert.equal(S.barLoad(96.3), 97.5); assert.equal(S.barLoad(260), 200);
  assert.equal(S.layerFile("rack=97.5"), "rack-97_5.webp"); assert.equal(S.layerFile("sol=100"), "sol-100.webp"); assert.equal(S.layerFile("rower"), "rower.webp");
});

t("salle en image : la séance du jour est celle faite aujourd'hui, sinon la prochaine", () => {
  const cycle = makeSampleCycle("2026-11-02"), athlete = C.newAthlete();
  const first = S.roomSession(C, cycle, athlete, "2026-11-03"); assert.equal(first, "w1s1");
  athlete.logs[cycle.id] = C.newLog(); C.markDone(athlete.logs[cycle.id], "w1s1", "2026-11-03");
  assert.equal(S.roomSession(C, cycle, athlete, "2026-11-03"), "w1s1", "faite aujourd'hui : la Salle reste dessus, comme Mobilité");
  assert.equal(S.roomFor(C, cycle, athlete, "w1s1").done, true);
  assert.equal(S.roomSession(C, cycle, athlete, "2026-11-04"), "w1s2", "le lendemain : la suivante");
});

t("salle en image : chaque mouvement de la bibliothèque a un poste connu, la vidéo YouTube se lit dans les trois formes d'adresse", () => {
  const cycle = makeSampleCycle("2026-11-02");
  for(const id of Object.keys(cycle.movements).concat(Object.keys(cycle.lifts))){ const p = S.posteOf(id, (cycle.movements[id] || cycle.lifts[id]).name); assert.ok(p === null || S.ROOM[p], id + " → " + p); }
  assert.equal(S.videoId("https://www.youtube.com/watch?v=QmZAiBqPvZw&t=3s"), "QmZAiBqPvZw"); assert.equal(S.videoId("https://youtu.be/EqjGKsiIMCE"), "EqjGKsiIMCE");
  assert.equal(S.videoId("https://www.youtube.com/embed/EqjGKsiIMCE?rel=0"), "EqjGKsiIMCE"); assert.equal(S.videoId("https://example.com/v"), null); assert.equal(S.videoId(""), null);
});

t("salle en image : un point de l'image par poste, dans le cadre", () => {
  for(const k of Object.keys(S.ROOM)){ const at = S.ROOM[k].at; if(!at) continue; const p = S.project(at[0], at[1], at[2]); assert.ok(p[0] > 0 && p[0] < 100 && p[1] > 0 && p[1] < 100, k + " hors de l'image : " + p); }
});

console.log(failed ? `${failed} échec(s) sur ${n + failed}` : `${n} tests OK`);
process.exit(failed ? 1 : 0);
