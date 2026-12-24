/* ======================= PERF LAB — MOBILITÉ : IMAGES =======================
   La seule table de correspondance entre les écrans de Mobilité et leurs images.
   Pour changer une image : déposer un fichier .webp du même nom dans img/mob/ (positions : img/mob/positions/<id>.webp).
   Un fichier absent n'est pas une erreur : la carte garde sa composition graphique.
   Formats : portrait 2:3 (accueil-*, sport-*), paysage 16:9 (les autres cartes), carré (positions).
   Livré : cartes = photos générées par IA, fournies par Moss ; positions = athlète 3D de la Salle (tools/mob-render.mjs).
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
