/* Poses des 33 positions de Mobilité et plans des cartes, pour tools/mob-render.html (images de img/mob/).
   Repère de salle/kin.js : x latéral (droite +), y haut, z devant l'athlète, en mètres.
   P bassin, phi inclinaison du buste (0 debout, + penché devant, -π/2 sur le dos), hands / feet : [gauche, droite] (poignets, chevilles),
   ap / kp : côté vers lequel plient coudes / genoux, fd direction du pied, so direction de la semelle, hd direction des doigts,
   props : décor, cam : [azimut, élévation (angle depuis le zénith), distance, cible x, y, z]. */
const m = (x, y, z) => [[-x, y, z], [x, y, z]];
const FLAT = { fd: [0, 0, 1], so: [0, -1, 0] }, UP = { fd: [0, 1, .15], so: [0, 0, 1] }, INSTEP = { fd: [0, -.08, -1], so: [0, 1, 0] };
const KNEEL = { fd: INSTEP.fd, so: INSTEP.so, kp: m(.05, -1, .6) };
const TOES = { fd: [0, -.85, .5], so: [0, -.5, -.85] };
const FLOOR_HANDS = { hd: [0, 0, 1], open: true };
const two = (a, b, k) => [a[k], b[k]];
const feet2 = (a, b) => ({ fd: two(a, b, "fd"), so: two(a, b, "so") });

export const POSES = {
  ankle_knee_to_wall: { P: [0, .70, .08], phi: .22, hands: m(.2, 1.28, .40), hd: [0, 1, 0], open: true, ap: m(.6, -1, 0), feet: [[-.12, .13, -.50], [.12, .07, .10]], kp: m(.05, .3, 1), ...feet2(TOES, FLAT), fd: [[0, -.5, .85], [0, 0, 1]], so: [[0, -.85, -.5], [0, -1, 0]], props: [["wall", .43]], cam: [-1.78, 1.38, 3.3, 0, .76, .0] },
  calf_wall_stretch: { P: [0, .80, -.02], phi: .3, hands: m(.2, 1.3, .52), hd: [0, 1, 0], open: true, ap: m(.6, -1, 0), feet: [[-.11, .07, -.42], [.11, .07, .22]], kp: m(.05, .2, 1), ...FLAT, props: [["wall", .56]], cam: [-1.78, 1.38, 3.4, 0, .84, .0] },
  calf_roll: { P: [0, .13, -.42], phi: -.42, hands: m(.26, .05, -.80), hd: [0, 0, -1], open: true, ap: m(.4, 0, -1), feet: [[-.12, .07, .02], [.09, .20, .40]], kp: m(0, 1, .1), ...feet2(FLAT, UP), props: [["roller", 0, .075, .22]], head: .3, cam: [.95, 1.25, 2.6, 0, .36, -.18] },
  couch_stretch: { P: [0, .50, -.20], phi: -.04, hands: [[-.03, .64, .10], [.13, .64, .12]], ap: m(1, -.4, -.4), feet: [[-.1, .47, -.34], [.11, .07, .30]], kp: [[0, -1, .1], [.1, 1, 1]], fd: [[0, 1, 0], [0, 0, 1]], so: [[0, 0, 1], [0, -1, 0]], props: [["wallback", -.42]], cam: [1.05, 1.36, 2.8, 0, .66, -.05] },
  half_kneeling_hip: { P: [0, .52, -.10], phi: -.1, hands: [[-.13, 1.72, -.16], [.15, .68, .16]], hd: [[0, 1, 0], [0, -.2, 1]], ap: [[-1, 0, .2], [1, -.4, -.5]], feet: [[-.1, .06, -.60], [.11, .07, .34]], kp: [[0, -1, .4], [.1, 1, 1]], ...feet2(INSTEP, FLAT), cam: [1.0, 1.36, 3.4, 0, .86, -.08] },
  quad_roll: { P: [0, .27, 0], phi: 1.40, head: -.35, hands: m(.14, .04, .74), ...FLOOR_HANDS, ap: m(.25, -1, -.1), feet: [[-.11, .16, -.84], [.11, .16, -.84]], kp: m(0, -1, 0), fd: [0, -.35, -.95], so: [0, .95, -.35], props: [["roller", 0, .075, -.24]], cam: [.95, 1.2, 2.8, 0, .24, -.05] },
  low_lunge_rotation: { P: [0, .43, -.05], phi: 1.05, head: -.2, hands: [[-.12, .05, .50], [.42, 1.18, .28]], hd: [[0, 0, 1], [.25, 1, 0]], open: true, ap: [[-1, 0, -.4], [1, 0, -1]], feet: [[-.1, .13, -.82], [.18, .07, .40]], kp: [[0, -.6, 1], [.25, 1, 1]], fd: [[0, -.8, .55], [0, 0, 1]], so: [[0, -.55, -.8], [0, -1, 0]], cam: [.8, 1.3, 3.0, 0, .52, -.1] },
  hamstring_floss: { P: [0, .11, 0], phi: -1.54, head: .25, hands: [[.03, .44, -.02], [.17, .44, -.02]], ap: m(1, .2, .2), feet: [[-.1, .09, .86], [.1, .97, .08]], kp: [[0, 1, 0], [0, .2, -1]], fd: [[0, 1, .15], [0, .15, -1]], so: [[0, 0, 1], [0, 1, 0]], cam: [1.15, 1.25, 3.3, 0, .42, .06] },
  standing_hamstring_fold: { P: [0, .89, -.10], phi: 2.45, curl: .7, head: .35, hands: m(.15, .12, .20), hd: [0, -1, .1], ap: m(1, 0, -.6), feet: m(.12, .07, 0), kp: m(.1, 0, 1), ...FLAT, cam: [1.2, 1.4, 2.8, 0, .56, 0] },
  elephant_walk: { P: [0, .86, -.22], phi: 2.2, curl: .3, head: .1, hands: m(.17, .05, .46), ...FLOOR_HANDS, ap: m(1, 0, -.4), feet: [[-.12, .07, 0], [.12, .15, .02]], kp: m(.05, 0, 1), fd: [[0, 0, 1], [0, -.6, .8]], so: [[0, -1, 0], [0, -.8, -.6]], cam: [1.15, 1.35, 2.8, 0, .50, .06] },
  pigeon: { P: [0, .17, -.05], phi: .42, head: -.2, hands: m(.24, .05, .44), ...FLOOR_HANDS, ap: m(.8, .3, -.8), feet: [[-.12, .07, -.90], [-.16, .08, .28]], kp: [[0, -1, .1], [1, .02, .7]], fd: [[0, -.08, -1], [-.8, -.1, .3]], so: [[0, 1, 0], [-.3, .1, -.9]], cam: [.72, 1.2, 2.7, 0, .34, -.12] },
  figure_four: { P: [0, .11, 0], phi: -1.5, head: .35, hands: [[-.2, .36, .06], [-.01, .40, .06]], ap: m(1, .1, .3), feet: [[-.1, .66, .38], [-.17, .60, .06]], kp: [[0, 1, -.6], [1, .5, .1]], fd: [[0, 1, .2], [-.7, .7, 0]], so: [[0, 0, 1], [-.6, -.3, .6]], cam: [.95, 1.18, 2.6, 0, .36, -.12] },
  ninety_ninety: { P: [0, .13, 0], phi: .30, head: -.15, hands: [[-.13, .15, .47], [.18, .15, .47]], hd: [0, -.2, 1], ap: m(1, .1, -.6), feet: [[-.50, .07, -.42], [-.16, .07, .42]], kp: [[-1, .02, .5], [1, .02, .8]], fd: [[-.5, 0, -.85], [-1, 0, 0]], so: [[.85, .2, -.5], [0, -.2, -1]], cam: [.45, 1.18, 2.6, -.1, .38, .08] },
  frog: { P: [0, .33, -.16], phi: 1.40, head: -.4, hands: m(.14, .04, .64), ...FLOOR_HANDS, ap: m(.25, -1, -.1), feet: m(.50, .08, -.52), kp: m(1, -.45, .35), fd: [[-1, 0, -.1], [1, 0, -.1]], so: [0, 0, -1], cam: [.75, 1.12, 2.7, 0, .26, 0] },
  cossack: { P: [.26, .36, -.16], phi: .5, head: -.3, hands: [[.24, .72, .36], [.34, .72, .36]], hd: [0, .8, .4], ap: m(1, -.5, 0), feet: [[-.62, .08, .02], [.40, .07, 0]], kp: [[0, .4, 1], [.55, .1, 1]], fd: [[-.15, 1, .1], [.45, 0, .9]], so: [[-1, -.1, 0], [0, -1, 0]], cam: [.18, 1.35, 2.9, -.02, .52, 0] },
  deep_squat_hold: { P: [0, .29, -.19], phi: .40, head: -.35, hands: m(.02, .66, .20), hd: [0, 1, .1], hx: [[0, 0, -1], [0, 0, -1]], open: true, ap: m(1, -.7, 0), feet: m(.21, .07, 0), kp: m(.75, .1, 1), fd: [[-.45, 0, .9], [.45, 0, .9]], so: [0, -1, 0], cam: [.62, 1.32, 2.5, 0, .48, -.02] },
  child_pose: { P: [0, .27, -.40], phi: 1.60, curl: .35, head: .15, hands: m(.17, .05, .60), ...FLOOR_HANDS, ap: m(1, .1, 0), feet: m(.1, .06, -.42), kp: m(.2, -.2, 1), ...INSTEP, cam: [1.0, 1.2, 2.5, 0, .22, .05] },
  supine_twist: { P: [0, .11, 0], phi: -1.55, head: .05, hands: m(.76, .07, -.44), hd: [[-1, 0, 0], [1, 0, 0]], hx: [[0, 0, 1], [0, 0, 1]], open: true, ap: m(0, -1, 0), feet: [[-.1, .09, .86], [-.48, .14, .24]], kp: [[0, 1, 0], [-.5, .8, -.5]], fd: [[0, 1, .15], [-.7, 0, .7]], so: [[0, 0, 1], [-.7, 0, -.7]], cam: [.62, .92, 3.4, 0, .14, .02] },
  cat_cow: { P: [0, .53, -.22], phi: 1.52, curl: 1.0, head: .55, hands: m(.18, .06, .24), ...FLOOR_HANDS, ap: m(.4, 0, -1), feet: m(.11, .06, -.62), ...KNEEL, cam: [1.15, 1.32, 2.6, 0, .38, 0] },
  thoracic_opener: { P: [0, .11, .02], phi: -1.38, curl: -.6, head: -.15, hands: m(.07, .22, -.66), hd: [0, .1, -1], ap: m(1, .5, 0), feet: m(.13, .07, .44), kp: m(.05, 1, .1), ...FLAT, props: [["roller", 0, .075, -.36]], cam: [1.05, 1.22, 2.6, 0, .28, -.08] },
  thread_the_needle: { P: [0, .50, -.24], phi: 1.95, head: .15, hands: [[-.17, .05, .68], [-.48, .07, .18]], hd: [[0, 0, 1], [-1, 0, 0]], hx: [[1, 0, 0], [0, 0, 1]], open: true, ap: [[-.6, .4, 0], [0, .2, 1]], feet: m(.11, .06, -.64), ...KNEEL, cam: [-.85, 1.25, 2.6, -.05, .32, .02] },
  lat_box_stretch: { P: [0, .50, -.34], phi: 1.62, head: .1, hands: m(.06, .74, .40), hd: [0, 1, -.2], hx: [[0, 0, -1], [0, 0, -1]], ap: m(.15, -.5, 1), feet: m(.11, .06, -.74), ...KNEEL, props: [["box", .72, .44, .56]], cam: [1.1, 1.3, 2.9, 0, .44, .1] },
  dead_hang: { motion: "hang", t: 0, props: [["rig", 2.35]], cam: [.45, 1.5, 4.7, 0, 1.36, 0] },
  wall_slide: { P: [0, .93, 0], phi: 0, hands: m(.40, 1.70, -.05), hd: [0, 1, 0], open: true, ap: m(1, -1, 0), feet: m(.13, .07, .06), kp: m(.1, 0, 1), ...FLAT, props: [["wallback", -.15]], cam: [.42, 1.42, 3.6, 0, 1.0, 0] },
  doorway_pec_stretch: { P: [0, .90, .16], phi: .06, hands: [[-.27, .88, .22], [.50, 1.60, .0]], hd: [[0, -1, .1], [0, 1, 0]], open: true, ap: [[-.5, 0, -1], [1, -1, 0]], feet: [[-.1, .07, .38], [.1, .09, -.18]], kp: m(.05, 0, 1), ...FLAT, props: [["post", .56, .10]], cam: [.5, 1.42, 3.5, .05, .95, .05] },
  sleeper_stretch: { P: [0, .93, 0], phi: .05, head: .1, lie: 1, hands: [[.06, 1.16, .42], [.15, 1.12, .36]], hd: [[.7, -.3, .2], [.8, -.5, .1]], ap: [[-1, 0, .4], [0, .8, 1]], feet: [[-.08, .30, -.16], [.1, .26, -.22]], kp: m(0, .2, 1), fd: [0, -.7, .5], so: [0, -.5, -.7], cam: [.35, 1.12, 3.3, .98, .24, .05] },
  band_pass_through: { P: [0, .93, 0], phi: .02, hands: m(.60, 1.86, -.04), grip: true, hd: [0, 1, 0], ap: m(1, .1, -.3), feet: m(.14, .07, 0), kp: m(.1, 0, 1), ...FLAT, props: [["stick", 1.86, -.04]], cam: [.42, 1.45, 4.0, 0, 1.08, 0] },
  puppy_pose: { P: [0, .50, -.28], phi: 1.98, curl: -.35, head: -.05, hands: m(.18, .05, .72), ...FLOOR_HANDS, ap: m(1, .2, 0), feet: m(.11, .06, -.68), ...KNEEL, cam: [1.05, 1.28, 2.6, 0, .32, .02] },
  wrist_rocks: { P: [0, .50, -.12], phi: 1.44, head: -.45, hands: m(.19, .06, .22), ...FLOOR_HANDS, ap: m(.3, 0, -1), feet: m(.11, .06, -.54), ...KNEEL, cam: [.85, 1.3, 2.6, 0, .38, .05] },
  forearm_stretch: { P: [0, .93, 0], phi: -.02, head: .15, hands: [[-.14, 1.37, .56], [.0, 1.27, .56]], hd: [[0, -1, .15], [-1, .1, .1]], open: true, ap: [[-.4, -1, 0], [1, -.7, 0]], feet: m(.13, .07, 0), kp: m(.1, 0, 1), ...FLAT, cam: [.8, 1.42, 2.5, 0, 1.2, .1] },
  neck_side_stretch: { P: [0, .13, 0], phi: .02, tilt: .5, hands: [[-.24, .08, -.16], [.33, .27, .22]], hd: [[0, -.3, -1], [0, -.3, 1]], ap: m(1, 0, -.6), feet: [[.13, .07, .28], [-.13, .09, .36]], kp: m(1, .25, .1), fd: [[.9, 0, .4], [-.9, 0, .4]], so: [[-.3, -.6, .5], [.3, -.6, .5]], cam: [.4, 1.32, 2.4, 0, .48, 0] },
  legs_up_breathing: { P: [0, .11, .02], phi: -1.55, head: .1, hands: m(.07, .25, -.20), hd: [[.6, 0, .8], [-.6, 0, .8]], ap: m(1, -.1, 0), feet: m(.11, .53, .62), kp: m(.02, 1, -.4), ...UP, props: [["box", .62, .44, .52]], cam: [1.1, 1.22, 2.9, 0, .32, -.02] },
  crocodile_breathing: { P: [0, .12, 0], phi: 1.50, head: .08, hands: [[.07, .05, .66], [-.07, .08, .66]], hd: [[1, 0, .1], [-1, 0, .1]], hx: [[0, 0, 1], [0, 0, 1]], open: true, ap: m(1, -.1, .1), feet: m(.15, .07, -.86), kp: m(0, -1, 0), ...INSTEP, cam: [.85, 1.12, 2.9, 0, .16, -.05] }
};

/* cartes : [pose ou mouvement, look, ambiance, décalage du sujet dans le cadre (fraction de la largeur, de la hauteur), zoom, props ajoutés] */
export const CARDS = {
  "accueil-quotidien": { size: [800, 1200], pose: "half_kneeling_hip", look: "f", mood: "jour", sx: 0, sy: .08, k: 1.02 },
  "accueil-activation": { size: [800, 1200], pose: "band_pass_through", look: "m", mood: "or", sx: 0, sy: .10, k: 1.02 },
  "accueil-recuperation": { size: [800, 1200], pose: "couch_stretch", look: "m", mood: "nuit", sx: 0, sy: .09, k: 1.0 },
  "accueil-bibliotheque": { size: [800, 1200], pose: "deep_squat_hold", look: "f", mood: "encre", sx: 0, sy: .10, k: 1.0 },
  "sport-crossfit": { size: [800, 1200], motion: "kbs", t: .5, look: "m", mood: "or", props: [["kb"]], sx: -.04, sy: .09, k: 1.0, cam: [.75, 1.42, 4.0, 0, 1.0, .2] },
  "sport-hyrox": { size: [800, 1200], motion: "wallball", t: .26, look: "f", mood: "encre", props: [["ball"]], sx: 0, sy: .09, k: 1.0, cam: [.7, 1.4, 3.3, 0, .66, .05] },
  "sport-haltero": { size: [800, 1200], motion: "ohs", t: .5, look: "m2", mood: "jour", props: [["barbell"]], sx: 0, sy: .09, k: 1.0, cam: [.42, 1.42, 5.3, 0, .84, 0] },
  "quotidien-flow": { size: [1120, 630], pose: "low_lunge_rotation", look: "f", mood: "jour", sx: .15, sy: .07, k: .84 },
  "quotidien-zones": { size: [1120, 630], pose: "cat_cow", look: "m", mood: "encre", sx: .15, sy: .04, k: 1.05 },
  "essentiel-crossfit": { size: [1120, 630], motion: "pushup", t: 0, look: "m2", mood: "or", sx: .13, sy: .04, k: 1.05, cam: [.95, 1.3, 3.0, 0, .34, -.1] },
  "essentiel-hyrox": { size: [1120, 630], motion: "wallball", t: .20, look: "f", mood: "encre", props: [["ball"]], sx: .17, sy: .02, k: .95, cam: [.8, 1.36, 3.0, 0, .62, .1] },
  "flow-bureau": { size: [1120, 630], pose: "neck_side_stretch", look: "f", mood: "jour", sx: .16, sy: .03, k: 1.0 },
  "flow-reveil": { size: [1120, 630], pose: "elephant_walk", look: "m", mood: "or", sx: .15, sy: .03, k: 1.0 },
  "flow-sommeil": { size: [1120, 630], pose: "legs_up_breathing", look: "f", mood: "nuit", sx: .13, sy: .05, k: 1.05 },
  "activation-zones": { size: [1120, 630], pose: "cossack", look: "m2", mood: "or", sx: .14, sy: .02, k: 1.0 },
  "recuperation-zones": { size: [1120, 630], pose: "pigeon", look: "f", mood: "nuit", sx: .13, sy: .04, k: 1.05 }
};
