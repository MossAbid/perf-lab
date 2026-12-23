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
