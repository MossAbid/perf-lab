/* ======================= PERF LAB — BIBLIOTHÈQUE DE MOUVEMENTS =======================
   Données et moteur de recherche de l'onglet « Mouvements » de la Salle. Aucun réseau : tout tourne
   sur l'appareil, hors ligne. Les fiches sont enrichies une fois pour toutes (zones, matériel, famille,
   muscles, abréviations, variantes plus accessibles ou plus dures) ; la recherche tolère les fautes de
   frappe et comprend « dos sans barre », « épaules haltères », « remplacer les tractions », « T2B ».
   Les identifiants sont ceux des fiches mouvement de la Programmation (cycle.movements) : une fiche
   existe → le résultat y renvoie. `motion` : animation 3D de salle/kin.js (absent = pas encore animé).
   Module pur (pas de DOM) : testé par tests/salle-biblio.test.mjs.
   ===================================================================================== */

export const ZONES = { jambes: "Jambes", dos: "Dos", epaules: "Épaules", pecs: "Pectoraux", bras: "Bras", tronc: "Tronc", cardio: "Cardio", mobilite: "Mobilité" };
export const EQUIP = { barre: "Barre", halteres: "Haltères", kb: "Kettlebell", rig: "Barre de traction", anneaux: "Anneaux", elastique: "Élastique", pdc: "Poids du corps", machine: "Machine",
  box: "Box", medball: "Med-ball", banc: "Banc", rouleau: "Rouleau" };
export const EQUIP_CHIPS = ["barre", "halteres", "kb", "rig", "anneaux", "elastique", "pdc", "machine"];
const FAMILY = { squat: "squat", charniere: "charnière", pousser: "poussée", tirer: "tirage", olympique: "haltérophilie", gainage: "gainage", porter: "porté", cardio: "cardio", mobilite: "mobilité", fente: "unilatéral" };

/* [id, nom, zones, matériel, famille, animation 3D, mots-clés (muscles, noms français, abréviations), plus accessibles, plus durs] */
const RAW = [
  /* ---- force ---- */
  ["back_squat", "Back squat", "jambes", "barre", "squat", "bsq", "squat barre nuque arriere quadriceps fessiers cuisses", "goblet_squat air_squat", "front_squat overhead_squat"],
  ["front_squat", "Front squat", "jambes tronc", "barre", "squat", "pfs", "squat avant devant quadriceps fessiers cuisses", "goblet_squat air_squat", "pause_front_squat overhead_squat"],
  ["pause_front_squat", "Pause front squat (front squat avec pause)", "jambes tronc", "barre", "squat", "pfs", "squat avant tempo quadriceps fessiers cuisses", "front_squat goblet_squat", "overhead_squat"],
  ["overhead_squat", "Overhead squat (squat bras tendus)", "jambes epaules tronc", "barre", "squat", "ohs", "ohs squat d'arrache quadriceps fessiers", "front_squat deep_squat_hold", "snatch_balance snatch"],
  ["deadlift", "Deadlift (soulevé de terre)", "jambes dos", "barre", "charniere", "pull", "sdt ischios fessiers lombaires chaine posterieure", "kettlebell_swing back_extension single_leg_glute_bridge", ""],
  ["bench_press", "Bench press (développé couché)", "pecs bras", "barre banc", "pousser", "", "dc triceps poitrine", "push_up incline_db_press", ""],
  ["strict_press", "Strict press (développé militaire)", "epaules bras", "barre", "pousser", "press", "overhead press deltoides triceps", "db_push_press", "push_press handstand_push_up"],
  ["push_press", "Push press", "epaules bras jambes", "barre", "pousser", "press", "developpe pousse deltoides triceps", "strict_press db_push_press", "handstand_push_up"],
  ["barbell_row", "Barbell row (rowing barre)", "dos bras", "barre", "tirer", "row", "bent over row dorsaux biceps trapezes", "ring_row one_arm_db_row chest_supported_row", "pull_up"],
  ["barbell_curl", "Barbell curl (curl barre)", "bras", "barre", "tirer", "curl", "biceps flexion", "", ""],
  /* ---- haltérophilie ---- */
  ["snatch", "Snatch (arraché)", "jambes dos epaules", "barre", "olympique", "pull", "arrache explosif", "power_snatch db_snatch snatch_pull", ""],
  ["power_snatch", "Power snatch", "jambes dos epaules", "barre", "olympique", "pull", "arrache puissance explosif", "db_snatch snatch_pull", "snatch"],
  ["clean_and_jerk", "Clean & jerk (épaulé-jeté)", "jambes dos epaules", "barre", "olympique", "pull", "epaule jete clean jerk explosif", "power_clean db_hang_clean", ""],
  ["power_clean", "Power clean", "jambes dos", "barre", "olympique", "pull", "epaule puissance explosif", "db_hang_clean kettlebell_swing", "clean_and_jerk"],
  ["snatch_pull", "Snatch pull (tirage d'arraché)", "jambes dos", "barre", "olympique", "pull", "tirage arrache trapezes ischios", "deadlift", "power_snatch snatch"],
  ["snatch_balance", "Snatch balance", "jambes epaules tronc", "barre", "olympique", "sbalance", "chute sous la barre arrache", "overhead_squat", "snatch"],
  /* ---- gymnastique ---- */
  ["pull_up", "Pull-up (traction)", "dos bras", "rig", "tirer", "pullup", "tractions pullup chin-up dorsaux biceps", "ring_row dead_hang", "chest_to_bar bar_muscle_up"],
  ["chest_to_bar", "Chest-to-bar pull-up", "dos bras", "rig", "tirer", "pullup", "c2b ctb traction poitrine barre dorsaux biceps", "pull_up ring_row", "bar_muscle_up"],
  ["bar_muscle_up", "Bar muscle-up", "dos bras epaules", "rig", "tirer", "", "bmu mu muscle up dorsaux triceps", "chest_to_bar pull_up", ""],
  ["toes_to_bar", "Toes-to-bar", "tronc", "rig", "gainage", "t2b", "t2b ttb pieds a la barre abdos releve de jambes", "hollow_hold dead_bug dead_hang", ""],
  ["handstand_push_up", "Handstand push-up", "epaules bras", "pdc", "pousser", "", "hspu pompe en equilibre poirier deltoides triceps", "push_up db_push_press strict_press", ""],
  ["push_up", "Push-up (pompe)", "pecs bras tronc", "pdc", "pousser", "pushup", "pompes pushup triceps poitrine", "", "bench_press handstand_push_up"],
  ["ring_row", "Ring row", "dos bras", "anneaux", "tirer", "ringrow", "rowing aux anneaux tirage horizontal dorsaux biceps", "", "pull_up barbell_row"],
  /* ---- moteur ---- */
  ["air_squat", "Air squat", "jambes", "pdc", "squat", "", "squat a vide quadriceps fessiers cuisses", "", "goblet_squat back_squat"],
  ["goblet_squat", "Goblet squat", "jambes tronc", "kb halteres", "squat", "", "squat gobelet quadriceps fessiers cuisses", "air_squat", "front_squat back_squat"],
  ["kettlebell_swing", "Kettlebell swing", "jambes dos", "kb", "charniere", "kbs", "kbs balance ischios fessiers hanches chaine posterieure", "single_leg_glute_bridge", "deadlift power_clean"],
  ["burpee", "Burpee", "cardio pecs jambes", "pdc", "cardio", "burpee", "burpees corps entier", "", ""],
  ["box_step_over", "Box step-over (step-over de box)", "jambes cardio", "box halteres", "fente", "", "enjambement de box quadriceps fessiers", "step_up", ""],
  ["step_up", "Step-up", "jambes", "box", "fente", "", "montee sur box quadriceps fessiers", "air_squat", "box_step_over reverse_lunge"],
  ["db_hang_clean", "Dumbbell hang clean (épaulé haltères suspendu)", "jambes dos epaules", "halteres", "olympique", "", "epaule halteres explosif", "kettlebell_swing", "power_clean"],
  ["db_push_press", "Dumbbell push press (push press haltères)", "epaules bras", "halteres", "pousser", "", "developpe pousse halteres deltoides triceps", "", "push_press strict_press"],
  ["db_snatch", "Dumbbell snatch (arraché haltère)", "jambes dos epaules", "halteres", "olympique", "", "arrache haltere un bras explosif", "kettlebell_swing", "power_snatch snatch"],
  ["thruster", "Dumbbell thruster (thruster haltères)", "jambes epaules cardio", "halteres", "squat", "", "squat developpe quadriceps deltoides", "goblet_squat db_push_press", ""],
  ["wall_ball", "Wall ball", "jambes epaules cardio", "medball", "squat", "wallball", "wall balls lancer de balle au mur quadriceps", "air_squat thruster", ""],
  ["row", "Row (rameur)", "cardio dos jambes", "machine", "cardio", "", "rowing ergometre concept2 aviron", "", ""],
  ["run", "Run (course)", "cardio jambes", "pdc", "cardio", "", "running courir footing sprint", "", ""],
  ["ski_erg", "Ski erg", "cardio dos bras", "machine", "cardio", "", "skierg ski ergometre concept2 dorsaux triceps", "", ""],
  ["bike_erg", "Bike erg", "cardio jambes", "machine", "cardio", "", "bikeerg velo assault bike ergometre quadriceps", "", ""],
  /* ---- accessoires, gainage ---- */
  ["hollow_hold", "Hollow hold", "tronc", "pdc", "gainage", "hollow", "gainage creux banane abdos", "dead_bug plank", "toes_to_bar"],
  ["plank", "Plank (planche)", "tronc", "pdc", "gainage", "plank", "gainage ventral abdos", "dead_bug", "hollow_hold side_plank"],
  ["side_plank", "Side plank (planche latérale)", "tronc", "pdc", "gainage", "", "gainage lateral obliques", "plank", ""],
  ["dead_bug", "Dead bug", "tronc", "pdc", "gainage", "", "gainage allonge abdos profonds", "", "hollow_hold plank"],
  ["dead_hang", "Dead hang (suspension passive)", "dos bras epaules", "rig", "tirer", "hang", "suspendu grip prise avant-bras decompression", "", "pull_up"],
  ["farmer_hold", "Farmer hold", "bras tronc", "halteres kb", "porter", "", "farmer carry marche du fermier grip prise avant-bras trapezes", "", ""],
  ["back_extension", "Back extension (extension lombaire)", "dos jambes", "banc", "charniere", "", "lombaires ischios fessiers chaine posterieure ghd", "single_leg_glute_bridge", "deadlift"],
  ["single_leg_glute_bridge", "Single-leg glute bridge (pont fessier unilatéral)", "jambes", "pdc", "charniere", "", "hip thrust fessiers ischios", "", "back_extension kettlebell_swing"],
  ["reverse_lunge", "Dumbbell reverse lunge (fente arrière haltères)", "jambes", "halteres", "fente", "", "fentes quadriceps fessiers", "step_up air_squat", ""],
  ["band_leg_curl", "Band leg curl (leg curl à l'élastique)", "jambes", "elastique", "charniere", "", "ischios flexion de jambe", "", ""],
  ["chest_supported_row", "Chest-supported dumbbell row (rowing poitrine appuyée)", "dos bras", "halteres banc", "tirer", "", "tirage horizontal dorsaux biceps trapezes", "", "barbell_row"],
  ["one_arm_db_row", "One-arm dumbbell row (rowing haltère un bras)", "dos bras", "halteres banc", "tirer", "", "tirage horizontal unilateral dorsaux biceps", "", "barbell_row pull_up"],
  ["incline_db_press", "Incline dumbbell press (développé incliné haltères)", "pecs epaules bras", "halteres banc", "pousser", "", "poitrine haut des pectoraux triceps", "push_up", "bench_press"],
  ["reverse_fly", "Dumbbell reverse fly (oiseau haltères)", "epaules dos", "halteres", "tirer", "", "deltoide posterieur arriere d'epaule omoplates", "band_pull_apart", ""],
  ["face_pull", "Band face pull (face pull à l'élastique)", "epaules dos", "elastique", "tirer", "", "deltoide posterieur coiffe des rotateurs omoplates", "band_pull_apart", ""],
  ["band_pull_apart", "Band pull-apart", "epaules dos", "elastique", "tirer", "", "ecarte elastique deltoide posterieur omoplates", "", "face_pull reverse_fly"],
  ["band_external_rotation", "Band external rotation (rotation externe à l'élastique)", "epaules", "elastique", "tirer", "", "coiffe des rotateurs prehab", "", ""],
  /* ---- mobilité ---- */
  ["wall_slide", "Wall slide", "mobilite epaules", "pdc", "mobilite", "", "glisse au mur omoplates thoracique", "", ""],
  ["thoracic_opener", "Foam roller thoracic opener (ouverture thoracique)", "mobilite dos", "rouleau", "mobilite", "", "cage thoracique colonne extension", "", ""],
  ["doorway_pec_stretch", "Doorway pec stretch (étirement des pectoraux)", "mobilite pecs", "pdc", "mobilite", "", "poitrine epaules ouverture", "", ""],
  ["couch_stretch", "Couch stretch", "mobilite jambes", "pdc", "mobilite", "", "etirement quadriceps psoas flechisseurs de hanche", "", ""],
  ["pigeon", "Pigeon stretch (pigeon)", "mobilite jambes", "pdc", "mobilite", "", "etirement fessiers hanches piriforme", "", ""],
  ["low_lunge_rotation", "Low lunge with rotation (fente basse avec rotation)", "mobilite jambes dos", "pdc", "mobilite", "", "hanches thoracique world's greatest stretch", "", ""],
  ["deep_squat_hold", "Deep squat hold (squat profond tenu)", "mobilite jambes", "pdc", "mobilite", "", "hanches chevilles position basse", "", ""],
  ["ankle_knee_to_wall", "Knee-to-wall ankle drill (genou vers le mur)", "mobilite jambes", "pdc", "mobilite", "", "cheville dorsiflexion mollets", "", ""],
  ["legs_up_breathing", "Legs-up breathing (respiration jambes sur une box)", "mobilite", "box", "mobilite", "", "retour au calme diaphragme relaxation", "", ""]
];

export const plain = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, " ");
const words = s => plain(s).split(/[^a-z0-9]+/).filter(Boolean);
const list = s => s ? s.split(" ") : [];
export const LIB = RAW.map(([id, name, z, eq, fam, motion, kw, easier, harder]) => {
  const zones = list(z), equip = list(eq);
  return { id, name, zones, equip, fam, motion: motion || null, easier: list(easier), harder: list(harder),
    tags: new Set([...zones.map(x => "z:" + x), ...equip.map(x => "e:" + x), "f:" + fam]),
    nw: words(name), kw: words(kw), abbr: words(name).length > 1 ? [words(name.replace(/\(.*$/, "")).map(w => w[0]).join("")] : [] };
});
const BY_ID = new Map(LIB.map(m => [m.id, m]));
export const get = id => BY_ID.get(id) || null;
/* « Jambes · Barre » : la ligne sous le nom */
export const describe = m => m.zones.filter(z => z !== "mobilite" || m.zones.length === 1).slice(0, 2).map(z => ZONES[z]).concat(m.equip.slice(0, 2).map(e => EQUIP[e])).join(" · ");
export const PARTIAL = { snatch: "tirage d'arraché", power_snatch: "tirage d'arraché", clean_and_jerk: "tirage d'épaulé", power_clean: "tirage d'épaulé" };

/* ---------- vocabulaire : un mot de la requête → une ou plusieurs étiquettes ---------- */
const CONCEPTS = {};
const concept = (ws, tags) => words(ws).forEach(w => { CONCEPTS[w] = (CONCEPTS[w] || []).concat(tags); });
concept("jambes jambe cuisses legs", ["z:jambes"]); concept("dos dorsal back", ["z:dos"]);
concept("epaules epaule shoulders shoulder", ["z:epaules"]); concept("pecs pectoraux pectoral chest", ["z:pecs"]);
concept("bras arms", ["z:bras"]); concept("tronc abdominaux core sangle ceinture", ["z:tronc"]);
concept("cardio moteur endurance souffle conditioning", ["z:cardio"]);
concept("mobilite etirement etirements stretching souplesse assouplissement", ["z:mobilite"]);
concept("hautducorps", ["z:dos", "z:epaules", "z:pecs", "z:bras"]);
concept("barbell", ["e:barre"]); concept("barre", ["e:barre"]);
concept("halteres haltere dumbbell dumbbells db", ["e:halteres"]); concept("kettlebell kettlebells kb", ["e:kb"]);
concept("rig", ["e:rig"]); concept("anneaux anneau rings", ["e:anneaux"]); concept("elastique elastiques bande band", ["e:elastique"]);
concept("pdc bodyweight", ["e:pdc"]); concept("machine machines ergo ergometre", ["e:machine"]);
concept("box caisse", ["e:box"]); concept("medball ballon", ["e:medball"]); concept("banc", ["e:banc"]); concept("rouleau roller", ["e:rouleau"]);
concept("tirer tirage tirages", ["f:tirer"]); concept("pousser poussee pousse developpe", ["f:pousser"]);
concept("charniere hinge", ["f:charniere"]); concept("haltero halterophilie weightlifting olympique", ["f:olympique"]);
concept("gainage", ["f:gainage"]); concept("porter porte carry", ["f:porter"]); concept("unilateral unilaterale", ["f:fente"]);
const PHRASES = [[/\bbarres? (de traction|fixe)s?\b/g, "rig"], [/\b(au |a )?poids d[eu] corps\b/g, "pdc"], [/\bbas du corps\b/g, "jambes"], [/\bhaut du corps\b/g, "hautducorps"],
  [/\b(sans|aucun) (materiel|equipement|matos|rien)\b/g, "pdc__seul"], [/\bmed[- ]ball\b/g, "medball"], [/\bfoam roller\b/g, "rouleau"], [/\bpas d[e ]\s*/g, "sans "], [/\b(without|no)\b/g, "sans"]];
const STOP = new Set(words("le la les un une des de du d l pour avec au aux a en et ou je j ai veux voudrais cherche chercher trouve exercice exercices mouvement mouvements mon ma mes me muscler travailler renforcer faire quoi quel quels quelle comme sur qui que qu est ce the for of to my un peu tres bien plus moins dans par"));
const ALT = /\b(remplac\w*|alternativ\w*|a la place|au lieu|substitu\w*|variantes?|equivalent\w*|plus (facile|simple|accessible|dure?|difficile)s?|scal\w+|adapt\w*|progressions?|regressions?)\b/g;
const HARDER = /\bplus (dure?|difficile)s?\b|\bprogressions?\b/;

function lev(a, b, max) {   // distance d'édition, abandon dès qu'elle dépasse max
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (cur[j] < best) best = cur[j]; }
    if (best > max) return max + 1; prev = cur;
  }
  return prev[b.length];
}
const tol = t => t.length >= 7 ? 2 : t.length >= 4 ? 1 : 0;
const close = (t, w) => { const k = tol(t); return k > 0 && w.length >= 4 && lev(t, w, k) <= k; };
/* à quel point le mot `t` désigne-t-il ce mot du mouvement : 3 exact, 2 début, 1 proche, 0 non */
const hit = (t, w) => t === w ? 3 : (t.length >= 3 && w.startsWith(t)) || (t.length >= 4 && w.length >= 4 && t.startsWith(w) && t.length - w.length <= 2) ? 2 : close(t, w) ? 1 : 0;
const best = (t, ws) => { let b = 0; for (const w of ws) { const x = hit(t, w); if (x > b) b = x; if (b === 3) break; } return b; };
const CKEYS = Object.keys(CONCEPTS);
function conceptOf(t) {   // exact, sinon pluriel ou faute de frappe (« epaulles », « halteres »)
  if (CONCEPTS[t]) return CONCEPTS[t];
  const k = CKEYS.find(c => c.length >= 4 && t.length >= 4 && (close(t, c) || (c.startsWith(t) && c.length - t.length <= 2)));
  return k ? CONCEPTS[k] : null;
}
const hasAny = (m, tags) => tags.some(x => m.tags.has(x));
/* score d'un mot contre un mouvement (0 = ne le désigne pas) */
function score(t, m, tags) {
  let s = 0;
  if (m.abbr.includes(t)) s = 14;
  const n = best(t, m.nw); if (n) s = Math.max(s, [0, 5, 9, 12][n]);
  const k = best(t, m.kw); if (k) s = Math.max(s, [0, 4, 6, 8][k]);
  /* un mot du vocabulaire (« dos », « haltères », « tirage ») pèse plus que le hasard d'un nom : « épaule » ne doit pas remonter l'épaulé */
  if (tags && hasAny(m, tags)) s = Math.max(s, tags.includes("z:" + m.zones[0]) ? 13 : tags[0][0] === "z" ? 7 : 10);
  return s;
}
const byName = (a, b) => (b.motion ? 1 : 0) - (a.motion ? 1 : 0) || a.name.localeCompare(b.name, "fr");

function parse(q) {
  let s = plain(q); const alt = ALT.test(s); ALT.lastIndex = 0; const harder = HARDER.test(s);
  s = s.replace(ALT, " "); PHRASES.forEach(([re, to]) => { s = s.replace(re, " " + to + " "); });
  const toks = s.split(/[^a-z0-9_]+/).filter(Boolean), want = [], not = []; let bare = false, neg = false;
  for (const t of toks) {
    if (t === "pdc__seul") { bare = true; neg = false; continue; }
    if (t === "sans") { neg = true; continue; }
    if (STOP.has(t)) continue;
    (neg ? not : want).push(t); neg = false;
  }
  return { want, not, bare, alt, harder };
}

/* recherche : { items: [{ m, why }], of, loose, empty }
   - of : le mouvement à remplacer (« remplacer les tractions ») ; why : « plus accessible », « plus dur », « même famille »
   - loose : aucun mouvement ne répond à tous les mots, on montre les plus proches */
export function search(q, f) {
  f = f || {};
  const { want, not, bare, alt, harder } = parse(q);
  let pool = LIB.filter(m => (!f.zone || m.zones.includes(f.zone)) && (!f.equip || m.equip.includes(f.equip)) && (!f.only3d || m.motion)
    && (!bare || m.equip.every(e => e === "pdc")));
  for (const t of not) { const tags = conceptOf(t); pool = pool.filter(m => tags ? !hasAny(m, tags) : !best(t, m.nw)); }
  if (!want.length) return { items: pool.slice().sort(byName).map(m => ({ m })), filtered: !!(not.length || bare), empty: !pool.length };

  const terms = want.map(t => ({ t, tags: conceptOf(t) })).filter(x => LIB.some(m => score(x.t, m, x.tags)));   // un mot inconnu de toute la bibliothèque est ignoré
  if (!terms.length) return { items: [], empty: true };
  if (alt) {
    /* la cible se cherche par son nom dans toute la bibliothèque, les remplaçants dans le périmètre filtré */
    const named = terms.filter(x => LIB.some(m => m.abbr.includes(x.t) || best(x.t, m.nw) || best(x.t, m.kw) >= 2));
    const rank = LIB.map(m => ({ m, s: named.reduce((a, x) => a + score(x.t, m, null), 0), n: named.filter(x => score(x.t, m, null)).length }))
      .filter(r => r.n).sort((a, b) => b.n - a.n || b.s - a.s || a.m.nw.length - b.m.nw.length);
    const of = rank.length ? rank[0].m : null;
    if (of) {
      const ok = new Set(pool.map(m => m.id)), seen = new Set([of.id]), items = [];
      const push = (ids, why) => ids.forEach(id => { const m = get(id); if (m && ok.has(id) && !seen.has(id)) { seen.add(id); items.push({ m, why }); } });
      const a = () => push(of.easier, "plus accessible"), b = () => push(of.harder, "plus dur");
      if (harder) { b(); a(); } else { a(); b(); }
      push(pool.filter(m => m.fam === of.fam && m.zones[0] === of.zones[0]).sort(byName).map(m => m.id), "même famille");
      return { items: items.slice(0, 8), of, empty: !items.length };
    }
  }
  const scored = pool.map(m => { let s = 0, n = 0; for (const x of terms) { const v = score(x.t, m, x.tags); if (v) { s += v; n++; } } return { m, s, n }; }).filter(r => r.n);
  const all = scored.filter(r => r.n === terms.length), use = all.length ? all : scored;
  use.sort((a, b) => b.n - a.n || b.s - a.s || a.m.nw.length - b.m.nw.length || byName(a.m, b.m));
  return { items: use.slice(0, all.length ? 40 : 8).map(r => ({ m: r.m })), loose: !all.length && use.length > 0, empty: !use.length };
}
export const familyName = m => FAMILY[m.fam] || m.fam;
