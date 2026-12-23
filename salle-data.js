/* ======================= PERF LAB — SALLE : DONNÉES =======================
   Logique pure du mode « Salle » (testée en Node : tests/salle-data.test.js) :
   - thermostat de récupération : zones, charges, séries, RPE cible (exemples seulement : un exercice
     `fixed`, celui de la Programmation, garde toujours ses charges et ses séries écrites) ;
   - correspondance exercice → mouvement 3D (nom d'abord, clé d'animation ensuite, repli « idle ») ;
   - séances de la Programmation → séries exactes, une par ligne de l'échelle (72,5 → 85 → 4 × 95) ;
   - blob `salle` par profil : score de récupération par jour (anciennes séances de la Salle conservées) ;
   - bol kintsugi : un segment par séance prévue sur 5 semaines, calculé depuis l'historique réel.
   PLSalleStore (en bas) : stockage local par profil + synchronisation Supabase (table `state`,
   clé `salle`) pour le compte de la Programmation.
   ========================================================================== */
(function (root) {
  "use strict";

  /* ---------- thermostat ---------- */
  const ZONES = {
    rouge: { name: "Récupération basse", f: .8, rpe: -2, sets: -1, tempo: .85, text: "Charges à 80 %, une série en moins par exercice, tempo plus calme. Une séance de mobilité reste une bonne option." },
    jaune: { name: "Charge modulée", f: .9, rpe: -1, sets: 0, tempo: .95, text: "Charges à 90 %, cible RPE abaissée d'un point." },
    vert: { name: "Pleine charge", f: 1, rpe: 0, sets: 0, tempo: 1, text: "Tout est au vert. La séance reste telle que programmée." }
  };
  const zoneKey = v => v >= 67 ? "vert" : v >= 34 ? "jaune" : "rouge";
  /* Programmation : le score n'ajuste jamais les charges (max × %), il suggère seulement */
  const CF_TIP = {
    rouge: "Récupération basse : les charges restent celles du programme. Envisage la version INT du metcon et saute l'accessoire si besoin.",
    jaune: "Récupération moyenne : charges du programme, garde de la marge sur les dernières séries.",
    vert: "Bonne récupération : séance telle que programmée."
  };
  const cfTip = v => CF_TIP[zoneKey(v)];
  const adj = (ready, override) => override ? ZONES.vert : ZONES[zoneKey(ready)];
  const round25 = x => Math.round(x / 2.5) * 2.5;
  const zoneOf = (ex, z) => ex.fixed ? ZONES.vert : z;
  const setsFor = (ex, z) => ex.series ? ex.series.length : Math.max(ex.sets > 1 ? 2 : 1, ex.sets + zoneOf(ex, z).sets);
  const loadFor = (ex, z) => ex.kg ? (ex.fixed ? ex.kg : Math.max(20, round25(ex.kg * z.f))) : null;
  const plateFor = (ex, z) => { if (!ex.plate) return null; const w = ex.plate * zoneOf(ex, z).f; return [10, 15, 20, 25].reduce((b, p) => Math.abs(p - w) < Math.abs(b - w) ? p : b, 10); };
  const rpeFor = (ex, z) => Math.max(5, (ex.rpe || 8) + zoneOf(ex, z).rpe);
  /* séries une à une : { reps, kg, pct } (l'échelle écrite pour la Programmation, sinon n séries identiques) */
  const seriesFor = (ex, z) => ex.series ? ex.series.map(x => ({ ...x }))
    : Array.from({ length: setsFor(ex, z) }, () => ({ reps: ex.reps, kg: loadFor(ex, z), pct: null }));
  /* « 2 min », « 90 s », « 2-3 min », « 1 min 30 » → secondes (premier nombre), sinon null */
  function restSeconds(txt) {
    const t = String(txt || "").toLowerCase().replace(",", "."), m = t.match(/(\d+(?:\.\d+)?)\s*(?:-\s*\d+(?:\.\d+)?\s*)?(min|mn|'|s|sec)?(?:\s*(\d+)\s*(?:s|sec)?)?/);
    if (!m) return null; const n = +m[1], u = m[2] || (/min/.test(t) ? "min" : "s");
    const sec = /^(min|mn|')$/.test(u) ? n * 60 + (+m[3] || 0) : n;
    return sec > 0 && sec <= 900 ? Math.round(sec) : null;
  }

  /* ---------- exercice → mouvement 3D ---------- */
  const plain = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const BY_NAME = [
    [/snatch balance/, "sbalance"], [/overhead squat|\bohs\b/, "ohs"], [/front squat/, "pfs"], [/back squat|\bsquat barre/, "bsq"],
    [/snatch pull|tirage (snatch|d'arrache)|tirage arrache|deadlift|souleve de terre|\brdl\b/, "pull"],
    [/toes[- ]to[- ]bar|\bt2b\b|hanging leg raise|releve de jambes suspendu/, "t2b"],
    [/dead hang|scapula pull|suspension/, "hang"], [/traction|pull[- ]?up|chin[- ]over|c2b/, "pullup"],
    [/hollow/, "hollow"], [/planche|plank/, "plank"],
    [/developpe militaire|strict press|z-press|overhead press|push press/, "press"],
    [/rowing barre|bent[- ]over row|barbell row/, "row"], [/curl barre|barbell curl/, "curl"],
    [/ring rows?\b/, "ringrow"], [/kettlebell swing|\bkbs\b/, "kbs"], [/wall ?balls?\b/, "wallball"], [/^burpees?(?! broad)\b/, "burpee"],
    [/^(push[- ]?ups?|pompes?)\b/, "pushup"]   // en tête du nom : ni handstand push-up, ni scapula push-up
  ];
  /* accessoires sans barre ni rig : l'athlète reste au repos plutôt que de mimer un mouvement faux */
  const NO_3D = /elastique|band|med-?ball|wall ?ball|sled|footing|course|corde|pompe|push-?up|dead bug|bridge|step-?up|fente|wall sit|side plank|shoulder taps|rameur|skierg|burpee|carry|twist|pallof|abduction|cars\b|circles|rotation|dips?\b|bench|couche|rollout|crunch|clean/;
  const BY_ANIM = { pullup: "pullup", explo: "pullup", hang: "hang", press: "press", row: "row", curl: "curl", raise: "t2b", hold: "plank" };
  function motionFor(name, anim) {
    const n = plain(name);
    for (const [re, m] of BY_NAME) if (re.test(n)) return m;
    if (NO_3D.test(n)) return "idle";
    return BY_ANIM[anim] || "idle";
  }
  const LIFT_MOTION = { back_squat: "bsq", front_squat: "pfs", overhead_squat: "ohs", snatch: "pull", clean: "pull", clean_and_jerk: "pull", deadlift: "pull", strict_press: "press", push_press: "press", snatch_balance: "sbalance",
    push_up: "pushup", ring_row: "ringrow", kettlebell_swing: "kbs", wall_ball: "wallball", burpee: "burpee" };

  /* ---------- exemples du prototype ---------- */
  const DEMO = [
    { id: "demo:haut", name: "Upper body (haut du corps)", demo: true, sessions: [{ id: "s", name: "Upper body (haut du corps)", ex: [
      { id: "traction", name: "Strict pull-ups (tractions strictes)", sets: 4, reps: "6", rpe: 8, motion: "pullup" }, { id: "militaire", name: "Strict press (développé militaire)", sets: 4, reps: "5", kg: 45, rpe: 8, motion: "press" },
      { id: "rowing", name: "Barbell row (rowing barre)", sets: 4, reps: "8", kg: 60, rpe: 8, motion: "row" }, { id: "curl", name: "Barbell curl (curl barre)", sets: 3, reps: "10", kg: 30, rpe: 8, motion: "curl" }] }] },
    { id: "demo:gainage", name: "Core (gainage)", demo: true, sessions: [{ id: "s", name: "Core (gainage)", ex: [
      { id: "t2b", name: "Toes to bar", sets: 4, reps: "8", rpe: 8, motion: "t2b" }, { id: "hollow", name: "Hollow hold", sets: 4, reps: "30 s", rpe: 7, motion: "hollow" },
      { id: "planche", name: "Weighted plank (planche lestée)", sets: 3, reps: "40 s", rpe: 7, plate: 20, motion: "plank" }] }] },
    { id: "demo:pre", name: "Pre-lifting (pré-haltéro)", demo: true, sessions: [{ id: "s", name: "Pre-lifting (pré-haltéro)", ex: [
      { id: "sbalance", name: "Snatch balance", sets: 4, reps: "3", kg: 50, rpe: 7, motion: "sbalance" }, { id: "ohs", name: "Overhead squat", sets: 4, reps: "4", kg: 45, rpe: 7, motion: "ohs" },
      { id: "pfs", name: "Pause front squat", sets: 4, reps: "3", kg: 80, rpe: 8, motion: "pfs" }, { id: "tirage", name: "Snatch pull (tirage d'arraché)", sets: 4, reps: "3", kg: 65, rpe: 8, motion: "pull" }] }] }
  ];

  /* ---------- sources de séances ---------- */
  const title = s => ((s.t || "") + ((s.t || "").endsWith("-") ? "" : " ") + (s.t2 || "")).trim();
  const cap = s => { s = String(s || ""); return s && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s; };
  /* dernière charge notée pour un exercice (semaine courante, sinon la plus récente) */
  function lastLoad(progress, wk, sid, k) {
    progress = progress || {};
    const weeks = Object.keys(progress || {}).filter(x => /^w\d+$/.test(x)).sort((a, b) => +b.slice(1) - +a.slice(1));
    const order = ["w" + wk].concat(weeks.filter(x => x !== "w" + wk));
    for (const w of order) {
      const l = (((progress[w] || {})[sid] || {})[k] || {}).load;
      if (Array.isArray(l)) for (let i = l.length - 1; i >= 0; i--) { const n = parseFloat(String(l[i]).replace(",", ".")); if (isFinite(n) && n > 0) return n; }
    }
    return null;
  }
  /* programmes des bibliothèques du profil → sources de la Salle */
  function librarySources(programs, progress, weekOf) {
    return (programs || []).map(p => ({
      id: "lib:" + p.id, name: cap(((p.title || "") + " " + (p.title2 || "")).trim()) || p.id,
      sessions: (p.sessions || []).map(s => ({
        id: s.id, name: cap(title(s)) || s.id,
        ex: (s.blocks || []).flatMap(b => (b.ex || []).map(e => ({
          id: e.k, name: e.name, sets: +e.sets || 3, reps: String(e.reps || "").split(" - ")[0], rpe: 8, motion: motionFor(e.name, e.anim),
          kg: e.load ? lastLoad((progress || {})[p.id], weekOf ? weekOf(p.id) : 1, s.id, e.k) : null, free: !!e.load
        })))
      })).filter(s => s.ex.length)
    })).filter(p => p.sessions.length);
  }
  /* bloc de force de la Programmation → exercice de la Salle, séries exactes (une par répétition de ligne) */
  function strengthEx(C, cycle, athlete, b, i) {
    const lines = C.strengthLines(cycle, (athlete && athlete.maxes) || {}, b), name = ((cycle.lifts || {})[b.lift] || {}).name || b.title;
    const series = [];
    lines.forEach(l => { const n = Math.max(1, Math.min(20, parseInt(l.sets, 10) || 1)); for (let k = 0; k < n; k++) series.push({ reps: String(l.reps || ""), kg: l.kg == null ? null : l.kg, pct: l.pct == null ? null : String(l.pct) }); });
    if (!series.length) series.push({ reps: "", kg: null, pct: null });
    const top = series.reduce((a, x) => (x.kg || 0) >= (a.kg || 0) ? x : a, series[0]);
    return { id: "b" + i, name, sets: series.length, reps: top.reps, kg: top.kg, series, rest: b.rest || "", rpe: 8,
      motion: LIFT_MOTION[b.lift] || motionFor(name), free: top.kg == null, fixed: true, lift: b.lift };
  }
  const ladder = ex => {   // « 1×5 72,5 · 1×3 85 · 4×3 95 kg » : lignes regroupées pour le tableau
    const g = []; ex.series.forEach(x => { const l = g[g.length - 1]; if (l && l.reps === x.reps && l.kg === x.kg) l.n++; else g.push({ n: 1, reps: x.reps, kg: x.kg }); });
    return g.map(l => l.n + "×" + l.reps + (l.kg ? " " + String(l.kg).replace(".", ",") : "")).join(" · ") + (g.some(l => l.kg) ? " kg" : "");
  };
  function sessionSource(C, cycle, athlete, s, weekIndex) {
    const ex = [], board = [];
    (s.blocks || []).forEach((b, i) => {
      if (b.kind === "strength" && b.lift) { const e = strengthEx(C, cycle, athlete, b, i); ex.push(e); board.push({ t: e.name, s: ladder(e).slice(0, 44), ex: e.id }); }
      else board.push({ t: b.title || b.kind, s: b.minutes ? b.minutes + " min" : "" });
    });
    return { id: s.id, name: s.title, ex, board, week: weekIndex + 1 };
  }
  /* prochaine séance de la Programmation → source « Du jour » (blocs de force animés, le reste sur le tableau) */
  function cycleSource(C, cycle, athlete, todayISO) {
    if (!C || !cycle) return null;
    let v; const log = (athlete && athlete.logs && athlete.logs[cycle.id]) || C.newLog();
    try { v = C.weekView(cycle, log, todayISO); } catch (e) { return null; }
    if (!v.nextId) return null;
    const s = v.week.sessions.find(x => x.id === v.nextId); if (!s) return null;
    return { id: "cycle", name: "Du jour", cycle: true, sessions: [sessionSource(C, cycle, athlete, s, v.weekIndex)] };
  }
  /* fiche mouvement → démo (sans charge écrite : barre à 40 kg pour les mouvements à la barre) ; null sans animation */
  function moveSource(cycle, id) {
    const mv = ((cycle && cycle.movements) || {})[id]; if (!mv) return null;
    const motion = LIFT_MOTION[id] || motionFor(mv.name); if (motion === "idle") return null;
    return { id: "move", name: mv.name, sessions: [{ id: "f", name: mv.name, ex: [{ id, name: mv.name, sets: 1, reps: "", kg: null, rpe: 8, motion, fixed: true, lift: id }] }] };
  }
  /* un bloc de force précis, ouvert depuis la séance de « Ta semaine » : démo du mouvement à sa charge écrite */
  function blockSource(C, cycle, athlete, sid, i) {
    if (!C || !cycle || !Array.isArray(cycle.weeks)) return null;
    for (let wi = 0; wi < cycle.weeks.length; wi++) {
      const w = cycle.weeks[wi], s = (w.sessions || []).concat(w.bonus ? [w.bonus] : []).find(x => x.id === sid);
      if (!s) continue; const b = (s.blocks || [])[i];
      if (!b || b.kind !== "strength" || !b.lift) return null;
      const src = sessionSource(C, cycle, athlete, s, wi), ex = src.ex.find(e => e.id === "b" + i);
      return { id: "block", name: s.title, cycle: true, block: { sid, i, title: b.title, rest: b.rest || "" }, sessions: [{ ...src, ex: [ex] }] };
    }
    return null;
  }

  /* ---------- dates ---------- */
  const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const parse = s => { const p = String(s).split("-").map(Number); return new Date(p[0], p[1] - 1, p[2], 12); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const monday = s => { const d = parse(s); return addDays(s, -((d.getDay() + 6) % 7)); };

  /* ---------- athlète personnalisé (éditeur « Ton athlète ») ----------
     La taille et les longueurs de segments ne changent pas (cinématique et contacts mains / barre / sol exacts) :
     corps = largeurs seulement. Couleurs en "#rrggbb", choix parmi des listes fermées. */
  const LOOK = {
    skin: ["#f1d3bc", "#e2b596", "#c99572", "#a8714f", "#7e4e33", "#553522"],
    hair: ["#1f1a17", "#4a3020", "#8a5a35", "#c9a06a", "#9a9a96"],
    cloth: ["#2b3138", "#16181b", "#f2f0ea", "#b8382c", "#2f5d8c", "#3e6b4f", "#c9962e", "#6b3fa0", "#b9a58a", "#4d5340", "#8c4a32", "#2f3e56", "#6f7378",
      "#e6e0d2", "#2f2f2e", "#6b6a4b", "#9fbcb5", "#7d86a3", "#c8bcc0", "#3e4a59", "#a3282f", "#9caa94", "#e8671e", "#d77ca0", "#d8f000"],
    clothNames: ["Anthracite", "Noir", "Blanc cassé", "Rouge", "Bleu", "Vert", "Or", "Violet", "Sable", "Kaki", "Terracotta", "Marine", "Gris",
      "Écru délavé", "Noir délavé", "Olive", "Vert brume", "Bleu vintage", "Lavande", "Bleu ardoise", "Grenade", "Sauge", "Orange", "Rose délavé", "Fluo"],
    sole: ["#edeae2", "#16181b", "#b98a55"],
    top: ["tee", "oversize", "cutoff", "tank", "long", "sweat", "sweatcrop", "crop", "none"], bottom: ["short", "ample", "court", "cuissard", "legging", "jogger"],
    shortsPrint: ["uni", "camo", "tigre", "numero"], ink: ["ton", "trim"], sockH: ["none", "low", "crew", "high"], shoeType: ["train", "lift", "run"],
    hairStyle: ["court", "degrade", "ras", "chignon", "chignons", "long"], beard: ["non", "courte", "pleine"],
    sex: ["m", "f"], render: ["cel", "mixte"]
  };
  /* Sac (écran test du brief de personnalisation, 09/12) : patchs affichés sur le velcro (3 emplacements) et objets sortis du sac.
     « won » est simulé pour l'écran test ; le moteur de trophées le calculera depuis l'historique réel. */
  const BAG = {
    slots: 3,
    colors: ["#9a7b4f", "#16181b", "#4d5340", "#6f7378", "#2f3e56", "#b8382c"], colorNames: ["Coyote", "Noir", "Kaki", "Gris", "Marine", "Rouge"],
    patches: [
      { id: "jour1", name: "Jour 1", shape: "rond", c1: "#16181b", c2: "#f2f0ea", text: "JOUR 1", sub: "PERF LAB", won: true },
      { id: "base", name: "Phase Base", shape: "ecusson", c1: "#2f5d8c", c2: "#f2f0ea", text: "BASE", sub: "CYCLE 1", won: true },
      { id: "norep", name: "No rep", shape: "rect", c1: "#b8382c", c2: "#f2f0ea", text: "NO REP", won: true },
      { id: "chalk", name: "Chalk up", shape: "bandeau", c1: "#f2f0ea", c2: "#16181b", text: "CHALK UP", won: true },
      { id: "pr", name: "Record au squat", shape: "ecusson", c1: "#16181b", c2: "#c9962e", text: "PR", sub: "SQUAT", won: false, cond: "Bats ton max au squat en semaine de test" },
      { id: "kintsugi", name: "Bol doré", shape: "rond", c1: "#2b3138", c2: "#c9962e", text: "5", sub: "SEMAINES", won: false, cond: "Tiens 5 semaines sans fissure" }
    ],
    items: [
      { id: "maniques", name: "Maniques", won: true },
      { id: "poignets", name: "Bandes de poignet", won: true },
      { id: "magnesie", name: "Bloc de magnésie", won: true },
      { id: "gourde", name: "Gourde", won: true },
      { id: "ceinture", name: "Ceinture d'haltéro", won: false, cond: "1 semaine complète" },
      { id: "halteros", name: "Chaussures d'haltéro", won: false, cond: "50 séances" }
    ]
  };
  /* motifs du tee (merch Moss Lab et Perf Lab) : « won » simulé comme pour le sac */
  const TEES = [
    { id: "uni", name: "Uni", won: true }, { id: "mosslab", name: "Moss Lab", won: true }, { id: "perflab", name: "Perf Lab", won: true },
    { id: "bande", name: "Bande poitrine", won: true }, { id: "norep", name: "No rep", won: true },
    { id: "cycle1", name: "Tee du cycle 1", won: false, cond: "boucle le cycle 1" }
  ];
  /* Vestiaire (10/12) : chaque pièce pose une ou plusieurs clés du look (`set`) ou bascule un accessoire (`tog`).
     `colors` : les clés de couleur réglables une fois la pièce portée. `sex` : pièce propre à un gabarit.
     Déblocages simulés comme pour le sac (`won`). Noms et collections originaux, aucune marque réelle. */
  const W_ = (n, h) => ({ n, h });   // un coloris : nom et couleur
  const C = { ecru: W_("Écru délavé", "#e6e0d2"), noir: W_("Noir", "#16181b"), noirD: W_("Noir délavé", "#2f2f2e"), olive: W_("Olive", "#6b6a4b"), brume: W_("Vert brume", "#9fbcb5"),
    vintage: W_("Bleu vintage", "#7d86a3"), lavande: W_("Lavande", "#c8bcc0"), ardoise: W_("Bleu ardoise", "#3e4a59"), grenade: W_("Grenade", "#a3282f"), sauge: W_("Sauge", "#9caa94"),
    orange: W_("Orange", "#e8671e"), rose: W_("Rose délavé", "#d77ca0"), fluo: W_("Fluo", "#d8f000"), blanc: W_("Blanc cassé", "#f2f0ea"), anthra: W_("Anthracite", "#2b3138"),
    kaki: W_("Kaki", "#4d5340"), marine: W_("Marine", "#2f3e56"), sable: W_("Sable", "#b9a58a"), rouge: W_("Rouge", "#b8382c"), gris: W_("Gris", "#6f7378"), gomme: W_("Gomme", "#b98a55"), blancS: W_("Blanche", "#edeae2") };
  /* Vestiaire (10/12, refait d'après la boutique de box que Moss aime : gothique grand format, gravure en anneau, coloris délavés,
     coupes oversize, short camouflage à numéro, casquette et poignets à lettrage). Collections et noms originaux, aucune marque réelle.
     Une pièce : `type` + `line` (collection) → titre « Type | Collection | Coloris » ; `set` (clés du look) ou `tog` (accessoire) ;
     `ways` : coloris proposés pour la couleur principale `colors[0]` ; `colors` : couleurs réglables ; `view` : « dos » si l'imprimé est au dos.
     Déblocages simulés (`won`). */
  const WARDROBE = {
    cats: [["haut", "Hauts"], ["bas", "Bas"], ["chaussettes", "Chaussettes"], ["chaussures", "Chaussures"], ["accessoires", "Accessoires"]],
    items: [
      { id: "ov-kintsugi", cat: "haut", type: "T-shirt Oversize", line: "Kintsugi", note: "Gravure du bol au dos", set: { top: "oversize", teePrint: "kintsugi" }, colors: ["tee", "trim"], ways: [C.ecru, C.noirD, C.brume, C.rose], view: "dos", won: true },
      { id: "ov-constance", cat: "haut", type: "T-shirt Oversize", line: "Constance", note: "Gothique poitrine, ton sur ton", set: { top: "oversize", teePrint: "gothic" }, colors: ["tee", "trim"], ways: [C.noir, C.vintage, C.ecru, C.olive], won: true },
      { id: "ov-athletic", cat: "haut", type: "T-shirt Oversize", line: "Athletic Dept.", note: "Lettrage universitaire", set: { top: "oversize", teePrint: "athletic" }, colors: ["tee", "trim"], ways: [C.ecru, C.olive, C.marine, C.grenade], won: true },
      { id: "cut-kintsugi", cat: "haut", type: "Débardeur Cut-off", line: "Kintsugi", note: "Emmanchures larges, gravure au dos", set: { top: "cutoff", teePrint: "kintsugi" }, colors: ["tee", "trim"], ways: [C.brume, C.noir, C.ecru, C.sable], view: "dos", won: true },
      { id: "cut-constance", cat: "haut", type: "Débardeur Cut-off", line: "Constance", note: "Gothique poitrine", set: { top: "cutoff", teePrint: "gothic" }, colors: ["tee", "trim"], ways: [C.noir, C.ardoise, C.grenade], won: true },
      { id: "sweat-constance", cat: "haut", type: "Sweat col rond", line: "Constance", note: "Molleton, bords-côtes", set: { top: "sweat", teePrint: "gothic" }, colors: ["tee", "trim"], ways: [C.vintage, C.noirD, C.lavande, C.sauge], won: true },
      { id: "sweatcrop-constance", cat: "haut", type: "Sweat court", line: "Constance", note: "Coupe courte, bords-côtes", set: { top: "sweatcrop", teePrint: "gothic" }, colors: ["tee", "trim"], ways: [C.noirD, C.vintage, C.lavande], sex: "f", won: true },
      { id: "long-heavy", cat: "haut", type: "Manches longues Heavy", line: "Constance", note: "Coton épais", set: { top: "long", teePrint: "gothic" }, colors: ["tee", "trim"], ways: [C.noir, C.ecru, C.olive], won: true },
      { id: "tee-club", cat: "haut", type: "T-shirt", line: "Moss Lab Club", note: "Logo poitrine, grand logo dos", set: { top: "tee", teePrint: "mosslab" }, colors: ["tee", "trim"], ways: [C.anthra, C.blanc, C.marine, C.rouge], view: "dos", won: true },
      { id: "tee-ess", cat: "haut", type: "T-shirt", line: "Essentials", note: "Coupe droite, uni", set: { top: "tee", teePrint: "uni" }, colors: ["tee", "trim"], ways: [C.noir, C.blanc, C.gris, C.sauge], won: true },
      { id: "tee-norep", cat: "haut", type: "T-shirt", line: "Box", note: "Cadre « No rep »", set: { top: "tee", teePrint: "norep" }, colors: ["tee", "trim"], ways: [C.blanc, C.noir, C.orange], won: true },
      { id: "tank-ess", cat: "haut", type: "Débardeur", line: "Essentials", note: "Biais contrasté", set: { top: "tank", teePrint: "uni" }, colors: ["tee", "trim"], ways: [C.noir, C.blanc, C.grenade], won: true },
      { id: "bra-ess", cat: "haut", type: "Brassière", line: "Essentials", note: "Maintien, bande contrastée", set: { top: "crop", teePrint: "uni" }, colors: ["tee", "trim"], ways: [C.ardoise, C.olive, C.ecru, C.lavande], sex: "f", won: true },
      { id: "torse-nu", cat: "haut", type: "Torse nu", line: "Jour de chaleur", note: "Sans haut", set: { top: "none" }, colors: [], ways: [], sex: "m", won: true },
      { id: "tee-cycle1", cat: "haut", type: "T-shirt Oversize", line: "Finisher", note: "Édition du cycle 1", set: { top: "oversize", teePrint: "cycle1" }, colors: ["tee", "trim"], ways: [C.noirD], view: "dos", won: false, cond: "boucle le cycle 1" },
      { id: "sh-camo", cat: "bas", type: "Short Hybrid", line: "Camo", note: "Camouflage, mi-cuisse", set: { bottom: "short", shortsPrint: "camo" }, colors: ["shorts", "trim"], ways: [C.noirD, C.olive, C.sauge, C.ardoise], won: true },
      { id: "sh-tigre", cat: "bas", type: "Short Hybrid", line: "Tiger Stripes", note: "Rayures tigre", set: { bottom: "short", shortsPrint: "tigre" }, colors: ["shorts", "trim"], ways: [C.ardoise, C.olive, C.sable], won: true },
      { id: "sh-26", cat: "bas", type: "Short Training", line: "Athletic Dept.", note: "Numéro 26 sur la cuisse", set: { bottom: "short", shortsPrint: "numero" }, colors: ["shorts", "trim"], ways: [C.noir, C.marine, C.olive], won: true },
      { id: "sh-ample", cat: "bas", type: "Short Ample", line: "Essentials", note: "Large ceinture élastique", set: { bottom: "ample", shortsPrint: "uni" }, colors: ["shorts", "trim"], ways: [C.olive, C.ecru, C.noir], won: true },
      { id: "sh-ess", cat: "bas", type: "Short Training", line: "Essentials", note: "Mi-cuisse, uni", set: { bottom: "short", shortsPrint: "uni" }, colors: ["shorts", "trim"], ways: [C.noir, C.kaki, C.marine], won: true },
      { id: "sh-court", cat: "bas", type: "Short court", line: "Essentials", note: "Haut de cuisse", set: { bottom: "court", shortsPrint: "uni" }, colors: ["shorts", "trim"], ways: [C.noir, C.grenade, C.lavande], won: true },
      { id: "cuissard", cat: "bas", type: "Cuissard", line: "Essentials", note: "Taille haute, près du corps", set: { bottom: "cuissard", shortsPrint: "uni" }, colors: ["shorts", "trim"], ways: [C.noir, C.ardoise, C.lavande], won: true },
      { id: "legging", cat: "bas", type: "Legging", line: "Essentials", note: "Jusqu'à la cheville", set: { bottom: "legging", shortsPrint: "uni" }, colors: ["shorts", "trim"], ways: [C.grenade, C.noir, C.sauge], won: true },
      { id: "jogger", cat: "bas", type: "Jogging", line: "Tech", note: "Resserré à la cheville", set: { bottom: "jogger", shortsPrint: "uni" }, colors: ["shorts", "trim"], ways: [C.sauge, C.noir, C.olive], won: true },
      { id: "sock-none", cat: "chaussettes", type: "Chaussettes", line: "Invisibles", note: "Cachées dans la chaussure", set: { sockH: "none" }, colors: [], ways: [], won: true },
      { id: "sock-low", cat: "chaussettes", type: "Chaussettes basses", line: "Essentials", note: "À la cheville", set: { sockH: "low" }, colors: ["socks"], ways: [C.blanc, C.noir], won: true },
      { id: "sock-crew", cat: "chaussettes", type: "Chaussettes mi-mollet", line: "Moss Lab Club", note: "Deux rayures", set: { sockH: "crew" }, colors: ["socks", "trim"], ways: [C.blanc, C.noir, C.ecru], won: true },
      { id: "sock-high", cat: "chaussettes", type: "Chaussettes hautes", line: "Box", note: "Sous le genou", set: { sockH: "high" }, colors: ["socks", "trim"], ways: [C.blanc, C.noir], won: true },
      { id: "shoe-train", cat: "chaussures", type: "Training", line: "Essentials", note: "Polyvalente, semelle plate", set: { shoeType: "train" }, colors: ["shoe", "sole"], ways: [C.noir, C.blanc, C.rouge, C.sable], won: true },
      { id: "shoe-lift", cat: "chaussures", type: "Haltéro", line: "Plateau", note: "Talon compensé, sangle", set: { shoeType: "lift" }, colors: ["shoe", "sole", "trim"], ways: [C.rouge, C.noir, C.blanc], won: true },
      { id: "shoe-run", cat: "chaussures", type: "Course", line: "Engine", note: "Semelle épaisse", set: { shoeType: "run" }, colors: ["shoe", "sole", "trim"], ways: [C.orange, C.noir, C.brume], won: true },
      { id: "acc-cap", cat: "accessoires", type: "Casquette", line: "Kintsugi", note: "Gothique brodé sur le devant", tog: "cap", colors: ["capColor", "trim"], ways: [C.noir, C.olive, C.ecru], won: true },
      { id: "acc-wraps", cat: "accessoires", type: "Serre-poignets", line: "Box", note: "Grand lettrage", tog: "wraps", colors: ["gear", "trim"], ways: [C.noir, C.anthra], won: true },
      { id: "acc-band", cat: "accessoires", type: "Bandeau", line: "Essentials", note: "Se retire sous la casquette", tog: "band", colors: ["trim"], ways: [], won: true },
      { id: "acc-belt", cat: "accessoires", type: "Ceinture d'haltéro", line: "Plateau", note: "Pour les barres lourdes", tog: "belt", colors: ["gear"], ways: [C.noir, C.sable], won: true },
      { id: "acc-knee", cat: "accessoires", type: "Genouillères", line: "Plateau", note: "Néoprène", tog: "sleeves", colors: ["gear"], ways: [C.noir, C.ardoise], won: true }
    ],
    /* tenues complètes : un point de départ, tout reste modifiable */
    presets: [
      { id: "kintsugi", name: "Kintsugi", look: { top: "oversize", teePrint: "kintsugi", tee: "#e6e0d2", trim: "#a3282f", ink: "trim", bottom: "short", shortsPrint: "camo", shorts: "#2f2f2e", sockH: "crew", socks: "#f2f0ea", shoeType: "train", shoe: "#16181b", sole: "#edeae2", cap: true, capColor: "#16181b", band: false, wraps: false, belt: false, sleeves: false } },
      { id: "constance", name: "Constance", look: { top: "sweat", teePrint: "gothic", tee: "#7d86a3", trim: "#f2f0ea", ink: "ton", bottom: "jogger", shortsPrint: "uni", shorts: "#9caa94", sockH: "low", socks: "#f2f0ea", shoeType: "train", shoe: "#f2f0ea", sole: "#b98a55", cap: false, band: false, wraps: false, belt: false, sleeves: false } },
      { id: "plateau", name: "Jour de max", look: { top: "cutoff", teePrint: "kintsugi", tee: "#9fbcb5", trim: "#2f2f2e", ink: "ton", bottom: "cuissard", shortsPrint: "uni", shorts: "#16181b", sockH: "high", socks: "#f2f0ea", shoeType: "lift", shoe: "#b8382c", sole: "#16181b", belt: true, sleeves: true, wraps: true, gear: "#16181b", cap: false, band: false } },
      { id: "engine", name: "Engine", look: { top: "long", teePrint: "gothic", tee: "#16181b", trim: "#d8f000", ink: "ton", bottom: "short", shortsPrint: "tigre", shorts: "#3e4a59", sockH: "low", socks: "#16181b", shoeType: "run", shoe: "#e8671e", sole: "#edeae2", wraps: true, gear: "#16181b", band: false, cap: false, belt: false, sleeves: false } }
    ]
  };
  /* titre de boutique : « Type | Collection | Coloris » (le coloris porté, sinon le premier proposé) */
  const pieceTitle = (it, look) => { const k = it.colors[0], cur = look && k ? look[k] : null, w = (it.ways || []).find(x => x.h === cur) || (it.ways || [])[0];
    return [it.type, it.line].concat(w ? [w.n] : []).join(" | "); };
  const wearing = (look, it) => it.tog ? !!look[it.tog] : Object.keys(it.set).every(k => look[k] === it.set[k] || (k === "shortsPrint" && it.set[k] === "uni" && !look[k]));
  const bagList = (v, cat, max) => { const out = []; if (Array.isArray(v)) v.forEach(x => { const d = cat.find(c => c.id === x); if (d && d.won && !out.includes(x) && out.length < max) out.push(x); }); return out; };
  const DEFAULT_LOOK = { sex: "m", render: "cel", skin: "#e2b596", hair: "#1f1a17", hairStyle: "court", beard: "non", build: .5, muscle: .5, waist: .5,
    tee: "#2b3138", shorts: "#16181b", shoe: "#b8382c", band: false, belt: false, sleeves: false, cap: false, wraps: false,
    top: "tee", bottom: "short", sockH: "low", shoeType: "train", sole: "#edeae2", gear: "#16181b", capColor: "#16181b",
    teePrint: "mosslab", shortsPrint: "uni", ink: "ton", socks: "#f2f0ea", trim: "#b8382c", bagColor: "#9a7b4f", patches: ["jour1", "base", "norep"], items: ["maniques", "magnesie", "gourde"] };
  function normLook(l) {
    const o = { ...DEFAULT_LOOK, patches: DEFAULT_LOOK.patches.slice(), items: DEFAULT_LOOK.items.slice() }; if (!l || typeof l !== "object") return o;
    const pick = (k, list) => { if (list.includes(String(l[k]).toLowerCase())) o[k] = String(l[k]).toLowerCase(); };
    pick("skin", LOOK.skin); pick("hair", LOOK.hair); pick("hairStyle", LOOK.hairStyle); pick("beard", LOOK.beard); pick("sex", LOOK.sex); pick("render", LOOK.render);
    ["tee", "shorts", "shoe", "socks", "gear", "capColor"].forEach(k => pick(k, LOOK.cloth)); pick("sole", LOOK.sole);
    ["top", "bottom", "sockH", "shoeType", "shortsPrint", "ink"].forEach(k => pick(k, LOOK[k])); if ((o.top === "crop" || o.top === "sweatcrop") && o.sex !== "f") o.top = o.top === "crop" ? "tee" : "sweat";
    o.trim = o.shoe; pick("trim", LOOK.cloth);   // sans liseré choisi, il suit les chaussures (looks d'avant le 10/12)
    pick("bagColor", BAG.colors); pick("teePrint", TEES.filter(t => t.won).map(t => t.id).concat(["gothic", "kintsugi", "athletic"]));
    if (Array.isArray(l.patches)) o.patches = bagList(l.patches, BAG.patches, BAG.slots);
    if (Array.isArray(l.items)) o.items = bagList(l.items, BAG.items, BAG.items.length);
    ["build", "muscle", "waist"].forEach(k => { const n = +l[k]; if (isFinite(n)) o[k] = Math.max(0, Math.min(1, Math.round(n * 100) / 100)); });
    ["band", "belt", "sleeves", "cap", "wraps"].forEach(k => { if (typeof l[k] === "boolean") o[k] = l[k]; });
    return o;
  }

  /* ---------- blob `salle` ---------- */
  const newSalle = () => ({ v: 1, ready: {}, sessions: [], perWeek: 5 });
  function norm(b) {
    if (!b || typeof b !== "object") return newSalle();
    const o = { v: 1, ready: b.ready && typeof b.ready === "object" ? b.ready : {}, sessions: Array.isArray(b.sessions) ? b.sessions : [], perWeek: +b.perWeek > 0 ? +b.perWeek : 5 };
    if (b.avatar && typeof b.avatar === "object") o.avatar = { ...normLook(b.avatar), t: +b.avatar.t || 0 };
    return o;
  }
  const lookOf = blob => normLook(norm(blob).avatar);
  function setAvatar(blob, look, stamp) { const b = norm(blob); b.avatar = { ...normLook(look), t: stamp || Date.now() }; return b; }
  function setReady(blob, dateISO, value, stamp) { const b = norm(blob); b.ready[dateISO] = { v: Math.max(0, Math.min(100, Math.round(value))), t: stamp || Date.now() }; return b; }
  /* score du jour, sinon le dernier connu (today:false → à saisir) */
  function readyFor(blob, dateISO) {
    const b = norm(blob); if (b.ready[dateISO]) return { v: b.ready[dateISO].v, today: true, d: dateISO };
    const days = Object.keys(b.ready).filter(d => d < dateISO).sort(); const d = days[days.length - 1];
    return d ? { v: b.ready[d].v, today: false, d } : { v: 72, today: false, d: null };
  }
  function addSession(blob, e) {
    const b = norm(blob); b.sessions = b.sessions.filter(x => !(x.d === e.d && x.src === e.src && x.s === e.s)); b.sessions.push(e); return b;
  }
  /* fusion de deux copies (appareil / serveur) : union des séances, score le plus récent par jour */
  function mergeSalle(a, b) {
    const A = norm(a), B = norm(b), out = newSalle(); out.perWeek = A.perWeek;
    [B, A].forEach(x => Object.keys(x.ready).forEach(d => { const r = x.ready[d]; if (r && typeof r.v === "number" && (!out.ready[d] || (r.t || 0) >= (out.ready[d].t || 0))) out.ready[d] = r; }));
    const seen = new Set(); [A, B].forEach(x => x.sessions.forEach(s => { const k = s.d + "|" + s.src + "|" + s.s; if (s && s.d && !seen.has(k)) { seen.add(k); out.sessions.push(s); } }));
    out.sessions.sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0);
    const av = [A.avatar, B.avatar].filter(Boolean).sort((x, y) => (y.t || 0) - (x.t || 0))[0];   // l'athlète modifié en dernier
    if (av) out.avatar = av;
    return out;
  }

  /* ---------- historique réel → bol ---------- */
  /* jours où une séance a été faite : journal des bibliothèques, séances de la Programmation, séances de la Salle */
  function historyDays(log, athlete, salle) {
    const days = new Set();
    (log || []).forEach(e => { if (e && e.d) days.add(e.d); });
    Object.values((athlete && athlete.logs) || {}).forEach(l => { Object.values((l && l.done) || {}).forEach(d => { if (typeof d === "string") days.add(d.slice(0, 10)); }); Object.values((l && l.bonus) || {}).forEach(d => { if (typeof d === "string") days.add(d.slice(0, 10)); }); });
    norm(salle).sessions.forEach(s => { if (s.d) days.add(s.d); });
    return days;
  }
  /* séances prévues la semaine du lundi donné : celles du cycle qui la couvre, sinon l'objectif du profil */
  function weekTarget(cycles, perWeek) {
    return mon => {
      for (const c of cycles || []) { if (!c || !c.start || !Array.isArray(c.weeks)) continue;
        const i = Math.round((parse(mon) - parse(monday(c.start))) / 6048e5); if (i >= 0 && i < c.weeks.length) return (c.weeks[i].sessions || []).length || perWeek; }
      return perWeek;
    };
  }
  /* d : tenue · x : manquée (fissure) · g : rattrapée (or) · p : à venir ou avant l'historique (terre crue) */
  function bowlSlots(o) {
    const nW = o.weeks || 5, cur = monday(o.today), days = o.days || new Set(), since = o.since ? monday(o.since) : null;
    const slots = [], weeks = [], cracks = []; let curDone = 0, curN = 0;
    for (let w = nW - 1; w >= 0; w--) {
      const mon = addDays(cur, -7 * w), n = Math.max(1, o.target ? o.target(mon) : 5); let c = 0;
      for (let d = 0; d < 7; d++) if (days.has(addDays(mon, d))) c++;
      const held = Math.min(c, n), start = slots.length, grace = !since || mon <= since;   // pas de fissure avant ni pendant la première semaine d'usage
      for (let i = 0; i < n; i++) { if (i < held) slots.push("d"); else if (w === 0 || grace) slots.push("p"); else { slots.push("x"); cracks.push(start + i); } }
      for (let e = 0; e < c - n && cracks.length; e++) slots[cracks.shift()] = "g";   // une séance en plus dore la plus ancienne fissure
      weeks.push(n); if (w === 0) { curDone = held; curN = n; }
    }
    return { slots, weeks, held: slots.filter(s => s === "d" || s === "g").length, cracks: slots.filter(s => s === "x").length, cur: { done: curDone, n: curN } };
  }

  const API = { ZONES, zoneKey, adj, cfTip, round25, setsFor, loadFor, plateFor, rpeFor, seriesFor, restSeconds, motionFor, DEMO, librarySources, cycleSource, blockSource, moveSource, lastLoad,
    LOOK, BAG, TEES, WARDROBE, wearing, pieceTitle, DEFAULT_LOOK, normLook, lookOf, setAvatar,
    iso, addDays, monday, newSalle, norm, setReady, readyFor, addSession, mergeSalle, historyDays, weekTarget, bowlSlots };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.PLSalle = API;

  /* ======================= stockage ======================= */
  if (typeof window === "undefined") return;
  const readLS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const key = pid => "perflab.p." + pid + ".salle", dirtyKey = pid => "perflab.p." + pid + ".salle.dirty";
  const CLOUD_PROFILE = "moss";   // le compte Supabase de la Programmation est celui de ce profil
  const cloud = pid => pid === CLOUD_PROFILE && typeof CycleStore !== "undefined" && CycleStore.isCloud() && !!CycleStore.user() && navigator.onLine !== false;
  let pushing = Promise.resolve();
  const Store = {
    get: pid => norm(readLS(key(pid), null)),
    save(pid, blob) { writeLS(key(pid), norm(blob)); writeLS(dirtyKey(pid), 1); return Store.flush(pid); },
    /* envoie la copie locale si elle a changé ; les envois passent un par un */
    flush(pid) {
      pushing = pushing.then(async () => {
        if (!readLS(dirtyKey(pid), 0) || !cloud(pid)) return;
        try { await CycleStore.pushState("salle", Store.get(pid)); writeLS(dirtyKey(pid), 0); } catch (e) { }
      });
      return pushing;
    },
    /* Supabase fait foi : on lit, on fusionne avec ce que l'appareil a noté hors ligne, on renvoie si besoin */
    async sync(pid) {
      if (!cloud(pid)) return { blob: Store.get(pid), cloud: false };
      try {
        const remote = await CycleStore.pullState("salle"), local = Store.get(pid), merged = remote ? mergeSalle(local, remote) : local;
        writeLS(key(pid), merged);
        if (!remote || JSON.stringify(norm(remote)) !== JSON.stringify(merged)) { writeLS(dirtyKey(pid), 1); await Store.flush(pid); }
        return { blob: merged, cloud: true };
      } catch (e) { return { blob: Store.get(pid), cloud: false, offline: true }; }
    },
    isCloud: cloud
  };
  root.PLSalleStore = Store;
  window.addEventListener("online", () => { try { if (typeof Backend !== "undefined") Store.flush(Backend.activeProfile()); } catch (e) { } });
})(typeof window !== "undefined" ? window : globalThis);
