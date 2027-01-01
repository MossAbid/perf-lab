/* Perf Lab — service worker
   Bump CACHE quand tu modifies la coque (pas nécessaire pour programs.js
   grâce au network-first ci-dessous, mais conseillé après gros changements). */
const CACHE = "perflab-v60";
const NET_TIMEOUT = 3000;   // ms avant de servir la coque depuis le cache

const SHELL = [
  "./",
  "./index.html",
  "./app.css",
  "./app.js",
  "./backend.js",
  "./config.js",
  "./programs.js",
  "./progression.js",
  "./cycle.js",
  "./cyclestore.js",
  "./cycle-ui.js",
  "./mobilite.js",
  "./mob-img.js",
  "./mobilite-ui.js",
  "./salle-data.js",
  "./salle-calques.js",
  "./salle-ui.js",
  "./salle/salle.css",
  "./salle/salle.js",
  "./salle/kin.js",
  "./salle/biblio.js",
  "./salle/athlete.js",
  "./salle/athlete3.js",
  "./salle/sac.js",
  "./salle/prints.js",
  "./salle/flat.js",
  "./fonts/grenze-gotisch-700-latin.woff2",
  "./salle/hero/m.json",
  "./salle/hero/m.bin",
  "./salle/hero/f.json",
  "./salle/hero/f.bin",
  "./salle/hero/skin-m.jpg",
  "./salle/hero/skin-f.jpg",
  "./salle/hero/hair1.webp",
  "./salle/hero/hair2.webp",
  "./salle/hero/eye.webp",
  "./salle/room.js",
  "./salle/gear.js",
  "./salle/textures.js",
  "./salle/audio.js",
  "./salle/vendor/three.module.min.js",
  "./salle/vendor/three.core.min.js",
  "./salle/vendor/RoomEnvironment.js",
  "./salle/vendor/BufferGeometryUtils.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon.png",
  "./fonts/zen-kaku-gothic-new-300-latin.woff2",
  "./fonts/zen-kaku-gothic-new-300-latin-ext.woff2",
  "./fonts/zen-kaku-gothic-new-400-latin.woff2",
  "./fonts/zen-kaku-gothic-new-400-latin-ext.woff2",
  "./fonts/zen-kaku-gothic-new-500-latin.woff2",
  "./fonts/zen-kaku-gothic-new-500-latin-ext.woff2",
  "./fonts/zen-kaku-gothic-new-700-latin.woff2",
  "./fonts/zen-kaku-gothic-new-700-latin-ext.woff2"
];

/* images de Mobilité : en cache dès l'installation, mais une image retirée de img/mob/ ne bloque jamais la mise à jour */
const MOB = "accueil-quotidien accueil-activation accueil-recuperation accueil-bibliotheque sport-crossfit sport-hyrox sport-haltero quotidien-flow quotidien-zones essentiel-crossfit essentiel-hyrox flow-bureau flow-reveil flow-sommeil activation-zones recuperation-zones".split(" ")
  .concat("ankle_knee_to_wall calf_wall_stretch calf_roll couch_stretch half_kneeling_hip quad_roll low_lunge_rotation hamstring_floss standing_hamstring_fold elephant_walk pigeon figure_four ninety_ninety frog cossack deep_squat_hold child_pose supine_twist cat_cow thoracic_opener thread_the_needle lat_box_stretch dead_hang wall_slide doorway_pec_stretch sleeper_stretch band_pass_through puppy_pose wrist_rocks forearm_stretch neck_side_stretch legs_up_breathing crocodile_breathing".split(" ").map(id=>"positions/"+id))
  .map(n=>"./img/mob/"+n+".webp");

/* photos des mouvements (Salle, fiches) : même règle, liste identique à MV_IMG.mvt dans mob-img.js */
const MVT = "overhead_squat kettlebell_swing pull_up deadlift barbell_row barbell_curl back_squat strict_press push_press snatch power_snatch clean_and_jerk power_clean snatch_pull snatch_balance chest_to_bar bar_muscle_up handstand_push_up toes_to_bar ring_row db_hang_clean db_push_press db_snatch thruster reverse_lunge farmer_hold bench_press incline_db_press chest_supported_row one_arm_db_row back_extension reverse_fly row ski_erg run burpee wall_ball step_up box_step_over push_up hollow_hold plank side_plank dead_bug single_leg_glute_bridge band_leg_curl face_pull band_pull_apart band_external_rotation front_squat goblet_squat air_squat bike_erg".split(" ").map(n=>"./img/mvt/"+n+".webp");

/* Salle en image : les deux vues et le matériel, même règle ; les disques de la barre (un calque par charge) entrent au cache à l'affichage */
const ROOM = "jour nuit rack-20 sol-40 rower bike ski ball db kb box bench".split(" ").map(n=>"./img/salle/v1/"+n+".webp");

self.addEventListener("install", e=>{
  // relue sur le réseau (cache: reload) : sinon le cache HTTP de GitHub Pages (max-age 600)
  // rangerait l'ancienne version de la coque sous le nouveau nom de cache
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(SHELL.map(u=>fetch(u, { cache:"reload" }).then(r=>{
    if(!r.ok) throw new Error(u+" : "+r.status);
    return c.put(u, r);
  }))).then(()=>Promise.all(MOB.concat(MVT, ROOM).map(u=>fetch(u, { cache:"reload" }).then(r=>r.ok && c.put(u, r)).catch(()=>{}))))).then(()=>self.skipWaiting()));
});

self.addEventListener("activate", e=>{
  e.waitUntil(
    caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener("fetch", e=>{
  const req = e.request;
  if(req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;

  // Appels Supabase (API REST + auth) : toujours réseau, jamais de cache.
  if(/supabase\.co$/.test(url.host)) return;
  // Vidéos : aperçus et lecteur YouTube, toujours le réseau (hors ligne, la séance affiche la photo du mouvement).
  if(/(^|\.)(ytimg\.com|youtube\.com|youtube-nocookie\.com)$/.test(url.host)) return;

  // Code applicatif (HTML/CSS/JS même origine) : network-first → màj quand en ligne, cache si offline.
  // Réseau de salle (connecté mais sans débit) : au-delà de NET_TIMEOUT on sert le cache ;
  // sans copie en cache, on attend quand même le réseau.
  const isCode = sameOrigin && /\.(html|css|js)$/.test(url.pathname) || (sameOrigin && url.pathname.endsWith("/"));
  // Salle 3D (module chargé à la demande) : pas de délai de 3 s. Tous ses fichiers viennent du même endroit,
  // le réseau s'il répond, sinon le cache : un délai dépassé sur un seul fichier mélangerait l'ancien script
  // et le nouveau style (vu sur iPhone le 15/11 : ancien panneau de séries avec les nouveaux styles).
  if(isCode && /\/salle\/|\/salle-data\.js$/.test(url.pathname)){
    const net = fetch(req.url, { cache:"no-cache" });
    e.waitUntil(store(req, net));
    e.respondWith(net.catch(()=> caches.match(req, { ignoreSearch:true })));   // salle.js?v=… : même copie hors ligne
    return;
  }
  if(isCode){
    // no-cache : on revalide auprès du serveur (304 si rien n'a changé) au lieu de lire le cache HTTP
    const net = fetch(req.url, { cache:"no-cache" });
    e.waitUntil(store(req, net));
    const late = new Promise((_, no)=> setTimeout(()=> no(new Error("réseau lent")), NET_TIMEOUT));
    e.respondWith(
      Promise.race([net, late]).catch(()=> caches.match(req).then(r=> r ||
        net.catch(()=> caches.match("./index.html"))))
    );
    return;
  }

  // Images de Mobilité, photos des mouvements et images de la Salle : la copie en cache tout de suite, le réseau la rafraîchit derrière (une image remplacée arrive à l'ouverture suivante).
  if(sameOrigin && /\/img\/(mob|mvt|salle)\//.test(url.pathname)){
    const net = fetch(req.url, { cache:"no-cache" });
    e.waitUntil(store(req, net));
    e.respondWith(caches.match(req).then(cached=> cached || net));
    return;
  }

  // Reste (icônes, polices, client Supabase du CDN) : cache-first + mise en cache à la volée.
  // store() s'abonne à la réponse avant respondWith : la copie est prise avant que la page ne lise le corps
  e.respondWith(caches.match(req).then(cached=>{
    if(cached) return cached;
    const net = fetch(req);
    e.waitUntil(store(req, net));
    return net;
  }));
});

/* copie en cache d'une réponse réseau valide ; une page d'erreur (404, 500) ne remplace jamais la bonne copie */
function store(req, pending){
  return pending.then(res=>{
    if(!res || !res.ok) return;
    const copy = res.clone();
    return caches.open(CACHE).then(c=>c.put(req, copy));
  }).catch(()=>{});
}
