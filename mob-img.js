/* ======================= PERF LAB — MOBILITÉ : IMAGES =======================
   La seule table de correspondance entre les écrans de Mobilité et leurs images.
   Pour changer une image : déposer un fichier .webp du même nom dans img/mob/ (positions : img/mob/positions/<id>.webp).
   Un fichier absent n'est pas une erreur : la carte garde sa composition graphique.
   Formats : portrait 2:3 (accueil-*, sport-*), paysage 16:9 (les autres cartes), carré (positions).
   Livré : photos générées par IA, fournies par Moss (cartes et 33 positions).
   ============================================================================ */
window.MOB_IMG = {
  dir: "img/mob/",
  /* accueil : une carte portrait par rubrique */
  accueil: { quotidien: "accueil-quotidien", activation: "accueil-activation", recuperation: "accueil-recuperation", biblio: "accueil-bibliotheque" },
  /* disciplines d'Activation et de Récupération */
  sport: { crossfit: "sport-crossfit", hyrox: "sport-hyrox", haltero: "sport-haltero" },
  /* cartes paysage : par rubrique (flow, zones), puis routines toutes faites */
  carte: { quotidien: { flow: "quotidien-flow", zones: "quotidien-zones" }, activation: { zones: "activation-zones" }, recuperation: { zones: "recuperation-zones" } },
  routine: { "essentiel-crossfit": "essentiel-crossfit", "essentiel-hyrox": "essentiel-hyrox", bureau: "flow-bureau", reveil: "flow-reveil", soir: "flow-sommeil" },
  /* cadrage vertical dans le bandeau du parcours, quand la valeur commune (14 %) ne convient pas : plus haut = l'image remonte */
  cadre: { "sport-hyrox": "17%", "sport-haltero": "25%" },
  /* pastilles des zones du corps : l'image d'une position qui la travaille */
  zone: { tout: "deep_squat_hold", hanches: "pigeon", jambes: "standing_hamstring_fold", dos: "cat_cow", epaules: "wall_slide", poignets: "forearm_stretch", calme: "legs_up_breathing" },
  position: id => "positions/" + id
};

/* Photos des mouvements (Salle, fiches). Une photo ajoutée : déposer img/mvt/<id>.webp (carré) et ajouter son id à `mvt` ;
   pour une position de Mobilité, remplacer img/mob/positions/<id>.webp et ajouter son id à `positions`. La liste MVT de sw.js reprend `mvt`. */
window.MV_IMG = {
  mvt: "overhead_squat kettlebell_swing pull_up deadlift barbell_row barbell_curl back_squat strict_press push_press snatch power_snatch clean_and_jerk power_clean snatch_pull snatch_balance chest_to_bar bar_muscle_up handstand_push_up toes_to_bar ring_row db_hang_clean db_push_press db_snatch thruster reverse_lunge farmer_hold bench_press incline_db_press chest_supported_row one_arm_db_row back_extension reverse_fly row ski_erg run burpee wall_ball step_up box_step_over push_up hollow_hold plank side_plank dead_bug single_leg_glute_bridge band_leg_curl face_pull band_pull_apart band_external_rotation front_squat goblet_squat air_squat bike_erg".split(" "),
  positions: "low_lunge_rotation child_pose pigeon dead_hang lat_box_stretch legs_up_breathing band_pass_through wall_slide doorway_pec_stretch ankle_knee_to_wall calf_wall_stretch couch_stretch calf_roll quad_roll thoracic_opener half_kneeling_hip cossack ninety_ninety deep_squat_hold frog figure_four standing_hamstring_fold elephant_walk hamstring_floss supine_twist cat_cow thread_the_needle sleeper_stretch wrist_rocks crocodile_breathing puppy_pose forearm_stretch neck_side_stretch".split(" "),
  root: typeof document !== "undefined" && document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "",
  meme: { pause_front_squat: "front_squat" },   // même posture : même photo
  src(id){ id = this.meme[id] || id; return this.mvt.includes(id) ? this.root + "img/mvt/" + id + ".webp" : this.positions.includes(id) ? this.root + "img/mob/positions/" + id + ".webp" : null; }
};
