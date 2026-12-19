/* Tests Node de la bibliothèque de mouvements de la Salle (salle/biblio.js) : données et recherche.
   Lancer :  node tests/salle-biblio.test.mjs                                                     */
import assert from "node:assert";
import { LIB, ZONES, EQUIP, EQUIP_CHIPS, PARTIAL, get, search, describe } from "../salle/biblio.js";
import { MOTIONS } from "../salle/kin.js";

let n = 0, failed = 0;
const t = (name, fn) => { try { fn(); n++; console.log("  ✓ " + name); } catch (e) { failed++; console.error("  ✗ " + name + "\n    " + String(e.message).split("\n").slice(0, 6).join("\n    ")); } };
const ids = (q, f) => search(q, f).items.map(x => x.m.id);

t("données : identifiants uniques, zones, matériel et animations connus, variantes existantes", () => {
  assert.strictEqual(new Set(LIB.map(m => m.id)).size, LIB.length);
  LIB.forEach(m => {
    assert.ok(m.zones.length && m.zones.every(z => ZONES[z]), m.id + " : zone inconnue");
    assert.ok(m.equip.length && m.equip.every(e => EQUIP[e]), m.id + " : matériel inconnu");
    assert.ok(!m.motion || MOTIONS[m.motion], m.id + " : animation inconnue");
    [...m.easier, ...m.harder].forEach(x => assert.ok(get(x) && x !== m.id, m.id + " → " + x));
    assert.ok(describe(m).length > 3);
  });
  EQUIP_CHIPS.forEach(e => assert.ok(EQUIP[e])); Object.keys(PARTIAL).forEach(id => assert.ok(get(id).motion));
});
t("sans requête : toute la bibliothèque, les mouvements animés d'abord", () => {
  const r = search(""); assert.strictEqual(r.items.length, LIB.length); assert.ok(r.items[0].m.motion);
  const i = r.items.findIndex(x => !x.m.motion); assert.ok(r.items.slice(i).every(x => !x.m.motion));
});
t("noms français, anglais, abréviations", () => {
  assert.strictEqual(ids("traction")[0], "pull_up"); assert.strictEqual(ids("pull-up")[0], "pull_up");
  assert.deepStrictEqual(ids("t2b"), ["toes_to_bar"]); assert.deepStrictEqual(ids("hspu"), ["handstand_push_up"]);
  assert.deepStrictEqual(ids("ohs"), ["overhead_squat"]); assert.deepStrictEqual(ids("c2b"), ["chest_to_bar"]);
  assert.strictEqual(ids("arraché")[0], "snatch"); assert.strictEqual(ids("soulevé de terre")[0], "deadlift"); assert.strictEqual(ids("rameur")[0], "row");
});
t("fautes de frappe et accents", () => {
  assert.strictEqual(ids("tracton")[0], "pull_up"); assert.strictEqual(ids("sqat")[0], "back_squat");
  assert.strictEqual(ids("dedlift")[0], "deadlift"); assert.deepStrictEqual(ids("epaules"), ids("Épaules"));
});
t("zones, matériel, muscles : les mots se cumulent", () => {
  assert.ok(ids("épaules haltères").every(id => get(id).zones.includes("epaules") && get(id).equip.includes("halteres")));
  assert.deepStrictEqual(ids("jambes kettlebell").sort(), ["goblet_squat", "kettlebell_swing"]);
  assert.ok(ids("ischios").includes("band_leg_curl") && !ids("ischios").includes("air_squat"));
  assert.ok(!ids("épaule").slice(0, 5).some(id => /clean/.test(id)), "« épaule » ne doit pas remonter l'épaulé");
  assert.ok(ids("exercice pour le dos").length > 10);
});
t("« sans » : exclusion d'un matériel, « sans matériel » = poids du corps seul", () => {
  const r = ids("dos sans barre"); assert.ok(r.length > 5 && r.every(id => !get(id).equip.includes("barre") && get(id).zones.includes("dos")));
  assert.ok(r.includes("pull_up"), "la barre de traction n'est pas une barre olympique");
  assert.ok(ids("abdos sans matériel").every(id => get(id).equip.every(e => e === "pdc")));
  assert.ok(ids("barre de traction").every(id => get(id).equip.includes("rig")));
});
t("remplacer un mouvement : variantes plus accessibles d'abord, plus dures sur demande", () => {
  let r = search("remplacer les tractions"); assert.strictEqual(r.of.id, "pull_up"); assert.strictEqual(r.items[0].m.id, "ring_row"); assert.strictEqual(r.items[0].why, "plus accessible");
  r = search("plus dur que les pompes"); assert.strictEqual(r.of.id, "push_up"); assert.strictEqual(r.items[0].why, "plus dur");
  r = search("alternative au snatch sans barre"); assert.strictEqual(r.of.id, "snatch"); assert.ok(r.items.length && r.items.every(x => !x.m.equip.includes("barre")));
});
t("filtres de l'écran (zone, matériel, 3D) et requête inconnue", () => {
  assert.ok(ids("", { zone: "tronc", only3d: true }).every(id => get(id).zones.includes("tronc") && get(id).motion));
  assert.ok(ids("squat", { equip: "barre" }).every(id => get(id).equip.includes("barre")));
  assert.ok(search("xyzzy").empty); assert.ok(!search("dos xyzzy").empty, "un mot inconnu est ignoré");
});
console.log(failed ? `\n${failed} échec(s) sur ${n + failed}` : `\n${n} tests OK`); process.exit(failed ? 1 : 0);
