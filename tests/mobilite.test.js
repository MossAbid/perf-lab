/* Tests Node du module Mobilité (mobilite.js) : données, durées, zones d'une séance, composition d'une routine, journal.
   Lancer :  node tests/mobilite.test.js                                                                            */
"use strict";
const assert = require("assert");
const path = require("path");
const M = require(path.join(__dirname, "..", "mobilite.js"));
const { makeSampleCycle } = require(path.join(__dirname, "fixtures", "cycle-sample.js"));

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };
const ids = steps => steps.map(p => p.id);

t("positions : identifiants uniques, champs complets, textes écrits", () => {
  assert.ok(M.POSITIONS.length >= 30);
  assert.equal(new Set(M.POSITIONS.map(p => p.id)).size, M.POSITIONS.length);
  M.POSITIONS.forEach(p => {
    assert.ok(/^[a-z_]+$/.test(p.id), p.id);
    assert.ok(p.name && p.setup.length > 15 && p.avoid.length > 10, p.id);
    assert.ok(p.cues.length === 3 && p.cues.every(c => c.length > 15 && /[.!?]$/.test(c)), p.id);
    assert.ok(p.zones.length && p.zones.every(z => M.ZONES[z]), p.id);
    assert.ok(M.KINDS[p.kind] && p.equip in M.EQUIP && ["avant", "apres", "tous"].includes(p.when), p.id);
    assert.ok((p.sides === 1 || p.sides === 2) && p.sec >= 30 && p.sec <= 120, p.id);
  });
});
t("positions : les 9 fiches de mobilité de la bibliothèque de la Salle gardent leur identifiant", () => {
  ["wall_slide", "thoracic_opener", "doorway_pec_stretch", "couch_stretch", "pigeon", "low_lunge_rotation", "deep_squat_hold", "ankle_knee_to_wall", "legs_up_breathing"]
    .forEach(id => assert.ok(M.get(id), id));
});
t("vidéos : identifiants YouTube valides et uniques ; toute position qui bouge en a une", () => {
  const v = M.POSITIONS.filter(p => p.video);
  v.forEach(p => assert.ok(/^[\w-]{11}$/.test(p.video.yt) && p.video.by, p.id));
  assert.equal(new Set(v.map(p => p.video.yt)).size, v.length);
  M.POSITIONS.filter(p => p.kind === "mobilisation" || p.kind === "automassage").forEach(p => assert.ok(p.video, p.id));
  assert.ok(!M.get("dead_hang").video && !M.get("crocodile_breathing").video);
});
t("zones : chacune a une position tenue (après) et le filtre couvre toutes les zones", () => {
  Object.keys(M.ZONES).forEach(z => assert.ok(M.POSITIONS.some(p => p.zones.includes(z) && p.when !== "avant"), z));
  const inAreas = Object.values(M.AREAS).flatMap(a => a.zones);
  assert.deepStrictEqual(Object.keys(M.ZONES).filter(z => !inAreas.includes(z)), []);
});
t("textes : aucun nom de marque ni d'application", () => {
  const all = JSON.stringify([M.POSITIONS, M.ROUTINES]).toLowerCase();
  ["gowod", "romwod", "pliability", "kinstretch"].forEach(w => assert.ok(!all.includes(w), w));
});
t("routines toutes faites : positions connues, sans doublon, entre 4 et 14 minutes, sens respecté", () => {
  assert.ok(M.ROUTINES.length >= 6);
  M.ROUTINES.forEach(r => {
    const steps = r.steps.map(M.get);
    assert.ok(steps.every(Boolean), r.id);
    assert.equal(new Set(r.steps).size, r.steps.length, r.id);
    const min = M.minutesOf(steps);
    assert.ok(min >= 4 && min <= 14, r.id + " : " + min + " min");
    if (r.when !== "tous") assert.ok(steps.every(p => p.when === "tous" || p.when === r.when), r.id);
  });
});
t("durée : un passage par côté, plus le temps de changement", () => {
  const p = M.get("couch_stretch");
  assert.equal(M.stepSec(p), 120);
  assert.equal(M.totalSec([p]), 120 + 2 * M.SWITCH);
  assert.equal(M.totalSec([p, M.get("frog")]), 120 + 2 * M.SWITCH + 60 + M.SWITCH);
});

/* ---- zones d'une séance ---- */
const cycle = makeSampleCycle();
const sess = cycle.weeks[0].sessions[0];   // back squat + wall ball
t("séance de back squat : quadriceps et hanches d'abord, pas l'échauffement", () => {
  const z = M.zonesForSession(sess, cycle).map(x => x.zone);
  assert.ok(z.slice(0, 2).includes("quadriceps") && z.slice(0, 2).includes("flechisseurs"), z.join());
  assert.ok(z.includes("chevilles"));
  assert.ok(!z.includes("pecs"), "les pompes de l'échauffement ne comptent pas");
});
t("zones d'une séance : tirage, poussée, course reconnus ; séance vide → rien", () => {
  const z = text => M.zonesForSession({ blocks: [{ kind: "metcon", text }] }).map(x => x.zone);
  assert.ok(z("21-15-9 tractions et burpees").includes("dorsaux") && z("21-15-9 tractions et burpees").includes("pecs"));
  assert.equal(z("5 × 400 m course")[0], "chevilles");
  assert.ok(z("Soulevé de terre 5 × 3").slice(0, 2).includes("ischios"));
  assert.ok(z("Snatch balance + overhead squat").slice(0, 2).includes("epaules"));
  assert.deepStrictEqual(M.zonesForSession(null), []);
  assert.deepStrictEqual(M.zonesForSession({ blocks: [{ kind: "metcon", text: "Repos" }] }), []);
});

/* ---- composition ---- */
t("routine composée : tient dans la durée, sans doublon, zones demandées servies dans l'ordre", () => {
  [5, 10, 15].forEach(minutes => {
    const s = M.buildRoutine({ zones: ["quadriceps", "flechisseurs", "chevilles"], minutes, when: "apres", seed: 3 });
    assert.ok(s.length >= 2, minutes + " min : " + s.length);
    assert.ok(M.totalSec(s) <= minutes * 60, minutes + " min : " + M.totalSec(s) + " s");
    assert.equal(new Set(ids(s)).size, s.length);
    assert.ok(s[0].zones.includes("quadriceps"));
    assert.ok(s.every(p => p.when !== "avant"));
  });
});
t("routine d'après-séance : finit par une respiration dès 8 minutes, pas en 5", () => {
  const long = M.buildRoutine({ zones: ["ischios"], minutes: 10, when: "apres" }), short = M.buildRoutine({ zones: ["ischios"], minutes: 5, when: "apres" });
  assert.equal(long[long.length - 1].kind, "respiration");
  assert.ok(long.slice(0, -1).every(p => p.kind !== "respiration"));
  assert.ok(short.every(p => p.kind !== "respiration"));
});
t("routine d'avant-séance : que des mobilisations, jamais de position réservée à l'après", () => {
  const s = M.buildRoutine({ zones: ["epaules", "thoracique", "chevilles"], minutes: 8, when: "avant" });
  assert.ok(s.length >= 3 && s.every(p => p.when !== "apres" && p.kind !== "respiration"));
});
t("routine composée : même graine → même routine ; le jour suivant, elle change", () => {
  const a = o => ids(M.buildRoutine(Object.assign({ zones: ["flechisseurs", "fessiers", "ischios"], minutes: 10 }, o)));
  assert.deepStrictEqual(a({ seed: 4 }), a({ seed: 4 }));
  assert.notDeepStrictEqual(a({ seed: 4 }), a({ seed: 5 }));
});
t("routine composée : matériel respecté, zones inconnues ignorées, sans zone → corps entier", () => {
  const s = M.buildRoutine({ zones: ["thoracique", "mollets", "dorsaux", "n'importe"], minutes: 12, when: "tous", have: ["mur"] });
  assert.ok(s.length && s.every(p => p.equip === "" || p.equip === "mur"));
  assert.ok(M.buildRoutine({ minutes: 10 }).length >= 3);
});

/* ---- parcours de protocole ---- */
const LIB = [{ id: "back_squat", name: "Back squat", zones: ["jambes"] }, { id: "pull_up", name: "Pull-up (traction)", zones: ["dos", "bras"] }, { id: "run", name: "Run (course)", zones: ["cardio"] },
  { id: "wall_ball", name: "Wall ball", zones: ["jambes"] }, { id: "inconnu", name: "Truc", zones: ["epaules"] }, { id: "pigeon", name: "Pigeon stretch", zones: ["mobilite", "jambes"] }];
const D = o => Object.assign({ moves: ["back_squat"], min: 10 }, o);
t("rubriques : routines rangées une seule fois, types connus", () => {
  const all = Object.values(M.RUBRICS).flatMap(r => [].concat(r.essentials || [], r.classics || [], r.ready));
  assert.equal(new Set(all).size, all.length);
  assert.deepStrictEqual(M.ROUTINES.map(r => r.id).filter(id => !all.includes(id)), []);
  assert.ok(Object.values(M.RUBRICS).every(r => r.kinds.every(k => M.KINDS_OF[k])));
});
t("mouvements → zones : par le nom, sinon par la zone de la fiche", () => {
  assert.ok(M.zonesForMoves([LIB[1]]).slice(0, 2).includes("dorsaux"));
  assert.ok(M.zonesForMoves([LIB[4]]).includes("epaules"));
  assert.deepStrictEqual(M.zonesForMoves([]), []);
});
t("séance du jour → mouvements : sans échauffement, sans mobilité, sans doublon ; séance absente → rien", () => {
  assert.deepStrictEqual(M.movesOfSession({ blocks: [{ kind: "warmup", moves: ["run"] }, { kind: "strength", lift: "back_squat" }, { kind: "metcon", moves: ["wall_ball", "back_squat", "absent"] }, { kind: "accessory", moves: ["pigeon"] }] }, LIB), ["back_squat", "wall_ball"]);
  assert.deepStrictEqual(M.movesOfSession(null, LIB), []);
});
t("protocole : la durée choisie est remplie sans jamais être dépassée, pour chaque rubrique, type, zone et équipement", () => {
  for (const r in M.RUBRICS) for (const k of M.RUBRICS[r].kinds) for (const { min } of M.TIMES) for (const a of Object.keys(M.AREAS)) for (const have of [undefined, []]) for (let seed = 0; seed < 4; seed++) {
    if (r === "activation" && a === "calme") continue;
    const s = M.buildProtocol(r, k, k === "zones" ? { zones: [a], min, have } : D({ min, have, focus: a }), LIB, seed), where = [r, k, min, a, have, seed].join(" ");
    assert.ok(s.length, where); assert.ok(M.totalSec(s) <= min * 60, where); assert.ok(M.totalSec(s) >= min * 60 * (min > 3 ? .8 : .5), where + " : " + M.totalSec(s));
    assert.equal(new Set(ids(s)).size, s.length, where);
  }
});
t("protocole : la durée et les mouvements changent la routine", () => {
  const b = o => ids(M.buildProtocol("recuperation", "crossfit", D(o), LIB, 2));
  assert.ok(b({ min: 3 }).length < b({ min: 10 }).length && b({ min: 10 }).length < b({ min: 15 }).length);
  assert.notDeepStrictEqual(b({}), b({ moves: ["pull_up"] }));
});
t("protocole : chaque équipement retiré disparaît, et chacun sert à quelque chose", () => {
  M.GEAR.forEach(([g]) => { const have = M.GEAR.map(x => x[0]).filter(x => x !== g);
    assert.ok(M.POSITIONS.some(p => p.equip === g || (p.alt || []).includes(g)), g + " ne sert à aucune position");
    for (let seed = 0; seed < 5; seed++) assert.ok(M.buildProtocol("quotidien", "zones", { zones: ["epaules", "dos"], min: 15, have }, LIB, seed).every(p => p.equip !== g || (p.alt || []).some(a => have.includes(a))), g);
  });
  const only = have => M.buildProtocol("activation", "zones", { zones: ["epaules"], min: 15, have }, LIB, 1).some(p => p.id === "band_pass_through");
  assert.ok(only(["elastique"]) && only(["baton"]) && !only([]), "tube ou élastique : l'un des deux suffit");
});
t("protocole : activation en mouvement et courte, récupération tenue ; le focus passe devant", () => {
  const part = (l, ks) => l.filter(p => ks.includes(p.kind)).length / l.length;
  for (let seed = 0; seed < 6; seed++) {
    const a = M.buildProtocol("activation", "crossfit", D(), LIB, seed), r = M.buildProtocol("recuperation", "crossfit", D(), LIB, seed);
    assert.ok(part(a, ["mobilisation"]) > .5 && a.every(p => p.sec <= 60 && p.when !== "apres"), "activation " + ids(a));
    assert.ok(part(r, ["etirement", "automassage", "respiration"]) > .7 && r.every(p => p.when !== "avant"), "récupération " + ids(r));
    assert.ok(M.buildProtocol("recuperation", "crossfit", D({ focus: "poignets" }), LIB, seed)[0].zones.includes("poignets"));
  }
  assert.equal(M.get("couch_stretch").sec, 60, "les données d'origine ne bougent pas");
});
t("recherche de positions : accents, faute de frappe, plusieurs mots, filtres", () => {
  const f = (q, o) => ids(M.searchPositions(q, o));
  assert.ok(f("epaule").includes("wall_slide") && f("coutch").includes("couch_stretch"));
  assert.deepStrictEqual(f("rouleau mollet"), ["calf_roll"]);
  assert.deepStrictEqual(f("zzzz"), []);
  assert.equal(f("").length, M.POSITIONS.length);
  assert.ok(M.searchPositions("", { equip: "aucun" }).every(p => !p.equip) && f("", { equip: "elastique" }).includes("band_pass_through"));
  assert.ok(M.searchPositions("", { area: "dos", kind: "etirement" }).every(p => p.kind === "etirement"));
});

/* ---- favoris et protocoles personnels ---- */
t("favoris : ajout, retrait, position inconnue refusée, journal gardé", () => {
  const s0 = { v: 1, log: [{ d: "2026-12-20", r: "dos", n: "Dos", min: 6 }] };   // données d'avant la v50
  let s = M.toggleFav(s0, "pigeon"); assert.deepStrictEqual(s.fav, ["pigeon"]); assert.equal(s.log.length, 1);
  assert.deepStrictEqual(M.toggleFav(s, "pas_la").fav, ["pigeon"]);
  assert.deepStrictEqual(M.toggleFav(s, "pigeon").fav, []); assert.equal(s0.fav, undefined, "l'objet d'origine ne change pas");
  s = M.addEntry(s, { d: "2026-12-23", r: "soir", n: "Avant de dormir", min: 7 }); assert.deepStrictEqual(s.fav, ["pigeon"], "terminer une routine garde les favoris");
});
t("protocoles : créer, modifier, supprimer ; données abîmées tolérées", () => {
  let r = M.saveProto(null, { name: "  Soir   calme ", steps: ["pigeon", "frog", "absent"] }, 1e12); const id = r.id;
  assert.deepStrictEqual(r.store.protos, [{ id, name: "Soir calme", steps: ["pigeon", "frog"] }]);
  r = M.saveProto(r.store, { id, name: "", steps: ["frog"] }); assert.deepStrictEqual(r.store.protos, [{ id, name: "Sans nom", steps: ["frog"] }]);
  assert.equal(M.saveProto(r.store, { name: "Vide", steps: [] }).id, null);
  assert.deepStrictEqual(M.removeProto(r.store, id).protos, []);
  const n = M.norm({ fav: "x", protos: [null, { id: "<b>", steps: ["frog"] }, { id: "ok", steps: ["frog"] }], log: null });
  assert.deepStrictEqual([n.fav, n.log, n.protos.map(p => p.id)], [[], [], ["ok"]]);
});

/* ---- images ---- */
t("photos des mouvements : fichiers présents, identifiants connus, liste du service worker identique", () => {
  const fs = require("fs"), root = path.join(__dirname, ".."), g = {}; new Function("window", fs.readFileSync(path.join(root, "mob-img.js"), "utf8"))(g);
  const V = g.MV_IMG, bib = fs.readFileSync(path.join(root, "salle/biblio.js"), "utf8"), sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  V.mvt.concat(V.positions).forEach(id => assert.ok(fs.existsSync(path.join(root, V.src(id))), id + " : photo absente"));
  V.mvt.forEach(id => assert.ok(bib.includes('["' + id + '"'), id + " inconnu de la bibliothèque"));
  V.positions.forEach(id => assert.ok(M.get(id), id + " inconnu de la Mobilité"));
  assert.equal(sw.match(/const MVT = "([^"]*)"/)[1], V.mvt.join(" "));
  assert.equal(V.src("pause_front_squat"), V.src("front_squat"));
  assert.equal(V.src("absent"), null);
  M.POSITIONS.forEach(p => assert.ok(V.src(p.id), p.id + " : position sans photo"));
  const size = V.mvt.reduce((a, id) => a + fs.statSync(path.join(root, V.src(id))).size, 0);
  assert.ok(size < 5e6, "photos trop lourdes pour l'installation hors ligne : " + size);
});
t("images : chaque emplacement a son fichier, et le service worker les connaît toutes", () => {
  const fs = require("fs"), root = path.join(__dirname, ".."), g = {}; new Function("window", fs.readFileSync(path.join(root, "mob-img.js"), "utf8"))(g);
  const I = g.MOB_IMG, leaf = o => Object.values(o).flatMap(v => typeof v === "string" ? [v] : leaf(v));
  const names = leaf([I.accueil, I.sport, I.carte, I.routine]).concat(M.POSITIONS.map(p => I.position(p.id))), sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  names.forEach(n => { assert.ok(fs.existsSync(path.join(root, I.dir, n + ".webp")), n + ".webp absent"); assert.ok(sw.includes(n.replace("positions/", "")), n + " hors du service worker"); });
  assert.ok(Object.values(I.zone).every(M.get));
  const size = names.reduce((a, n) => a + fs.statSync(path.join(root, I.dir, n + ".webp")).size, 0);
  assert.ok(size < 4e6, "images trop lourdes pour l'installation hors ligne : " + size);
});

/* ---- journal ---- */
t("journal : une entrée par routine terminée, bilan des 7 derniers jours", () => {
  let s = M.addEntry(null, { d: "2026-12-20", r: "hanches", n: "Hanches", min: 8 });
  s = M.addEntry(s, { d: "2026-12-23", r: "apres", n: "Après ta séance", min: 10 });
  s = M.addEntry(s, { d: "2026-12-23", r: "soir", n: "Avant de dormir", min: 7 });
  s = M.addEntry(s, { d: "2026-12-10", r: "dos", n: "Dos", min: 6 });
  assert.equal(s.v, 1); assert.equal(s.log.length, 4);
  assert.deepStrictEqual(M.weekSummary(s, "2026-12-23"), { count: 3, minutes: 25, days: 2 });
  assert.deepStrictEqual(M.weekSummary(null, "2026-12-23"), { count: 0, minutes: 0, days: 0 });
  assert.deepStrictEqual(M.weekSummary(M.addEntry({ log: "cassé" }, { d: "2026-12-23", r: "x", n: "X", min: 1 }), "2026-12-23").count, 1);
});

console.log(n + " tests OK");
