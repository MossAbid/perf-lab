/* ======================= PERF LAB — MOBILITÉ : DONNÉES ET MOTEUR =======================
   Positions de mobilité (textes écrits pour l'app), routines toutes faites, et le moteur qui compose
   une routine à partir de zones du corps et d'une durée. Sans DOM : testé sous Node
   (tests/mobilite.test.js) et chargé tel quel par le navigateur (window.PLMob).

   Une position :  id, name, zones (la première est la principale), kind, sides (1, ou 2 : un passage
   par côté), sec (durée d'un passage), equip, when ("avant" : mobilisation en mouvement, "apres" :
   position tenue, "tous"), setup (mise en place), cues (points clés), avoid (à éviter).
   ====================================================================================== */
(function (root) {
  "use strict";

  const ZONES = {
    chevilles: "Chevilles", mollets: "Mollets", quadriceps: "Quadriceps", flechisseurs: "Fléchisseurs de hanche",
    ischios: "Ischio-jambiers", fessiers: "Fessiers", adducteurs: "Adducteurs", lombaires: "Bas du dos",
    thoracique: "Haut du dos", dorsaux: "Grands dorsaux", epaules: "Épaules", pecs: "Pectoraux",
    poignets: "Poignets et avant-bras", cou: "Cou", souffle: "Retour au calme"
  };
  /* regroupement pour le filtre de la bibliothèque */
  const AREAS = {
    hanches: { name: "Hanches", zones: ["flechisseurs", "fessiers", "adducteurs"] },
    jambes: { name: "Jambes", zones: ["quadriceps", "ischios", "mollets", "chevilles"] },
    dos: { name: "Dos", zones: ["lombaires", "thoracique", "dorsaux"] },
    epaules: { name: "Épaules", zones: ["epaules", "pecs", "cou"] },
    poignets: { name: "Poignets", zones: ["poignets"] },
    calme: { name: "Retour au calme", zones: ["souffle"] }
  };
  const KINDS = { etirement: "Étirement tenu", mobilisation: "Mobilisation", automassage: "Auto-massage", respiration: "Respiration" };
  const EQUIP = { "": "Sans matériel", mur: "Un mur", rouleau: "Rouleau", balle: "Balle", elastique: "Élastique", box: "Box ou banc", barre: "Barre de traction", baton: "Bâton" };

  const P = (id, name, zones, kind, sides, sec, equip, when, setup, cues, avoid) =>
    ({ id, name, zones: zones.split(" "), kind, sides, sec, equip, when, setup, cues, avoid });

  const POSITIONS = [
    /* ---- chevilles et mollets ---- */
    P("ankle_knee_to_wall", "Genou vers le mur", "chevilles mollets", "mobilisation", 2, 45, "mur", "tous",
      "Un pied à une main du mur, l'autre jambe en arrière, mains au mur.",
      ["Avance le genou vers le mur, dans l'axe du deuxième orteil.", "Le talon reste collé au sol du début à la fin.", "Reviens, puis recommence lentement, un peu plus loin à chaque fois."],
      "Laisser la voûte du pied s'écraser vers l'intérieur."),
    P("calf_wall_stretch", "Mollet au mur", "mollets chevilles", "etirement", 2, 45, "mur", "apres",
      "Mains au mur, une jambe loin derrière, pied bien droit.",
      ["Jambe arrière tendue, talon lourd dans le sol.", "Avance le bassin vers le mur sans cambrer.", "Plie légèrement le genou arrière sur la fin pour descendre vers le tendon."],
      "Tourner le pied arrière vers l'extérieur."),
    P("calf_roll", "Mollet au rouleau", "mollets", "automassage", 2, 45, "rouleau", "tous",
      "Assis au sol, un mollet posé sur le rouleau, mains derrière toi.",
      ["Roule lentement du tendon vers le genou.", "Sur un point sensible, arrête-toi et fais des cercles de cheville.", "Croise l'autre jambe par-dessus pour appuyer davantage."],
      "Rouler vite : la pression lente fait le travail."),
    /* ---- quadriceps et fléchisseurs ---- */
    P("couch_stretch", "Couch stretch", "flechisseurs quadriceps", "etirement", 2, 60, "mur", "apres",
      "Un genou au sol au pied du mur, le tibia remonté contre le mur, l'autre pied devant.",
      ["Serre la fesse du côté étiré et rentre le bas du ventre.", "Redresse le buste petit à petit, sans creuser le dos.", "Respire lentement : l'avant de la cuisse lâche au fil des expirations."],
      "Cambrer pour se redresser plus vite."),
    P("half_kneeling_hip", "Fente basse, bassin en avant", "flechisseurs", "etirement", 2, 45, "", "tous",
      "Un genou au sol, l'autre pied devant, buste droit.",
      ["Serre la fesse de la jambe arrière.", "Avance le bassin de quelques centimètres, pas plus.", "Lève le bras du côté du genou posé et incline-toi légèrement à l'opposé."],
      "Avancer loin en cambrant : l'étirement quitte la hanche."),
    P("quad_roll", "Quadriceps au rouleau", "quadriceps", "automassage", 2, 45, "rouleau", "tous",
      "À plat ventre sur les avant-bras, une cuisse sur le rouleau.",
      ["Roule lentement de la hanche jusqu'au-dessus du genou.", "Sur un point sensible, plie et tends le genou plusieurs fois.", "Tourne un peu la cuisse pour passer sur le côté extérieur."],
      "Rouler sur la rotule."),
    P("low_lunge_rotation", "Fente basse avec rotation", "flechisseurs thoracique adducteurs", "mobilisation", 2, 40, "", "avant",
      "En fente longue, les deux mains au sol à l'intérieur du pied avant.",
      ["Descends le coude intérieur vers le sol, près du pied.", "Ouvre ensuite ce bras vers le plafond en le suivant du regard.", "Garde la jambe arrière tendue et active."],
      "Laisser le genou avant rentrer vers l'intérieur."),
    /* ---- ischios ---- */
    P("hamstring_floss", "Ischios, jambe au plafond", "ischios", "mobilisation", 2, 40, "", "tous",
      "Allongé sur le dos, une cuisse à la verticale tenue à deux mains derrière le genou.",
      ["Tends le genou vers le plafond jusqu'à la tension, puis relâche.", "La cuisse ne bouge pas : seul le genou travaille.", "L'autre jambe reste longue au sol."],
      "Décoller le bassin pour aller plus loin."),
    P("standing_hamstring_fold", "Flexion avant, genoux souples", "ischios lombaires", "etirement", 1, 60, "", "apres",
      "Debout, pieds largeur de bassin, genoux légèrement pliés.",
      ["Bascule le bassin et laisse le buste descendre, le ventre vers les cuisses.", "Tête et bras lourds, nuque relâchée.", "Tends doucement les genoux à l'expiration, sans forcer."],
      "Tirer sur le dos pour toucher le sol."),
    P("elephant_walk", "Marche de l'éléphant", "ischios mollets", "mobilisation", 1, 45, "", "avant",
      "Debout, mains au sol ou sur une box devant toi, genoux pliés.",
      ["Tends une jambe en poussant le talon dans le sol, l'autre reste pliée.", "Alterne lentement, comme si tu marchais sur place.", "Les mains ne quittent pas leur appui."],
      "Rebondir en fin de mouvement."),
    /* ---- fessiers et adducteurs ---- */
    P("pigeon", "Pigeon", "fessiers", "etirement", 2, 60, "", "apres",
      "Une jambe pliée devant toi, tibia en travers, l'autre jambe longue derrière.",
      ["Garde le bassin de face : les deux hanches regardent le sol.", "Descends le buste vers l'avant, sur les avant-bras puis plus bas.", "Glisse un coussin sous la fesse avant si elle ne touche pas."],
      "Insister si le genou avant tire : passe à la figure 4."),
    P("figure_four", "Figure 4 sur le dos", "fessiers", "etirement", 2, 45, "", "apres",
      "Allongé sur le dos, une cheville posée sur le genou opposé.",
      ["Attrape la cuisse de la jambe d'appui et ramène-la vers toi.", "Écarte le genou croisé avec le coude.", "Le bas du dos et la tête restent au sol."],
      "Décoller le bassin pour ramener plus près."),
    P("ninety_ninety", "90/90", "fessiers adducteurs", "mobilisation", 2, 45, "", "tous",
      "Assis, une jambe pliée à 90° devant, l'autre pliée à 90° sur le côté.",
      ["Grandis-toi, puis penche le buste droit sur le tibia avant.", "Reviens et tourne-toi vers la jambe arrière.", "Change de côté en faisant pivoter les genoux, sans les mains si tu peux."],
      "Arrondir le dos pour descendre."),
    P("frog", "Grenouille", "adducteurs", "etirement", 1, 60, "", "apres",
      "À quatre pattes sur les avant-bras, genoux écartés, pieds dans l'axe des genoux.",
      ["Recule le bassin vers les talons jusqu'à la tension.", "Berce doucement d'avant en arrière.", "Garde le dos plat et le ventre tenu."],
      "Écarter au maximum d'entrée : gagne de la place progressivement."),
    P("cossack", "Squat latéral", "adducteurs chevilles", "mobilisation", 1, 50, "", "avant",
      "Debout, pieds très écartés, pointes légèrement ouvertes.",
      ["Descends sur une jambe, l'autre reste tendue, pointe vers le plafond.", "Le talon de la jambe pliée reste au sol.", "Passe d'un côté à l'autre en restant bas si tu peux."],
      "Laisser le genou plié partir vers l'intérieur."),
    P("deep_squat_hold", "Squat profond tenu", "chevilles adducteurs flechisseurs", "mobilisation", 1, 60, "", "tous",
      "Pieds un peu plus larges que le bassin, descends tout en bas.",
      ["Talons au sol : tiens-toi à un montant si besoin.", "Pousse les genoux vers l'extérieur avec les coudes.", "Grandis la poitrine, puis transfère ton poids d'un pied sur l'autre."],
      "Rester tassé, dos rond, sans rien pousser."),
    /* ---- bas du dos ---- */
    P("child_pose", "Posture de l'enfant", "lombaires dorsaux", "etirement", 1, 60, "", "apres",
      "À genoux, fesses vers les talons, bras allongés loin devant.",
      ["Laisse le front se poser et le dos s'arrondir.", "Respire dans le bas du dos.", "Marche les mains d'un côté puis de l'autre pour étirer le flanc."],
      "Hausser les épaules vers les oreilles."),
    P("supine_twist", "Torsion au sol", "lombaires fessiers", "etirement", 2, 45, "", "apres",
      "Allongé sur le dos, bras en croix, un genou ramené sur la poitrine.",
      ["Fais passer ce genou de l'autre côté du corps.", "Les deux épaules restent au sol.", "Regarde à l'opposé du genou et laisse le poids faire."],
      "Forcer le genou vers le sol avec la main."),
    P("cat_cow", "Chat-vache", "lombaires thoracique", "mobilisation", 1, 45, "", "avant",
      "À quatre pattes, mains sous les épaules, genoux sous les hanches.",
      ["Inspire en creusant le dos, poitrine vers l'avant.", "Expire en arrondissant, vertèbre après vertèbre.", "Va lentement : cherche l'amplitude, pas la vitesse."],
      "Plier les coudes pour compenser."),
    /* ---- haut du dos et dorsaux ---- */
    P("thoracic_opener", "Ouverture thoracique au rouleau", "thoracique", "automassage", 1, 60, "rouleau", "tous",
      "Allongé sur le dos, rouleau en travers sous les omoplates, mains derrière la tête.",
      ["Fesses au sol, laisse le haut du dos s'ouvrir par-dessus le rouleau.", "Expire en descendant, reviens, puis déplace le rouleau d'un cran.", "Garde les côtes basses : le mouvement vient du haut du dos."],
      "Cambrer le bas du dos à la place du haut."),
    P("thread_the_needle", "Enfiler l'aiguille", "thoracique epaules", "mobilisation", 2, 40, "", "tous",
      "À quatre pattes.",
      ["Glisse un bras sous le buste, paume vers le haut, jusqu'à poser l'épaule.", "Reviens et ouvre ce bras vers le plafond.", "Le bassin reste au-dessus des genoux."],
      "Tourner avec les hanches au lieu du dos."),
    P("lat_box_stretch", "Dorsaux sur la box", "dorsaux thoracique epaules", "etirement", 1, 60, "box", "tous",
      "À genoux devant une box, coudes posés dessus, mains jointes.",
      ["Recule les fesses et laisse la poitrine descendre entre les bras.", "Ramène les mains derrière la nuque pour accentuer.", "Côtes rentrées : le dos reste long."],
      "Creuser le bas du dos pour descendre plus."),
    P("dead_hang", "Suspension passive", "dorsaux epaules poignets", "etirement", 1, 40, "barre", "tous",
      "Suspendu à la barre, prise largeur d'épaules.",
      ["Laisse les épaules monter vers les oreilles, corps lourd.", "Respire lentement, jambes relâchées.", "Pose les pieds dès que la prise lâche, puis reprends."],
      "Te suspendre si une épaule est douloureuse."),
    /* ---- épaules et pectoraux ---- */
    P("wall_slide", "Glissé au mur", "epaules thoracique", "mobilisation", 1, 45, "mur", "avant",
      "Dos, tête et fesses contre le mur, bras en chandelier.",
      ["Fais glisser les bras vers le haut sans décoller poignets ni coudes.", "Redescends en serrant les omoplates vers le bas.", "Garde les côtes rentrées et le bas du dos proche du mur."],
      "Décoller le dos pour monter plus haut."),
    P("doorway_pec_stretch", "Pectoraux contre un montant", "pecs epaules", "etirement", 2, 45, "mur", "apres",
      "Avant-bras posé contre un montant ou un angle de mur, coude à hauteur d'épaule.",
      ["Avance d'un pas et tourne le buste à l'opposé.", "Garde l'épaule basse et en arrière.", "Monte un peu le coude pour changer de fibres."],
      "Pousser l'épaule vers l'avant."),
    P("sleeper_stretch", "Rotation interne couchée", "epaules", "etirement", 2, 40, "", "apres",
      "Couché sur le côté, bras du dessous devant toi, coude plié à 90°.",
      ["Avec l'autre main, descends doucement l'avant-bras vers le sol.", "L'épaule reste collée au sol.", "Arrête-toi à la première tension et respire."],
      "Appuyer fort : cette position se travaille en douceur."),
    P("band_pass_through", "Passage d'épaules au bâton", "epaules pecs", "mobilisation", 1, 45, "baton", "avant",
      "Debout, un bâton ou un élastique tenu large devant les cuisses.",
      ["Bras tendus, monte le bâton au-dessus de la tête puis derrière toi.", "Reviens par le même chemin.", "Resserre la prise au fil des passages."],
      "Plier un coude avant l'autre pour passer."),
    P("puppy_pose", "Chiot", "epaules thoracique dorsaux", "etirement", 1, 60, "", "apres",
      "À quatre pattes, marche les mains loin devant en gardant les hanches au-dessus des genoux.",
      ["Laisse la poitrine fondre vers le sol.", "Pose le front, ou le menton pour aller plus loin.", "Appuie légèrement les paumes pour activer les épaules."],
      "Reculer les hanches vers les talons."),
    /* ---- poignets et cou ---- */
    P("wrist_rocks", "Bascule sur les poignets", "poignets", "mobilisation", 1, 45, "", "avant",
      "À quatre pattes, doigts écartés, mains sous les épaules.",
      ["Avance les épaules au-delà des mains, puis reviens.", "Fais des cercles lents dans un sens puis dans l'autre.", "Retourne les mains, doigts vers les genoux, et recule doucement."],
      "Décoller la base de la paume."),
    P("forearm_stretch", "Avant-bras, bras tendu", "poignets", "etirement", 2, 30, "", "apres",
      "Debout, un bras tendu devant toi, paume vers le plafond.",
      ["Avec l'autre main, tire les doigts vers le bas et vers toi.", "Garde le coude tendu et l'épaule basse.", "Retourne la paume vers le sol et recommence."],
      "Plier le coude pour soulager."),
    P("neck_side_stretch", "Inclinaison du cou", "cou epaules", "etirement", 2, 30, "", "apres",
      "Assis ou debout, une main glissée sous la fesse ou tenue dans le dos.",
      ["Incline l'oreille vers l'épaule opposée.", "Laisse le poids de la tête agir, sans tirer.", "Tourne légèrement le menton vers l'aisselle pour changer d'angle."],
      "Tirer sur la tête avec la main."),
    /* ---- retour au calme ---- */
    P("legs_up_breathing", "Respiration, jambes surélevées", "souffle lombaires", "respiration", 1, 120, "box", "apres",
      "Allongé sur le dos, mollets posés sur une box ou un banc, mains sur le ventre.",
      ["Inspire par le nez en gonflant le ventre, quatre secondes.", "Expire lentement, six secondes, sans forcer.", "Relâche la mâchoire et les épaules à chaque expiration."],
      "Regarder ton téléphone : ferme les yeux."),
    P("crocodile_breathing", "Respiration ventrale à plat ventre", "souffle", "respiration", 1, 90, "", "apres",
      "À plat ventre, front posé sur les mains.",
      ["Inspire par le nez : le ventre pousse dans le sol, le bas du dos se soulève.", "Expire deux fois plus longtemps que l'inspiration.", "Laisse le corps s'alourdir à chaque cycle."],
      "Respirer dans le haut de la poitrine.")
  ];
  const BY_ID = new Map(POSITIONS.map(p => [p.id, p]));
  const get = id => BY_ID.get(id) || null;

  /* ---- routines toutes faites ---- */
  const R = (id, name, when, text, steps) => ({ id, name, when, text, steps });
  const ROUTINES = [
    R("reveil", "Réveil du corps", "avant", "Sept mouvements pour dérouiller tout le corps, le matin ou avant de t'échauffer.",
      ["cat_cow", "thread_the_needle", "low_lunge_rotation", "elephant_walk", "cossack", "deep_squat_hold", "wall_slide"]),
    R("avant-squat", "Avant de squatter", "avant", "Chevilles, hanches et haut du dos : ce qui décide de ta position basse.",
      ["ankle_knee_to_wall", "ninety_ninety", "cossack", "thoracic_opener", "deep_squat_hold"]),
    R("avant-overhead", "Avant de passer au-dessus de la tête", "avant", "Arraché, jerk, overhead squat, handstand : ouvre le haut du dos et les épaules.",
      ["thoracic_opener", "lat_box_stretch", "band_pass_through", "wall_slide", "wrist_rocks"]),
    R("apres-jambes", "Après les jambes", "apres", "Le retour au calme d'une séance de squat, de soulevé ou de course.",
      ["couch_stretch", "pigeon", "standing_hamstring_fold", "frog", "calf_wall_stretch", "legs_up_breathing"]),
    R("apres-haut", "Après le haut du corps", "apres", "Après les tractions, les pompes, les développés.",
      ["lat_box_stretch", "doorway_pec_stretch", "puppy_pose", "sleeper_stretch", "forearm_stretch", "crocodile_breathing"]),
    R("hanches", "Hanches", "tous", "Pour les journées assises et les hanches qui coincent en bas du squat.",
      ["half_kneeling_hip", "ninety_ninety", "figure_four", "frog", "deep_squat_hold"]),
    R("dos", "Dos", "tous", "Bas et haut du dos, en douceur.",
      ["cat_cow", "child_pose", "supine_twist", "thread_the_needle", "thoracic_opener"]),
    R("soir", "Avant de dormir", "apres", "Lent, au sol, la respiration longue.",
      ["child_pose", "figure_four", "supine_twist", "neck_side_stretch", "legs_up_breathing"])
  ];
  const routine = id => ROUTINES.find(r => r.id === id) || null;

  /* ---- durées ---- */
  const SWITCH = 8;            // secondes pour changer de côté ou de position
  const stepSec = p => p.sec * p.sides;
  const totalSec = steps => steps.reduce((t, p) => t + stepSec(p) + SWITCH * p.sides, 0);
  const minutesOf = steps => Math.max(1, Math.round(totalSec(steps) / 60));

  /* ---- zones sollicitées par une séance de la Programmation ----
     Lit les mouvements nommés dans les blocs (lift, titre, texte, moves) ; chaque motif reconnu
     ajoute du poids aux zones qu'il charge. Rend les zones triées, la plus chargée d'abord. */
  const plain = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’_]/g, " ");
  const LOADS = [
    [/overhead squat|\bohs\b|snatch|arrache/, "epaules thoracique chevilles flechisseurs poignets"],
    [/front squat|clean|\bepaule\b|thruster/, "quadriceps thoracique poignets chevilles flechisseurs"],
    [/back squat|(?<!overhead |front )\bsquat|wall ?ball|pistol/, "quadriceps flechisseurs chevilles adducteurs fessiers"],
    [/deadlift|souleve de terre|\brdl\b|good morning|kettlebell swing|\bkbs\b|hip thrust|tirage/, "ischios fessiers lombaires"],
    [/fente|lunge|step[- ]?up|split/, "flechisseurs fessiers quadriceps"],
    [/jerk|push press|strict press|developpe militaire|overhead press|handstand|\bhspu\b|z[- ]press/, "epaules thoracique dorsaux poignets"],
    [/pull[- ]?up|traction|chin|\bc2b\b|muscle[- ]?up|toes[- ]to[- ]bar|\bt2b\b|ring row|rope climb|corde lisse|suspension|dead hang/, "dorsaux epaules poignets"],
    [/rowing|bent[- ]over row|barbell row/, "dorsaux lombaires thoracique"],
    [/push[- ]?up|pompe|bench|developpe couche|dips?\b|burpee/, "pecs epaules poignets"],
    [/course|run\b|running|footing|sprint|box jump|double[- ]unders?|corde a sauter|saut/, "mollets chevilles flechisseurs ischios"],
    [/rameur|\brow\b|skierg|ski erg/, "ischios lombaires dorsaux"],
    [/bike|velo|assault|echo/, "quadriceps flechisseurs"],
    [/sit[- ]?up|hollow|planche|plank|gainage|\bghd\b/, "flechisseurs lombaires"],
    [/carry|farmer|porte/, "poignets epaules cou"]
  ];
  function zonesForSession(session, cycle) {
    const score = {}, lifts = (cycle && cycle.lifts) || {}, moves = (cycle && cycle.movements) || {};
    const add = (text, w) => { const t = plain(text); if (!t) return;
      LOADS.forEach(([re, zs]) => { if (re.test(t)) zs.split(" ").forEach((z, i) => { score[z] = (score[z] || 0) + w * (i < 2 ? 2 : 1); }); }); };
    ((session && session.blocks) || []).forEach(b => {
      if (b.kind === "warmup") return;                       // l'échauffement ne charge pas
      const w = b.kind === "strength" ? 3 : b.kind === "metcon" ? 2 : 1;
      if (b.lift) add((lifts[b.lift] || {}).name || b.lift, w);
      add(b.title, w); add(b.text, w);
      (b.moves || []).forEach(m => add((moves[m] || {}).name || m, w));
      Object.values(b.levels || {}).slice(0, 1).forEach(l => add(l && l.text, w));
    });
    return Object.keys(score).sort((a, b) => score[b] - score[a] || a.localeCompare(b)).map(z => ({ zone: z, score: score[z] }));
  }

  /* ---- composer une routine ----
     zones : liste ordonnée (la plus importante d'abord) ; minutes : durée visée ; when : "apres", "avant" ou "tous" ;
     seed : entier (le jour) qui fait tourner les positions d'une fois sur l'autre ; have : matériel disponible
     (par défaut tout). On sert les zones à tour de rôle tant que le temps le permet, et une routine
     d'après-séance d'au moins 8 minutes se termine par une respiration. */
  function buildRoutine(opt) {
    const o = opt || {}, when = o.when || "apres", seed = Math.abs(o.seed | 0), budget = Math.max(2, o.minutes || 10) * 60;
    const zones = (o.zones && o.zones.length ? o.zones : ["flechisseurs", "thoracique", "ischios", "epaules"]).filter(z => ZONES[z] && z !== "souffle");
    const ok = p => (when === "tous" || p.when === "tous" || p.when === when) && (!o.have || p.equip === "" || o.have.includes(p.equip));
    const steps = [], used = new Set();
    let left = budget;
    const cost = p => stepSec(p) + SWITCH * p.sides;
    const breath = when === "apres" && budget >= 8 * 60 ? POSITIONS.filter(p => p.kind === "respiration" && ok(p))[seed % 2] || null : null;
    if (breath) { left -= cost(breath); used.add(breath.id); }
    for (let pass = 0, added = true; added && pass < 6; pass++) {
      added = false;
      zones.forEach((z, zi) => {
        // la zone principale d'abord, puis les positions qui la touchent en second
        const cand = POSITIONS.filter(p => !used.has(p.id) && ok(p) && p.kind !== "respiration" && p.zones.includes(z))
          .sort((a, b) => (a.zones[0] === z ? 0 : 1) - (b.zones[0] === z ? 0 : 1));
        const firsts = cand.filter(p => p.zones[0] === z), pool = firsts.length ? firsts : cand;
        const fit = pool.filter(p => cost(p) <= left);
        if (!fit.length) return;
        const p = fit[(seed + zi + pass) % fit.length];
        steps.push(p); used.add(p.id); left -= cost(p); added = true;
      });
    }
    if (breath) steps.push(breath);
    return steps;
  }

  /* ---- journal : { v:1, log:[{ d:"AAAA-MM-JJ", r:"clé de routine", n:"nom", min }] } ---- */
  const emptyStore = () => ({ v: 1, log: [] });
  function addEntry(store, entry) {
    const s = store && Array.isArray(store.log) ? store : emptyStore();
    return { v: 1, log: s.log.concat([{ d: entry.d, r: entry.r, n: entry.n, min: entry.min }]).slice(-400) };
  }
  /* bilan des 7 derniers jours (aujourd'hui compris) */
  function weekSummary(store, todayISO) {
    const log = (store && store.log) || [], t = Date.parse(todayISO + "T00:00:00Z");
    const recent = log.filter(e => { const d = Date.parse(e.d + "T00:00:00Z"); return d <= t && d > t - 7 * 864e5; });
    return { count: recent.length, minutes: recent.reduce((m, e) => m + (e.min || 0), 0), days: new Set(recent.map(e => e.d)).size };
  }

  const API = { ZONES, AREAS, KINDS, EQUIP, POSITIONS, ROUTINES, SWITCH, get, routine, stepSec, totalSec, minutesOf,
    zonesForSession, buildRoutine, emptyStore, addEntry, weekSummary };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.PLMob = API;
})(typeof window !== "undefined" ? window : globalThis);
