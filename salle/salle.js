/* ======================= PERF LAB — SALLE (mode 3D) =======================
   Module chargé à la demande par app.js (route #/salle) : mount(root, ctx) → { unmount }.
   ctx : { profile, sources, getSalle, saveSalle, syncSalle, history, back?, block? }
   Deux modes :
   - vitrine (#/salle) : récupération, mouvements à regarder, bol ; on n'y coche rien ;
   - éditeur (#/salle/avatar) : « Ton athlète », corps / visage / tenue, aperçu en direct, enregistré dans le
     blob `salle` du profil (PLSalle.setAvatar) ; l'athlète personnalisé apparaît dans tous les modes ;
   - démo (#/salle/b/<séance>/<bloc> depuis un bloc de force, #/salle/f/<mouvement> depuis une fiche) :
     l'athlète montre le mouvement, rien d'autre. Aucune consigne de la Programmation n'apparaît dans la
     Salle (ni séries, ni charges, ni tableau du jour : choix de Moss, 15/11) ; la barre est seulement
     chargée à la charge de travail du bloc, pour le réalisme. La séance se lit et se coche dans « Ta semaine ».
   ctx.perso (CONFIG.PERSO_ATHLETE) : faux = personnalisation mise de côté (01/01/2027) : ni éditeur, ni sac, athlète
   par défaut dans les démos, et le bol (#/salle/bol) s'ouvre seul, sans athlète ni onglets.
   Les données et les règles (thermostat, bol, correspondance des mouvements) viennent de
   salle-data.js (window.PLSalle) ; ici : rendu, caméra, animation, interface.
   ========================================================================== */
import * as T from "./vendor/three.module.min.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";
import { makeMaps, disposeMaps, softDisc } from "./textures.js";
import { createPlates, createBarbell, createBowl, createParticles, createProps } from "./gear.js";
import { createRoom, STATIONS, BEAM } from "./room.js";
import { createAthlete as createProcAthlete } from "./athlete.js";
import { createAthlete as createHeroAthlete, loadHero, heroStyles } from "./athlete3.js";
import { createSac, patchURL, fontsReady } from "./sac.js";
import { flatURL, flatsReady } from "./flat.js";
import { MOTIONS, MOTION_INFO, solve, lerp, smooth, seg, BODY } from "./kin.js";
import { createAudio } from "./audio.js";
import * as BIB from "./biblio.js";

const D = window.PLSalle;
const UI_KEY = "perflab.salle.ui";   // réglages de l'appareil (hors profils, jamais exporté)
const QUALITIES = ["high", "mid", "low"], QLABEL = { high: "élevé", mid: "moyen", low: "léger" };
const fmt = n => String(n).replace(".", ",");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const raf = () => new Promise(r => requestAnimationFrame(r));
const ICON = {
  back: '<path d="M15 5l-7 7 7 7"/>', target: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  me: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21v-1.5A6.5 6.5 0 0 1 11.5 13h1a6.5 6.5 0 0 1 6.5 6.5V21"/>',
  board: '<rect x="3" y="4" width="18" height="13" rx="1"/><path d="M8 21l4-4 4 4M7 9h7M7 12.5h10"/>',
  s0: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>', s1: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
  s2: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

export function mount(root, ctx) {
  const h = { dead: false, bag: [], debug: null };
  const ready = run(root, ctx, h).catch(e => { console.error(e); const m = root.querySelector('[data-el="loadmsg"]'); if (m) m.textContent = "La salle n'a pas pu se charger."; });
  return { ready, get debug() { return h.debug; },
    unmount() { if (h.dead) return; h.dead = true; h.bag.reverse().forEach(f => { try { f(); } catch (e) { } }); } };
}
async function run(root, ctx, h) {
  const bag = h.bag;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ui = Object.assign({ sound: 1, quality: "auto", q: null }, (() => { try { return JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch (e) { return {}; } })());
  const saveUI = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) { } };
  const today = D.iso(new Date()), ac = new AbortController(), on = (el, ev, fn, o) => el.addEventListener(ev, fn, Object.assign({ signal: ac.signal }, o || {}));
  let frameId = 0;

  /* ---------- interface ---------- */
  root.innerHTML = `
  <div class="sl-stage"><canvas class="sl-gl" tabindex="0" aria-label="Salle d'entraînement en 3D. Fais glisser pour tourner autour, pince pour zoomer. Au clavier : flèches pour tourner, plus et moins pour zoomer, zéro pour recentrer."></canvas></div>
  <header class="sl-hud">
    <div class="sl-left">
      <a class="sl-icon sl-glass" href="${esc(ctx.back || "#/")}" aria-label="${ctx.block ? "Retour à la séance" : "Retour à l'accueil"}">${svg("back")}</a>
      <div class="sl-exhud sl-glass" aria-live="polite"><p class="sl-exname"></p><p class="sl-exload"></p><p class="sl-exmeta"></p></div>
    </div>
    <div class="sl-tools">
      <button class="sl-icon sl-glass" data-act="recenter" aria-label="Recentrer la vue">${svg("target")}</button>
      ${ctx.block || ctx.avatar || !ctx.perso ? "" : `<button class="sl-icon sl-glass" data-act="avatar" aria-label="Personnaliser ton athlète">${svg("me")}</button>`}
      <button class="sl-icon sl-glass" data-act="board" aria-pressed="false" aria-label="Voir le tableau du jour">${svg("board")}</button>
      <button class="sl-icon sl-glass" data-act="sound"></button>
    </div>
  </header>
  <aside class="sl-sheet sl-glass away" aria-label="Commandes">
    <button class="sl-grab" data-act="grab" aria-expanded="true" aria-label="Réduire le panneau pour voir toute la salle"><span></span></button>
    <div class="sl-seg" role="tablist">
      <button role="tab" data-pane="recup" aria-selected="true">Récupération</button>
      <button role="tab" data-pane="seance" aria-selected="false">Mouvements</button>
      <button role="tab" data-pane="bol" aria-selected="false">Régularité</button>
    </div>
    <section class="sl-pane" data-p="recup">
      <div class="sl-readout"><span class="sl-big" data-el="rv"></span><span class="sl-label" data-el="rlabel"></span></div>
      <div class="sl-thermo" role="slider" tabindex="0" aria-label="Score de récupération" aria-valuemin="0" aria-valuemax="100">
        <div class="sl-track"></div><div class="sl-ticks"></div><div class="sl-zmark" style="left:33.5%"></div><div class="sl-zmark" style="left:66.5%"></div><div class="sl-thumb"></div>
      </div>
      <p class="sl-note">Fais glisser comme un thermostat : la lumière de la salle et les disques sur la barre suivent.</p>
      <div class="sl-zone"><span class="sl-dot"></span><h2 class="sl-zname"></h2></div>
      <p class="sl-text" data-el="ztext"></p>
      <label class="sl-switch"><input type="checkbox" data-el="ovr"><span>Garder la séance prévue</span></label>
      <button class="sl-ghost" data-act="quality"></button>
    </section>
    <section class="sl-pane sl-lib" data-p="seance" hidden>
      <div class="sl-search">${svg("search")}<input type="search" data-el="q" placeholder="Dos sans barre, T2B, remplacer les tractions…" aria-label="Chercher un mouvement" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button class="sl-qx" data-act="qclear" aria-label="Effacer la recherche" hidden>${svg("x")}</button></div>
      <div class="sl-row" aria-label="Filtrer par zone" data-el="fz"></div>
      <div class="sl-row" aria-label="Filtrer par matériel" data-el="fe"></div>
      <p class="sl-note sl-libhead" data-el="snote" aria-live="polite"></p>
      <div class="sl-list" aria-label="Mouvements" data-el="exs"></div>
    </section>
    <section class="sl-pane sl-av" data-p="avatar" hidden>
      <div class="sl-seg" role="tablist" aria-label="Personnalisation">
        <button role="tab" data-avtab="corps" aria-selected="true">Corps</button><button role="tab" data-avtab="visage" aria-selected="false">Visage</button><button role="tab" data-avtab="tenue" aria-selected="false">Vestiaire</button><button role="tab" data-avtab="sac" aria-selected="false">Sac</button>
      </div>
      <div data-el="avbody"></div>
    </section>
    <section class="sl-pane" data-p="bloc" hidden>
      <p class="sl-note" data-el="bnote"></p>
    </section>
    <section class="sl-pane" data-p="bol" hidden>
      <div class="sl-readout"><span class="sl-big" data-el="held"></span><span class="sl-label" data-el="heldlabel"></span></div>
      <p class="sl-text" data-el="bowltext"></p>
      <ul class="sl-legend">
        <li><span class="sl-sw d"></span>Séance tenue : porcelaine émaillée</li><li><span class="sl-sw x"></span>Séance manquée : fissure</li>
        <li><span class="sl-sw g"></span>Séance rattrapée : fissure dorée</li><li><span class="sl-sw p"></span>À venir : terre encore crue</li>
      </ul>
      <p class="sl-note" data-el="bowlsrc"></p>
    </section>
  </aside>
  <div class="sl-intro"><div class="sl-glass"><p class="b">Perf Lab</p><p>Tes figures 2D prennent du volume.</p><p class="d" data-el="date"></p></div></div>
  <dialog class="sl-photo" aria-label="Photo du mouvement"></dialog>
  <div class="sl-toast" role="status" aria-live="polite"></div>
  <div class="sl-loading"><b>Salle</b><span data-el="loadmsg">Chargement de la salle…</span><a href="#/">Retour à l'accueil</a></div>`;
  const $ = s => root.querySelector(s), el = k => root.querySelector(`[data-el="${k}"]`), act = k => root.querySelector(`[data-act="${k}"]`);
  const canvas = $(".sl-gl"), sheet = $(".sl-sheet");
  let toastTimer = null;
  const toast = m => { const t = $(".sl-toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3800); };
  const fail = m => { el("loadmsg").textContent = m; };
  bag.push(() => { cancelAnimationFrame(frameId); ac.abort(); clearTimeout(toastTimer); });
  { const dd = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); el("date").textContent = dd.charAt(0).toUpperCase() + dd.slice(1); }

  /* ---------- état ---------- */
  const sources = (ctx.sources || []).concat(D.DEMO);
  let salle = ctx.getSalle();
  const r0 = D.readyFor(salle, today);
  const BLK = !!ctx.block, AV = !!ctx.avatar, PERSO = !!ctx.perso, SOLO = !PERSO && ctx.pane === "bol";   // SOLO : le bol seul
  let look = PERSO ? D.lookOf(salle) : D.normLook({});
  const state = { ready: r0.v, readyToday: r0.today, override: false, pane: BLK ? "bloc" : AV ? "avatar" : ctx.pane || "recup", board: false, restUntil: 0 };
  /* la séance du jour d'abord, sinon le dernier exemple regardé */
  let src = sources.find(s => s.cycle) || sources.find(s => s.id === ui.src) || sources[0], ses = src.sessions.find(s => s.id === ui.ses) || src.sessions[0], ex = ses.ex.find(e => e.id === ui.ex) || ses.ex[0];
  /* bibliothèque de mouvements : un mouvement choisi devient une démo sans consigne (nom seul, barre à 40 kg) */
  const LIBSRC = { id: "lib", name: "Bibliothèque", lib: true, sessions: [] }, fiches = new Set(ctx.fiches || []);
  const libEx = m => ({ id: m.id, name: m.name, sets: 1, reps: "", kg: null, rpe: 8, motion: m.motion, fixed: true, lift: m.id });
  const libPick = m => { const s = { id: "lib", name: "Bibliothèque", ex: [libEx(m)] }; LIBSRC.sessions = [s]; return s; };
  const lib = { q: "", zone: null, equip: null, only3d: false };
  if (BLK) { src = sources[0]; ses = src.sessions[0]; ex = ses.ex[0]; }
  else if (!AV && !sources.some(s => s.cycle) && ui.src === "lib" && BIB.get(ui.ex) && BIB.get(ui.ex).motion) { src = LIBSRC; ses = libPick(BIB.get(ui.ex)); ex = ses.ex[0]; }
  const zone = () => D.adj(state.ready, state.override);
  /* démo : barre chargée à la série de travail (la plus lourde), sans l'afficher */
  const demo = { kg: BLK && ex.series ? Math.max(0, ...ex.series.map(x => x.kg || 0)) || null : null };
  const info = e => MOTION_INFO[e.motion] || MOTION_INFO.idle;
  const usesBar = m => ["sbalance", "ohs", "pfs", "bsq", "pull", "press", "row", "curl"].includes(m);
  const barKg = e => usesBar(e.motion) ? (BLK && demo.kg ? demo.kg : e.kg ? D.loadFor(e, zone()) : 40) : null;
  /* en quittant : le score saisi juste avant de sortir est gardé */
  bag.push(() => { if (state.readyToday) { const cur = D.readyFor(salle, today); if (!cur.today || cur.v !== state.ready) ctx.saveSalle(D.setReady(salle, today, state.ready)); } });

  /* ---------- moteur ---------- */
  await raf(); if (h.dead) return;
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
  catch (e) { fail("La 3D n'est pas disponible sur ce navigateur."); return; }
  bag.push(() => { renderer.dispose(); renderer.forceContextLoss(); });
  const mobile = Math.min(window.innerWidth, window.innerHeight) < 700 || /iPhone|iPad|Android/i.test(navigator.userAgent);
  let quality = ui.quality !== "auto" ? ui.quality : (ui.q || (mobile ? "mid" : "high"));
  const dprFor = q => Math.min(window.devicePixelRatio || 1, q === "high" ? 2 : q === "mid" ? 1.5 : 1);
  renderer.setPixelRatio(dprFor(quality));
  renderer.shadowMap.enabled = quality !== "low"; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 1, .05, 60);
  const cssVar = n => getComputedStyle(root).getPropertyValue(n).trim();
  /* clair ou sable : tout thème posé sur <html> est clair */
  const applyTheme = () => { const light = !!document.documentElement.dataset.theme; scene.background = new T.Color(cssVar("--bg") || "#191917"); scene.environmentIntensity = light ? .5 : .32; if (room) room.lights.hemi.intensity = hemiBase(); };
  const hemiBase = () => document.documentElement.dataset.theme ? 1.25 : .95;
  let room = null;
  const pm = new T.PMREMGenerator(renderer), envScene = new RoomEnvironment(), env = pm.fromScene(envScene, .04).texture; scene.environment = env; pm.dispose(); bag.push(() => env.dispose());
  await raf(); if (h.dead) return;

  const sfx = createAudio(() => ui.sound); bag.push(() => sfx.dispose());
  const maps = makeMaps(quality === "high" && !mobile ? 1024 : 512); bag.push(() => disposeMaps(maps));
  await raf(); if (h.dead) return;
  const plates = createPlates(); bag.push(() => plates.dispose());
  room = createRoom(maps, plates); room.setQuality(quality); scene.add(room.group); bag.push(() => room.dispose());
  applyTheme();
  await raf(); if (h.dead) return;
  const barbell = createBarbell(plates, maps, sfx); scene.add(barbell.group);
  const props = createProps(); scene.add(props.group); bag.push(() => props.dispose());   // kettlebell, ballon, anneaux : visibles selon le mouvement
  const bowl = createBowl(); bowl.pivot.position.set(STATIONS.bowl.pos[0], .792, STATIONS.bowl.pos[2]); scene.add(bowl.pivot);
  const fx = createParticles(scene, quality === "low" ? 60 : 180, BEAM);
  /* le coin de l'athlète (écran test) : banc et sac à droite du plateau, entre le plateau et le tapis, hors du passage */
  const SAC_POS = [1.61, 0, .57], sac = createSac(D.BAG, maps);   // SAC_POS : le sac lui-même, pour la vue de près
  sac.group.position.set(1.63, 0, .15); sac.group.rotation.y = -Math.PI / 2; sac.set(look); sac.group.visible = PERSO; scene.add(sac.group); bag.push(() => sac.dispose());
  if (room.setRecords) room.setRecords(BLK ? [] : ctx.records || []);
  /* personnage stylisé (salle/hero/, écran test du brief DA) ; s'il ne se charge pas (hors ligne avant mise en cache),
     repli sur l'athlète généré en code. L'autre gabarit se charge à la demande, quand l'éditeur le choisit. */
  const heroOK = { m: false, f: false };
  const wantHero = sex => loadHero(sex).then(() => { heroOK[sex] = true; return true; }, e => { console.warn("Salle : personnage stylisé indisponible, repli sur l'athlète procédural", e); return false; });
  await wantHero(look.sex); if (h.dead) return;
  const createAthlete = l => heroOK[l.sex] ? createHeroAthlete(l) : createProcAthlete(l);
  let athlete = createAthlete(look); scene.add(athlete.group);
  athlete.setInk(cssVar("--ink") || "#1E2328");
  bag.push(() => { athlete.dispose(); barbell.dispose(); bowl.dispose(); fx.dispose(); });
  /* ombres de contact sous les pieds */
  const footT = softDisc(64, .05, 1), footM = new T.MeshBasicMaterial({ map: footT, color: 0, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const feet = [0, 1].map(() => { const m = new T.Mesh(new T.PlaneGeometry(.34, .44), footM.clone()); m.rotation.x = -Math.PI / 2; scene.add(m); return m; });
  bag.push(() => { feet.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); footT.dispose(); footM.dispose(); });
  let backPlate = null, backPlateKg = null;

  /* ---------- données vivantes : bol, tableau ---------- */
  let bowlState = null;
  function computeBowl() { const h = ctx.history(salle); return D.bowlSlots({ days: h.days, today, weeks: 5, target: h.target, since: h.since }); }
  function refreshBowl(animate) {
    const next = computeBowl();
    if (animate && bowlState) { const i = next.slots.findIndex((s, k) => s === "g" && bowlState.slots[k] !== "g"); bowl.set(next.slots, next.weeks); if (i >= 0) bowl.mend(i); }
    else bowl.set(next.slots, next.weeks);
    const prev = bowlState; bowlState = next; renderBowl(); return { prev, next };
  }
  function refreshBoard() {
    const z = zone(), d = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    if (src.cycle || src.lib || BLK || AV) { room.setBoard({ title: d.charAt(0).toUpperCase() + d.slice(1), sub: "Perf Lab", lines: [], foot: "" }); return; }   // jamais la séance de la Programmation au tableau
    const lines = ses.board ? ses.board.map(l => { const e = l.ex && ses.ex.find(x => x.id === l.ex); return { t: l.t, s: l.s, done: false, cur: e ? e === ex : false }; })
      : ses.ex.map(e => { const kg = D.loadFor(e, z), n = D.setsFor(e, z); return { t: e.name, s: n + " × " + e.reps + (kg ? " · " + fmt(kg) + " kg" : ""), done: false, cur: e === ex }; });
    room.setBoard({ title: d.charAt(0).toUpperCase() + d.slice(1), sub: src.name + (ses.name && ses.name !== src.name ? " · " + ses.name : "") + (ses.week ? " · semaine " + ses.week : ""), lines,
      foot: (state.readyToday ? "Récupération " + state.ready + " · " : "Récupération à saisir · ") + (state.override ? "séance prévue conservée" : z.name.toLowerCase()) });
  }

  /* ---------- scène vivante ---------- */
  const V = a => new T.Vector3(a[0], a[1], a[2]);
  const stationOf = () => info(ex).station, stationPos = () => V(STATIONS[stationOf()].pos);
  const cam = { az: Math.PI / 2, pol: Math.PI / 2 - .02, r: 5.2, target: new T.Vector3(0, 1, 0) }, goal = { az: .62, pol: 1.2, r: 4.4, target: new T.Vector3(0, 1, 0) };
  const viewStation = () => state.board ? "board" : state.pane === "bol" ? "bowl" : stationOf();
  function goalTo(name) { const s = STATIONS[name], c = !AV && name === stationOf() && info(ex).cam || s.cam;   // certains mouvements ont leur cadrage (corps bas sous le rig, cible en hauteur)
    goal.az = c.az; goal.pol = c.pol; goal.r = c.r; goal.target.set(s.pos[0], c.ty, s.pos[2]);
    if (c.tyLow != null && (root.clientWidth || window.innerWidth) < 900 && !sheet.classList.contains("min")) goal.target.y = c.tyLow;   // téléphone, panneau ouvert : l'athlète en entier d'abord
    if (AV && name === stationOf()) { goal.az = .35; goal.pol = 1.45; goal.r = 4.3; goal.target.y = .86;   // éditeur : l'athlète en pied, de trois quarts face
      if (avState.tab === "tenue" && !sheet.classList.contains("min")) { const c = CAT_CAM[avState.cat]; if (c) { goal.target.y = c[0]; goal.r = c[1]; goal.az = c[2]; goal.pol = c[3]; } if (avState.back && avState.cat === "haut") goal.az += Math.PI - .5; }   // vestiaire : la caméra va sur la pièce essayée
      if (sac && avState.tab === "sac") {   // onglet Sac : l'athlète et son sac, ou le sac de près
        if (avState.zoom) { goal.az = -.9; goal.pol = 1.25; goal.r = 1.35; goal.target.set(SAC_POS[0], SAC_POS[1] + .36, SAC_POS[2] - .08); }
        else { goal.az = .2; goal.r = 5.9; goal.target.set(.8, 1.0, .3); } } }
  }
  const CAT_CAM = { haut: [1.52, 1.75, .3, 1.45], bas: [.75, 2.6, .35, 1.45], chaussettes: [.45, 1.25, .75, 1.3], chaussures: [.3, 1.2, .8, 1.2] };   // [hauteur visée, distance, azimut, site]
  let exT = 0, popT = 1, curMotion = ex.motion, resting = false, frozen = null;
  const intro = { t: reduce || BLK || AV ? 1 : 0, start: null };   // en plein entraînement, pas d'intro
  function updateLoads(silent) {
    const kg = barKg(ex); if (kg) barbell.setLoad(kg, silent); else if (barbell.load == null) barbell.setLoad(60, true);
    const pk = D.plateFor(ex, zone());
    if (pk !== backPlateKg) { if (backPlate) { athlete.group.remove(backPlate); backPlate = null; } backPlateKg = pk; if (pk) { backPlate = plates.mesh(pk); athlete.group.add(backPlate); } }
  }
  function selectExercise(e, fromUser) {
    if (e === ex && !fromUser) return;
    const prev = stationOf(); ex = e; ui.src = src.id; ui.ses = ses.id; ui.ex = e.id; saveUI(); exT = 0; state.restUntil = 0;
    athlete.crossfade(.5);
    if (stationOf() !== prev) { popT = 0; fx.burst(stationPos().add(new T.Vector3(0, .05, 0)), 60, .9); sfx.thud(); }
    updateLoads(false); goalTo(viewStation()); renderHUD(); renderSession(); refreshBoard();
  }
  const cold = new T.Color(0x6f9bff), mid = new T.Color(0xfff2e0), warm = new T.Color(0xffb066), tmpC = new T.Color();
  function lightForReady(dt) {
    const v = state.ready / 100, L = room.lights;
    if (v < .5) tmpC.copy(cold).lerp(mid, v / .5); else tmpC.copy(mid).lerp(warm, (v - .5) / .5);
    L.key.color.lerp(tmpC, Math.min(1, dt * 6)); room.M.lamp.emissive.copy(L.key.color);
    const k = smooth(intro.t * 1.4);
    L.key.intensity = lerp(.8, lerp(3.6, 7.2, v), k); L.hemi.intensity = lerp(.35, hemiBase(), k); L.sun.intensity = lerp(.5, lerp(1.5, 2.5, v), k);
    room.M.lamp.emissiveIntensity = lerp(.6, lerp(1.4, 2.8, v), k);
  }

  /* ---------- qualité adaptative ---------- */
  const perf = { n: 0, t: 0, low: 0, fps: 60 };
  function setQuality(q, auto) {
    quality = q; if (auto) { ui.q = q; saveUI(); }
    renderer.setPixelRatio(dprFor(q)); renderer.shadowMap.enabled = q !== "low"; room.setQuality(q); fx.setDust(true); resize();
    scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
    renderQuality();
  }
  function watchPerf(dt) {
    perf.n++; perf.t += dt;
    if (perf.t < 2) return;
    perf.fps = perf.n / perf.t; perf.n = 0; perf.t = 0; root.dataset.fps = perf.fps.toFixed(0); root.dataset.quality = quality;
    if (ui.quality !== "auto" || intro.t < 1 || document.hidden) return;
    perf.low = perf.fps < 42 ? perf.low + 1 : 0;
    const i = QUALITIES.indexOf(quality);
    if (perf.low >= 2 && i < QUALITIES.length - 1) { perf.low = 0; setQuality(QUALITIES[i + 1], true); }
  }

  /* ---------- boucle ---------- */
  let lastT = 0, snap = false; const tmp = new T.Vector3(), tmp2 = new T.Vector3(), X1 = new T.Vector3(1, 0, 0), barRest = new T.Vector3(0, .04 + BODY.plateR, .62), barPos = new T.Vector3().copy(barRest);
  let dragging = false, lastInput = 0, distMul = 1, lastS = null, clockAcc = 9;
  function frame() {
    if (h.dead) return; frameId = requestAnimationFrame(frame);
    const now = performance.now(); let dt = Math.min((now - (lastT || now)) / 1000, .05); lastT = now; if (!(dt > 0)) dt = .016;
    if (intro.start === null) intro.start = now;
    if (intro.t < 1) { intro.t = Math.min(1, (now - intro.start) / 3000); if (intro.t > .62) $(".sl-intro").classList.add("gone"); if (intro.t >= 1) introDone(); }
    const z = zone(), rest = now < state.restUntil;
    if (rest !== resting) { resting = rest; athlete.crossfade(.6); exT = 0; }
    const motion = rest || SOLO ? "idle" : ex.motion;
    if (motion !== curMotion) curMotion = motion;
    exT += dt * z.tempo / (MOTION_INFO[motion] || MOTION_INFO.idle).dur;
    if (frozen != null) exT = frozen;
    const t = exT % 1, o = MOTIONS[motion](t), S = solve(o); lastS = S;
    const breath = Math.sin(now * .0021) * .5 + .5;
    athlete.update(S, dt, breath); athlete.group.visible = !SOLO; if (SOLO) feet.forEach(f => { f.visible = false; });
    const sp = stationPos(), rot = STATIONS[stationOf()].rot || 0, rc = Math.cos(rot), rs = Math.sin(rot); athlete.group.position.copy(sp); athlete.group.rotation.y = rot;   // rot : l'athlète fait face à la cible du rig
    props.group.position.copy(sp); props.group.rotation.y = rot; props.update(o, S);
    popT = Math.min(1, popT + dt * 3.2); const pop = popT < 1 ? lerp(.82, 1, 1 - Math.pow(1 - popT, 3)) : 1;
    const flat = 1 - smooth(seg(intro.t, .18, .82));
    athlete.setFlat(flat, pop); props.group.scale.x = lerp(1, .03, flat);
    if (backPlate) { backPlate.visible = !!o.backPlate; if (o.backPlate) { const J = S.J; backPlate.position.set(0, lerp(J.P[1], J.C[1], .55) + .135, lerp(J.P[2], J.C[2], .55)); backPlate.quaternion.setFromUnitVectors(X1, tmp.set(0, Math.sin(o.phi), -Math.cos(o.phi))); } }
    /* barre : dans les mains, sinon posée devant le plateau */
    let heldY = null;
    if (o.bar) { const g0 = athlete.joints.grip[0], g1 = athlete.joints.grip[1]; tmp.set((g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2, (g0[2] + g1[2]) / 2).add(sp); heldY = tmp.y; } else { tmp.copy(barRest); if ((MOTION_INFO[motion] || {}).clear) tmp.z = 1.05; }   // kettlebell : la barre posée s'écarte
    barPos.lerp(tmp, snap ? 1 : Math.min(1, dt * (o.bar && barPos.distanceToSquared(tmp) < .0004 ? 60 : 9)));
    barbell.group.position.copy(barPos); barbell.group.scale.x = lerp(1, .03, flat); barbell.step(dt, heldY != null ? barPos.y : null);
    barbell.group.visible = !(AV && !o.bar);   // éditeur : la barre posée ne masque pas les chaussures
    /* ombres de contact */
    for (let i = 0; i < 2; i++) { const a = S.J.ankle[i], h = Math.max(0, a[1] - .07); feet[i].position.set(sp.x + a[0] * rc + (a[2] + .06) * rs, sp.y + .006, sp.z - a[0] * rs + (a[2] + .06) * rc); feet[i].material.opacity = .5 * Math.max(0, 1 - h / .5) * (1 - flat); feet[i].scale.setScalar(1 + h * 1.5); }
    bowl.step(dt, state.pane === "bol"); fx.step(dt, reduce); lightForReady(dt);
    clockAcc += dt; if (clockAcc > .2) { clockAcc = 0; room.tick(new Date(), rest ? (state.restUntil - now) / 1000 : 0); }
    const vs = viewStation(), L = room.lights; tmp2.set(STATIONS[vs].pos[0], vs === "bowl" ? .76 : .8, STATIONS[vs].pos[2]);
    if (vs === "board") tmp2.set(STATIONS.platform.pos[0], .8, STATIONS.platform.pos[2]);
    L.key.target.position.lerp(tmp2, Math.min(1, dt * 3)); L.key.position.lerp(tmp.copy(tmp2).add(V([1.4, 3.15, 2.4])), Math.min(1, dt * 3));
    /* caméra */
    if (intro.t < 1) { const k = smooth(seg(intro.t, .25, 1)), s = STATIONS.platform.cam; cam.az = lerp(Math.PI / 2, s.az, k); cam.pol = lerp(Math.PI / 2 - .02, s.pol, k); cam.r = lerp(5.4, s.r, k); cam.target.set(0, lerp(1.05, s.ty, k), 0); }
    else {
      const f = Math.min(1, dt * 3.2); let dA = goal.az - cam.az; while (dA > Math.PI) dA -= 2 * Math.PI; while (dA < -Math.PI) dA += 2 * Math.PI;
      cam.az += dA * f; cam.pol += (goal.pol - cam.pol) * f; cam.r += (goal.r - cam.r) * f; cam.target.lerp(goal.target, f);
      if (!reduce && !dragging && !state.board && now - lastInput > 7000) goal.az += dt * .04;
    }
    if (snap) { cam.az = goal.az; cam.pol = goal.pol; cam.r = goal.r; cam.target.copy(goal.target); L.key.target.position.copy(tmp2); L.key.position.copy(tmp2).add(V([1.4, 3.15, 2.4])); snap = false; }
    const rr = cam.r * distMul;
    camera.position.set(cam.target.x + rr * Math.sin(cam.pol) * Math.sin(cam.az), cam.target.y + rr * Math.cos(cam.pol), cam.target.z + rr * Math.sin(cam.pol) * Math.cos(cam.az));
    camera.lookAt(cam.target);
    renderer.render(scene, camera);
    watchPerf(dt);
  }
  function introDone() { root.classList.remove("intro-on"); sheet.classList.remove("away"); $(".sl-intro").classList.add("gone"); goalTo(viewStation()); }
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
    distMul = w / h < .75 ? 1.5 : w / h < 1.1 ? 1.2 : 1;
    if (w >= 900) camera.setViewOffset(w, h, Math.round(w * .13), 0, w, h); else camera.setViewOffset(w, h, 0, Math.round(h * (sheet.classList.contains("min") ? .03 : BLK ? .07 : AV ? .25 : state.pane === "seance" ? .22 : .15)), w, h);
    camera.updateProjectionMatrix();
  }
  on(window, "resize", resize); resize();

  /* ---------- caméra : orbite, pincement, double tap, clavier ---------- */
  const pointers = {}; let lastTap = 0, pinch0 = null, moved = 0;
  const skipIntro = () => { if (intro.t < 1) { intro.t = 1; introDone(); } };
  on(canvas, "pointerdown", e => {
    sfx.unlock(); skipIntro(); pointers[e.pointerId] = { x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (x) { }
    dragging = true; moved = 0; lastInput = performance.now();
    const ids = Object.keys(pointers); if (ids.length === 2) { const a = pointers[ids[0]], b = pointers[ids[1]]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), r: goal.r }; }
  });
  on(canvas, "pointermove", e => {
    const p = pointers[e.pointerId]; if (!p) return; lastInput = performance.now();
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    const ids = Object.keys(pointers);
    if (ids.length === 1) { goal.az -= dx * .0075; goal.pol = Math.max(.3, Math.min(1.5, goal.pol - dy * .006)); }
    else if (ids.length === 2 && pinch0) { const a = pointers[ids[0]], b = pointers[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y); goal.r = Math.max(1.3, Math.min(9, pinch0.r * pinch0.d / Math.max(d, 1))); }
  });
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function tapPick(e) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(bowl.mesh).length) { showPane("bol"); return; }
    if (PERSO && !AV && !BLK && ray.intersectObjects(sac.pick, false).length) { location.hash = "#/salle/avatar"; return; }   // vitrine : toucher le sac ouvre « Ton athlète »
    if (AV && ray.intersectObjects(sac.pick, false).length) { sfx.click(); if (avState.tab !== "sac") { avState.tab = "sac"; avIdle(); avState.zoom = true; } else avState.zoom = !avState.zoom; goalTo(viewStation()); renderAvatar(); return; }
    if (lastS && !SOLO) { const J = lastS.J, c = tmp.set(J.P[0], (J.P[1] + J.C[1]) / 2, (J.P[2] + J.C[2]) / 2).add(athlete.group.position);
      if (ray.ray.distanceSqToPoint(c) < .2) { const g = lastS.pose.bar ? barPos.clone() : c.clone(); fx.burst(g, 50, .8); sfx.chalk(); } }
  }
  const up = e => {
    delete pointers[e.pointerId]; if (Object.keys(pointers).length < 2) pinch0 = null;
    if (!Object.keys(pointers).length) { dragging = false; if (moved < 8) { const now = performance.now(); if (now - lastTap < 320) goalTo(viewStation()); else tapPick(e); lastTap = now; } }
  };
  on(canvas, "pointerup", up); on(canvas, "pointercancel", up);
  on(canvas, "wheel", e => { e.preventDefault(); lastInput = performance.now(); goal.r = Math.max(1.3, Math.min(9, goal.r * (1 + e.deltaY * .001))); }, { passive: false });
  on(canvas, "keydown", e => {
    const k = e.key; lastInput = performance.now(); skipIntro();
    if (k === "ArrowLeft") goal.az -= .15; else if (k === "ArrowRight") goal.az += .15;
    else if (k === "ArrowUp") goal.pol = Math.max(.3, goal.pol - .1); else if (k === "ArrowDown") goal.pol = Math.min(1.5, goal.pol + .1);
    else if (k === "+" || k === "=") goal.r = Math.max(1.3, goal.r * .88); else if (k === "-" || k === "_") goal.r = Math.min(9, goal.r / .88);
    else if (k === "0" || k === "Home") goalTo(viewStation()); else return;
    e.preventDefault();
  });

  /* ---------- rendu de l'interface ---------- */
  const ZCSS = { rouge: "var(--sl-red)", jaune: "var(--sl-yellow)", vert: "var(--sl-green)" };
  function renderHUD() {
    const z = zone(), kg = D.loadFor(ex, z), pk = D.plateFor(ex, z), L = $(".sl-exload");
    $(".sl-exname").textContent = ex.name;
    L.hidden = $(".sl-exmeta").hidden = !!ex.fixed || AV;   // Programmation : le nom du mouvement seulement
    if (ex.fixed) return;
    if (kg) L.innerHTML = (kg !== ex.kg ? "<s>" + fmt(ex.kg) + "</s>" : "") + fmt(kg) + " kg";
    else if (pk) L.innerHTML = (pk !== ex.plate ? "<s>" + ex.plate + "</s>" : "") + "Disque de " + pk + " kg";
    else L.textContent = ex.free ? "Charge libre" : "Poids du corps";
    $(".sl-exmeta").textContent = (D.setsFor(ex, z) + " × " + ex.reps + ", RPE cible " + D.rpeFor(ex, z)) + (ex.motion === "idle" ? " · sans animation 3D" : "");
    $(".sl-exhud").style.visibility = state.pane === "bol" && !state.board ? "hidden" : "visible";
  }
  function renderRecup() {
    const v = state.ready, zk = D.zoneKey(v), z = D.ZONES[zk], th = $(".sl-thermo");
    el("rv").textContent = v; $(".sl-thumb").style.left = v + "%";
    el("rlabel").textContent = state.readyToday ? "score de récupération Athlytic du jour" : r0.d ? "dernier score connu : saisis celui du jour" : "saisis ton score de récupération Athlytic du jour";
    th.setAttribute("aria-valuenow", v); th.setAttribute("aria-valuetext", v + " sur 100, " + z.name.toLowerCase());
    $(".sl-dot").style.background = ZCSS[zk]; $(".sl-zname").textContent = z.name;
    el("ztext").textContent = ex.fixed ? "Le thermostat règle la lumière de la salle. Ta séance, elle, ne change pas." : state.override ? "Séance prévue conservée, sans ajustement. Ton choix prime sur la suggestion." : z.text;
    el("ovr").closest(".sl-switch").hidden = !!ex.fixed;
  }
  function renderQuality() { act("quality").textContent = "Rendu : " + (ui.quality === "auto" ? "automatique (" + QLABEL[quality] + ")" : QLABEL[quality]); }
  let saveT = null; bag.push(() => clearTimeout(saveT));
  function setReady(v) {
    v = Math.max(0, Math.min(100, Math.round(v))); if (v === state.ready && state.readyToday) return;
    const prev = D.zoneKey(state.ready); state.ready = v; state.readyToday = true;
    sfx.tick(v % 10 === 0); if (D.zoneKey(v) !== prev) sfx.click();
    if (navigator.vibrate && v % 5 === 0) { try { navigator.vibrate(5); } catch (e) { } }
    renderRecup(); renderHUD(); updateLoads(false); renderSession();
    clearTimeout(saveT); saveT = setTimeout(() => { salle = D.setReady(salle, today, state.ready); ctx.saveSalle(salle); refreshBoard(); }, 500);
  }
  {
    const th = $(".sl-thermo"); let drag = false; const val = e => { const r = th.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
    on(th, "pointerdown", e => { drag = true; try { th.setPointerCapture(e.pointerId); } catch (x) { } sfx.unlock(); setReady(val(e)); });
    on(th, "pointermove", e => { if (drag) setReady(val(e)); }); on(th, "pointerup", () => { drag = false; }); on(th, "pointercancel", () => { drag = false; });
    on(th, "keydown", e => { const st = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
      if (st) { sfx.unlock(); setReady(state.ready + st); e.preventDefault(); } else if (e.key === "Home") { setReady(0); e.preventDefault(); } else if (e.key === "End") { setReady(100); e.preventDefault(); } });
    on(el("ovr"), "change", e => { state.override = e.target.checked; sfx.click(); renderRecup(); renderHUD(); updateLoads(false); renderSession(); refreshBoard(); });
  }
  function renderSession() {
    if (BLK) { renderBlock(); return; }
    if (AV) { renderAvatar(); return; }
    renderLib();
  }
  /* ---------- bibliothèque : recherche, filtres, résultats ---------- */
  const photo = id => window.MV_IMG ? window.MV_IMG.src(id) : null;
  const mvRow = (id, name, sub, has3d, cur, attr, fiche) => `<div class="sl-mv">${attr === "data-mv" && photo(id) ? `<button class="sl-ph" data-ph="${esc(id)}" aria-label="Voir la photo : ${esc(name)}"><img src="${photo(id)}" alt="" loading="lazy" decoding="async"></button>` : ""}<button class="sl-mvb" ${attr}="${esc(id)}" aria-pressed="${cur}"${has3d || fiche || photo(id) ? "" : ' aria-disabled="true"'}>
      <span class="sl-mvt"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>${has3d ? '<span class="sl-3d">3D</span>' : ""}</button>${fiche ? `<a class="sl-fiche" href="#/cf/m/${encodeURIComponent(id)}" aria-label="Fiche de ${esc(name)}">Fiche</a>` : ""}</div>`;
  function renderLib() {
    const chip = (k, v, label) => `<button class="sl-chip" data-f="${k}" data-val="${v}" aria-pressed="${k === "only3d" ? lib.only3d : lib[k] === v}">${esc(label)}</button>`;
    el("fz").innerHTML = chip("only3d", "1", "En 3D") + Object.keys(BIB.ZONES).map(z => chip("zone", z, BIB.ZONES[z])).join("");
    el("fe").innerHTML = BIB.EQUIP_CHIPS.map(e => chip("equip", e, BIB.EQUIP[e])).join("");
    act("qclear").hidden = !lib.q;
    const r = BIB.search(lib.q, lib), plainView = !lib.q.trim() && !lib.zone && !lib.equip && !lib.only3d, day = sources.find(s => s.cycle);
    let html = "";
    if (plainView && day) html += `<p class="sl-lsec">Ta séance du jour · à cocher dans « Ta semaine »</p>` + day.sessions[0].ex.map(e => mvRow(e.id, e.name, "", e.motion !== "idle", e === ex, "data-ex", false)).join("") + `<p class="sl-lsec">Tous les mouvements</p>`;
    html += r.items.map(({ m, why }) => mvRow(m.id, m.name, (why ? why.charAt(0).toUpperCase() + why.slice(1) + " · " : "") + BIB.describe(m), !!m.motion, src.lib && ex.id === m.id, "data-mv", fiches.has(m.id))).join("");
    el("exs").innerHTML = html;
    const n = r.items.length, n3 = r.items.filter(x => x.m.motion).length;
    el("snote").textContent = r.empty ? "Aucun mouvement trouvé. Essaie une zone, un matériel ou un nom : « dos », « haltères », « squat »."
      : r.of ? "À la place de « " + r.of.name + " » :"
      : r.loose ? "Aucun mouvement ne répond à tout. Les plus proches :"
      : n + " mouvement" + (n > 1 ? "s" : "") + " · " + n3 + " en 3D";
  }
  /* photo en grand ; un mouvement sans animation ni fiche s'ouvre directement ici */
  function showPhoto(m) {
    const d = $(".sl-photo");
    d.innerHTML = `<figure><img src="${photo(m.id)}" alt="${esc(m.name)}, démonstration en photo"><figcaption><b>${esc(m.name)}</b><small>${esc(BIB.describe(m))}</small></figcaption></figure><div class="sl-phb">${m.motion ? `<button class="sl-ghost" data-ph3d="${esc(m.id)}">Voir en 3D</button>` : ""}<button class="sl-ghost" data-phx>Fermer</button></div>`;
    d.showModal();
  }
  on($(".sl-photo"), "click", e => { const d = $(".sl-photo"), b = e.target.closest("[data-ph3d]"); if (b) { d.close(); playMove(BIB.get(b.dataset.ph3d)); } else if (e.target === d || e.target.closest("[data-phx]")) d.close(); });
  function playMove(m) {
    if (!m.motion) { if (fiches.has(m.id)) location.hash = "#/cf/m/" + encodeURIComponent(m.id); else if (photo(m.id)) showPhoto(m); else toast("Pas encore d'animation 3D pour ce mouvement."); return; }
    src = LIBSRC; ses = libPick(m); selectExercise(ses.ex[0], true);
    const part = BIB.PARTIAL[m.id]; if (part) toast("L'animation montre la première partie du mouvement (" + part + ").");
  }
  { const q = el("q"); let leaveT = null; bag.push(() => clearTimeout(leaveT));
    /* téléphone : pendant la saisie, le panneau monte en haut de l'écran pour que les résultats restent au-dessus du clavier */
    const vv = window.visualViewport, fit = () => { root.style.setProperty("--sl-vvh", Math.round(vv ? vv.height : window.innerHeight) + "px"); if (root.classList.contains("sl-searching")) window.scrollTo(0, 0); };
    const searching = v => { clearTimeout(leaveT); if (v && sheet.classList.contains("min")) setMin(false); root.classList.toggle("sl-searching", v); if (v) { fit(); sheet.scrollTop = 0; } };
    if (vv) { on(vv, "resize", fit); on(vv, "scroll", fit); }
    on(q, "focus", () => searching(true));
    on(q, "blur", () => { leaveT = setTimeout(() => searching(false), 250); });   // le toucher d'un résultat doit arriver avant que le panneau ne redescende
    on(q, "input", () => { lib.q = q.value; renderLib(); });
    on(q, "keydown", e => { if (e.key === "Enter") q.blur(); });
    on(act("qclear"), "click", () => { q.value = lib.q = ""; renderLib(); q.focus(); });
    const toggle = e => { const b = e.target.closest("[data-f]"); if (!b) return; sfx.unlock(); sfx.click(); const k = b.dataset.f;
      if (k === "only3d") lib.only3d = !lib.only3d; else lib[k] = lib[k] === b.dataset.val ? null : b.dataset.val; renderLib(); };
    on(el("fz"), "click", toggle); on(el("fe"), "click", toggle);
    on(el("exs"), "click", e => { const ph = e.target.closest("[data-ph]"); if (ph) { showPhoto(BIB.get(ph.dataset.ph)); return; }
      const b = e.target.closest("[data-ex],[data-mv]"); if (!b) return; sfx.unlock(); sfx.click(); q.blur(); searching(false);
      if (b.dataset.mv) { playMove(BIB.get(b.dataset.mv)); return; }
      const day = sources.find(s => s.cycle); src = day; ses = day.sessions[0]; selectExercise(ses.ex.find(x => x.id === b.dataset.ex), true); });
  }

  /* ---------- démo : l'athlète montre le mouvement ; choix de la charge sur la barre ---------- */
  const PARTIAL = { snatch: "tirage d'arraché", clean: "tirage d'épaulé", clean_and_jerk: "tirage d'épaulé", power_snatch: "tirage d'arraché", power_clean: "tirage d'épaulé" };
  /* démo : une seule ligne, et seulement quand l'animation ne montre qu'une partie du mouvement */
  function renderBlock() {
    const part = PARTIAL[ex.lift];
    el("bnote").textContent = part ? "L'animation montre la première partie du mouvement (" + part + ")." : "";
    sheet.hidden = !part;
  }

  /* ---------- éditeur « Ton athlète » ---------- */
  const SKIN_N = ["Très clair", "Clair", "Mat", "Hâlé", "Brun", "Foncé"], HAIR_N = ["Noir", "Châtain foncé", "Châtain", "Blond", "Gris"];
  const CLOTH_N = D.LOOK.clothNames, SOLE_N = ["Blanche", "Noire", "Gomme"];
  const STYLE_N = { court: "Court", degrade: "Dégradé", ras: "Rasé", chignon: "Queue-de-cheval", chignons: "Chignons", long: "Mi-longs" }, BEARD_N = { non: "Sans", courte: "Courte", pleine: "Pleine" };
  const SEX_N = { m: "Homme", f: "Femme" }, RENDER_N = { cel: "Cel-shading", mixte: "Mixte" };
  const avState = { tab: "corps", zoom: false, cat: "haut", back: false };
  const avIdle = () => { if (ex.motion !== "idle") { ex.motion = "idle"; athlete.crossfade(.5); exT = 0; updateLoads(true); } };   // le sac est à côté du plateau : l'athlète y revient
  const lockSvg = svg("lock");
  const swatches = (k, list, names) => `<div class="sl-sw-row" role="radiogroup" aria-label="${esc(AVL[k])}">${list.map((c, i) =>
    `<button class="sl-swatch" role="radio" data-k="${k}" data-val="${c}" aria-checked="${look[k] === c}" aria-label="${esc(names[i])}" style="--c:${c}"></button>`).join("")}</div>`;
  const chips = (k, list, names) => `<div class="sl-row" role="radiogroup" aria-label="${esc(AVL[k])}">${list.map(v =>
    `<button class="sl-chip" role="radio" data-k="${k}" data-val="${v}" aria-checked="${look[k] === v}">${esc(names[v])}</button>`).join("")}</div>`;
  const slider = (k, lo, hi) => `<label class="sl-slider"><span class="sl-slab">${esc(AVL[k])}</span>
    <input type="range" min="0" max="100" step="1" data-k="${k}" value="${Math.round(look[k] * 100)}" aria-valuetext="${esc(lo)} à ${esc(hi)} : ${Math.round(look[k] * 100)} %">
    <span class="sl-sends"><span>${esc(lo)}</span><span>${esc(hi)}</span></span></label>`;
  const AVL = { ink: "Imprimé", build: "Carrure", muscle: "Musculature", waist: "Tour de taille", skin: "Teint", hairStyle: "Coupe", hair: "Couleur des cheveux", beard: "Barbe", tee: "Couleur du haut", shorts: "Couleur du bas", shoe: "Tige", sole: "Semelle", gear: "Équipement", capColor: "Casquette", sex: "Personnage", render: "Rendu", bagColor: "Couleur du sac", teePrint: "Motif du haut", socks: "Couleur des chaussettes", trim: "Liserés et détails" };
  const AV_MOVES = [["idle", "Au repos"], ["bsq", "Squat"], ["press", "Développé"], ["pullup", "Traction"]];
  function renderAvatar() {
    root.querySelectorAll("[data-avtab]").forEach(b => b.setAttribute("aria-selected", b.dataset.avtab === avState.tab));
    const t = avState.tab, lab = k => `<p class="sl-slab">${esc(AVL[k])}</p>`;
    const hero = !!athlete.hero, styles = hero ? heroStyles(look.sex) : D.LOOK.hairStyle.slice(0, 4);
    el("avbody").innerHTML = t === "corps"
      ? `${lab("sex")}${chips("sex", D.LOOK.sex, SEX_N)}${lab("render")}${chips("render", D.LOOK.render, RENDER_N)}
         <p class="sl-slab">Aperçu</p><div class="sl-row" role="radiogroup" aria-label="Aperçu">${AV_MOVES.map(([m, n]) => `<button class="sl-chip" role="radio" data-move="${m}" aria-checked="${ex.motion === m}">${n}</button>`).join("")}</div>
         <p class="sl-note">Écran test du nouveau personnage : choisis le rendu que tu préfères. La taille reste fixe, c'est elle qui garde les mains sur la barre et les pieds au sol.</p>`
      : t === "visage"
      ? `${lab("skin")}${swatches("skin", D.LOOK.skin, SKIN_N)}${lab("hairStyle")}${chips("hairStyle", styles, STYLE_N)}
         ${lab("hair")}${swatches("hair", D.LOOK.hair, HAIR_N)}${look.sex === "f" && hero ? "" : lab("beard") + chips("beard", hero ? ["non", "pleine"] : D.LOOK.beard, BEARD_N)}`
      : t === "sac"
      ? `<div class="sl-row"><button class="sl-chip" data-zoom aria-pressed="${avState.zoom}">${avState.zoom ? "Revenir à l'athlète" : "Voir le sac de près"}</button></div>
         ${lab("bagColor")}${swatches("bagColor", D.BAG.colors, D.BAG.colorNames)}
         <p class="sl-slab">Patchs · ${look.patches.length} sur ${D.BAG.slots} emplacements</p>
         <div class="sl-patches" role="group" aria-label="Patchs">${D.BAG.patches.map(p => `<button class="sl-patch" data-patch="${p.id}" aria-pressed="${look.patches.includes(p.id)}"${p.won ? "" : ' aria-disabled="true"'}>
           <img src="${patchURL(p)}" alt="" width="64" height="64"><span>${esc(p.name)}</span>${p.won ? "" : `<span class="sl-lock">${lockSvg}${esc(p.cond)}</span>`}</button>`).join("")}</div>
         <p class="sl-slab">Sortis du sac</p>
         <div class="sl-wrap" role="group" aria-label="Objets du sac">${D.BAG.items.map(o => o.won
           ? `<button class="sl-chip" data-item="${o.id}" aria-pressed="${look.items.includes(o.id)}">${esc(o.name)}</button>`
           : `<button class="sl-chip" data-item="${o.id}" aria-disabled="true">${lockSvg}${esc(o.name)} · ${esc(o.cond)}</button>`).join("")}</div>
         <p class="sl-note">Écran test : les déblocages sont simulés. Touche le sac pour le voir de près.</p>`
      : vestiaire();
  }
  /* ---------- vestiaire : rayons, pièces en vitrine, coloris de la pièce portée ---------- */
  function vestiaire() {
    const W = D.WARDROBE, lab = k => `<p class="sl-slab">${esc(AVL[k])}</p>`;
    const rail = `<div class="sl-row sl-cats" role="tablist" aria-label="Rayons">${W.cats.concat([["tenues", "Tenues complètes"]]).map(([id, n]) => `<button class="sl-chip" role="tab" data-cat="${id}" aria-selected="${avState.cat === id}">${n}</button>`).join("")}</div>`;
    if (avState.cat === "tenues") {
      return rail + `<div class="sl-shop" role="group" aria-label="Tenues complètes">${W.presets.map(p => { const l = p.look, on = Object.keys(l).every(k => look[k] === l[k]);
        const top = W.items.find(x => x.set && x.cat === "haut" && x.set.top === l.top && x.set.teePrint === l.teePrint) || W.items[0], bot = W.items.find(x => x.set && x.cat === "bas" && x.set.bottom === l.bottom && x.set.shortsPrint === l.shortsPrint);
        const L = { ...look, ...l };
        return `<div class="sl-card${on ? " on" : ""}"><button class="sl-pic" data-preset="${p.id}" aria-pressed="${on}" aria-label="Enfiler la tenue ${esc(p.name)}">
          <span class="sl-duo"><img src="${flatURL(top, L)}" alt=""><img src="${bot ? flatURL(bot, L) : ""}" alt=""></span>${on ? "<i>Portée</i>" : ""}</button>
          <p class="sl-ptitle">Tenue complète | ${esc(p.name)}</p><p class="sl-pnote">${esc([top.type, bot && bot.type].filter(Boolean).join(" · "))}</p></div>`; }).join("")}</div>
        <p class="sl-note">Un point de départ : une fois la tenue enfilée, chaque pièce et chaque coloris se changent dans les rayons.</p>`;
    }
    const items = W.items.filter(it => it.cat === avState.cat && (!it.sex || it.sex === look.sex));
    const worn = items.filter(it => it.won && D.wearing(look, it)), keys = []; worn.forEach(it => it.colors.slice(1).forEach(k => { if (!keys.includes(k)) keys.push(k); }));
    const printed = avState.cat === "haut" && look.top !== "none" && look.teePrint !== "uni" || avState.cat === "bas" && look.shortsPrint === "numero";
    return `${rail}
      ${avState.cat === "haut" ? `<div class="sl-row"><button class="sl-chip" data-back aria-pressed="${avState.back}">${avState.back ? "Voir de face" : "Voir le dos"}</button></div>` : ""}
      <div class="sl-shop" role="group" aria-label="Pièces du rayon">${items.map(it => { const on = it.won && D.wearing(look, it), k = it.colors[0], cur = k ? look[k] : null;
        return `<div class="sl-card${on ? " on" : ""}${it.won ? "" : " locked"}">
          <button class="sl-pic" data-piece="${it.id}" aria-pressed="${on}"${it.won ? "" : ' aria-disabled="true"'} aria-label="${esc(D.pieceTitle(it, look))}${on ? ", porté" : ""}">
            <img src="${flatURL(it, look, on ? null : (it.ways[0] || {}).h)}" alt="" width="160" height="160">${on ? "<i>Porté</i>" : ""}${it.won ? "" : `<b class="sl-lockb">${lockSvg}</b>`}</button>
          <p class="sl-ptitle">${esc(D.pieceTitle(it, on ? look : null))}</p>
          <p class="sl-pnote">${it.won ? esc(it.note) : esc("À gagner : " + it.cond)}</p>
          ${it.won && it.ways.length ? `<div class="sl-ways" role="radiogroup" aria-label="Coloris">${it.ways.map(w => `<button class="sl-way" role="radio" data-piece="${it.id}" data-way="${w.h}" style="--c:${w.h}" aria-checked="${on && cur === w.h}" aria-label="${esc(w.n)}" title="${esc(w.n)}"></button>`).join("")}</div>` : ""}
        </div>`; }).join("")}</div>
      ${worn.length && worn[0].colors[0] ? `<details class="sl-more"><summary>Tous les coloris</summary>${lab(worn[0].colors[0])}${swatches(worn[0].colors[0], D.LOOK.cloth, CLOTH_N)}</details>` : ""}
      ${printed ? `<p class="sl-slab">Imprimé</p><div class="sl-row" role="radiogroup" aria-label="Imprimé">${[["ton", "Ton sur ton"], ["trim", "Couleur d'accent"]].map(([v, n]) => `<button class="sl-chip" role="radio" data-k="ink" data-val="${v}" aria-checked="${look.ink === v}">${n}</button>`).join("")}</div>` : ""}
      ${keys.map(k => lab(k) + (k === "sole" ? swatches(k, D.LOOK.sole, SOLE_N) : swatches(k, D.LOOK.cloth, CLOTH_N))).join("")}
      <p class="sl-note">${avState.cat === "accessoires" ? "Les accessoires se cumulent : touche une pièce pour la mettre ou l'enlever." : "Touche une pièce pour l'essayer, une pastille pour changer de coloris."} Écran test : seul le tee du cycle est verrouillé.</p>`;
  }
  let rebT = null, saveLookT = null; bag.push(() => { clearTimeout(rebT); clearTimeout(saveLookT); });
  function rebuildAthlete() {
    const old = athlete; athlete = createAthlete(look); athlete.setInk(cssVar("--ink") || "#1E2328"); athlete.group.position.copy(old.group.position);
    if (backPlate) { old.group.remove(backPlate); athlete.group.add(backPlate); }
    scene.add(athlete.group); scene.remove(old.group); old.dispose();
    if (lastS) athlete.update(lastS, 0, 0);
  }
  function setLook(k, val, now) {
    look = D.normLook(typeof k === "object" ? { ...look, ...k } : { ...look, [k]: val });
    /* changement de gabarit : la coupe suit (chaque gabarit a ses coupes), le maillage se charge d'abord */
    if (k === "sex") { const st = heroStyles(look.sex); if (!st.includes(look.hairStyle)) look.hairStyle = st[0]; if (look.sex === "f") look.beard = "non"; }
    sac.set(look);
    if (k === "bagColor" || k === "patches" || k === "items") { clearTimeout(saveLookT); saveLookT = setTimeout(() => { salle = D.setAvatar(salle, look); ctx.saveSalle(salle); }, 500); return; }
    clearTimeout(rebT);
    if (!heroOK[look.sex]) { const want = look; wantHero(look.sex).then(() => { if (!h.dead && look === want) { rebuildAthlete(); renderAvatar(); } }); }
    else rebT = setTimeout(rebuildAthlete, now ? 0 : 70);
    clearTimeout(saveLookT); saveLookT = setTimeout(() => { salle = D.setAvatar(salle, look); ctx.saveSalle(salle); }, 500);
  }
  if (AV) fontsReady.then(() => { if (!h.dead && avState.tab === "sac") renderAvatar(); });
  if (AV) flatsReady.then(() => { if (!h.dead && avState.tab === "tenue") { renderAvatar(); rebuildAthlete(); } });
  if (AV) {
    const pane = root.querySelector('[data-p="avatar"]');
    on(pane, "click", e => {
      const tab = e.target.closest("[data-avtab]"), b = e.target.closest("[data-val],[data-tog],[data-move],[data-zoom],[data-patch],[data-item],[data-piece],[data-preset],[data-cat],[data-back]");
      if (tab) { sfx.unlock(); sfx.click(); avState.tab = tab.dataset.avtab; avState.zoom = false; if (avState.tab === "sac") avIdle(); goalTo(viewStation()); renderAvatar(); return; }
      if (!b) return; sfx.unlock(); sfx.click();
      if (b.hasAttribute("data-zoom")) { avState.zoom = !avState.zoom; goalTo(viewStation()); }
      else if (b.hasAttribute("data-back")) { avState.back = !avState.back; goalTo(viewStation()); }
      else if (b.dataset.cat) { avState.cat = b.dataset.cat; avIdle(); goalTo(viewStation()); }
      else if (b.dataset.preset) { setLook(D.WARDROBE.presets.find(x => x.id === b.dataset.preset).look, null, true); toast("Tenue « " + D.WARDROBE.presets.find(x => x.id === b.dataset.preset).name + " » enfilée. Tout reste modifiable."); }
      else if (b.dataset.piece) { const it = D.WARDROBE.items.find(x => x.id === b.dataset.piece);
        if (!it.won) toast("Verrouillé. Pour l'obtenir : " + it.cond + ".");
        else if (b.dataset.way) { const ch = Object.assign({}, it.set || { [it.tog]: true }, { [it.colors[0]]: b.dataset.way }); setLook(ch, null, true); }
        else if (it.tog) setLook(it.tog, !look[it.tog], true);
        else { const ch = Object.assign({}, it.set); if (it.ways.length && !it.ways.some(w => w.h === look[it.colors[0]])) ch[it.colors[0]] = it.ways[0].h; setLook(ch, null, true); }
        if (it.won && it.view === "dos" && !b.dataset.way && !avState.back) { avState.back = true; goalTo(viewStation()); } }
      else if (b.dataset.patch || b.dataset.item) {
        const isP = !!b.dataset.patch, id = b.dataset.patch || b.dataset.item, d = (isP ? D.BAG.patches : D.BAG.items).find(x => x.id === id), k = isP ? "patches" : "items", cur = look[k];
        if (!d.won) toast("Verrouillé. Pour l'obtenir : " + d.cond.charAt(0).toLowerCase() + d.cond.slice(1) + ".");
        else if (cur.includes(id)) setLook(k, cur.filter(x => x !== id), true);
        else if (isP && cur.length >= D.BAG.slots) toast("Les " + D.BAG.slots + " emplacements sont pris : retire d'abord un patch.");
        else setLook(k, cur.concat(id), true);
      }
      else if (b.dataset.move) { ex.motion = b.dataset.move; athlete.crossfade(.5); exT = 0; updateLoads(true); }
      else if (b.dataset.tog) setLook(b.dataset.tog, !look[b.dataset.tog], true);
      else setLook(b.dataset.k, b.dataset.val, true);
      const sy = sheet.scrollTop;
      renderAvatar();
      sheet.scrollTop = sy;   // la grille ne remonte pas en haut à chaque essai   // le rayon ne revient pas au début à chaque essai
    });
    on(pane, "input", e => { const r = e.target.closest('input[type="range"]'); if (!r) return; setLook(r.dataset.k, +r.value / 100);
      r.setAttribute("aria-valuetext", Math.round(+r.value) + " %"); });
  }

  function renderBowl() {
    const b = bowlState; if (!b) return;
    el("held").textContent = b.held; el("heldlabel").textContent = "séances tenues sur " + b.slots.length + " en 5 semaines";
    el("bowltext").textContent = "Semaine en cours : " + b.cur.done + " sur " + b.cur.n + ". " + (b.cracks ? b.cracks + (b.cracks > 1 ? " fissures restent" : " fissure reste") + " à réparer : une fois les " + b.cur.n + " séances de la semaine tenues, la suivante dore la plus ancienne." : "Aucune fissure : le bol est intact.") + " Fais tourner le bol au doigt pour le voir sous tous les angles.";
    el("bowlsrc").textContent = "Le bol lit ton historique réel : journal des bibliothèques" + (ctx.profile === "moss" ? " et séances de la Programmation" : "") + "." + (ctx.cloud && ctx.cloud() ? " Synchronisé avec ton compte." : " Stocké sur cet appareil.");
  }
  /* panneau repliable : on le glisse vers le bas (ou on touche la poignée) pour voir toute la salle ; les onglets restent visibles */
  function setMin(min) {
    sheet.classList.toggle("min", !!min); const g = act("grab"); g.setAttribute("aria-expanded", String(!min)); g.setAttribute("aria-label", min ? "Rouvrir le panneau" : "Réduire le panneau pour voir toute la salle");
    if (min) sheet.scrollTop = 0; resize(); goalTo(viewStation());
  }
  { const g = act("grab"); let y0 = null, dy = 0;
    on(g, "pointerdown", e => { y0 = e.clientY; dy = 0; try { g.setPointerCapture(e.pointerId); } catch (x) { } sheet.classList.add("drag"); });
    on(g, "pointermove", e => { if (y0 == null) return; dy = e.clientY - y0; const min = sheet.classList.contains("min"); sheet.style.setProperty("--sl-drag", (min ? Math.min(0, dy) : Math.max(0, dy)) + "px"); });
    const end = () => { if (y0 == null) return; const min = sheet.classList.contains("min"); y0 = null; sheet.classList.remove("drag"); sheet.style.removeProperty("--sl-drag"); sfx.unlock();
      if (Math.abs(dy) < 8) { sfx.click(); setMin(!min); } else if (!min && dy > 28) setMin(true); else if (min && dy < -28) setMin(false); };
    on(g, "pointerup", end); on(g, "pointercancel", end);
    on(g, "keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setMin(!sheet.classList.contains("min")); } }); }
  function showPane(p) {
    if (BLK) p = "bloc";
    state.pane = p; state.board = false; act("board").setAttribute("aria-pressed", "false");
    root.querySelectorAll(".sl-pane").forEach(s => { s.hidden = s.dataset.p !== p; });
    root.querySelectorAll(".sl-seg [data-pane]").forEach(b => b.setAttribute("aria-selected", b.dataset.pane === p));
    root.classList.toggle("sl-libmode", p === "seance"); sheet.scrollTop = 0; resize();
    renderHUD(); goalTo(viewStation());
  }
  root.querySelectorAll(".sl-seg [data-pane]").forEach(b => on(b, "click", () => { sfx.unlock(); sfx.click(); showPane(b.dataset.pane); }));
  function paintSound() { const b = act("sound"), lab = ["Son coupé", "Effets sonores activés", "Effets et ambiance de salle activés"][ui.sound]; b.innerHTML = svg("s" + ui.sound); b.setAttribute("aria-label", lab + ". Changer le son."); b.title = lab; }
  on(act("sound"), "click", () => { ui.sound = (ui.sound + 1) % 3; saveUI(); paintSound(); sfx.unlock(); sfx.refresh(); if (ui.sound) sfx.click(); toast(["Son coupé.", "Effets sonores.", "Effets et ambiance de salle."][ui.sound]); });
  if (act("avatar")) on(act("avatar"), "click", () => { location.hash = "#/salle/avatar"; });
  on(act("recenter"), "click", () => { lastInput = performance.now(); goalTo(viewStation()); });
  on(act("board"), "click", () => { state.board = !state.board; act("board").setAttribute("aria-pressed", state.board); lastInput = performance.now(); goalTo(viewStation()); renderHUD(); });
  on(act("quality"), "click", () => { const order = ["auto", "high", "mid", "low"]; ui.quality = order[(order.indexOf(ui.quality) + 1) % 4]; saveUI(); setQuality(ui.quality === "auto" ? (ui.q || (mobile ? "mid" : "high")) : ui.quality, false); });
  /* thème clair / sombre : suit la bascule de l'accueil */
  const mo = new MutationObserver(() => { applyTheme(); athlete.setInk(cssVar("--ink")); }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); bag.push(() => mo.disconnect());
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 60px "Zen Kaku Gothic New"'), document.fonts.load('500 40px "Zen Kaku Gothic New"')]).then(() => { if (!h.dead) { plates.redraw(); room.redrawText(); } }).catch(() => { });

  /* ---------- départ ---------- */
  if (SOLO) $(".sl-seg").hidden = true;
  if (BLK || AV) { $(".sl-seg").hidden = true; root.classList.add(BLK ? "sl-blockmode" : "sl-avmode"); snap = true; }   // caméra déjà en place : pas de travelling à l'ouverture
  showPane(state.pane);
  paintSound(); renderRecup(); renderQuality(); renderHUD(); renderSession(); refreshBowl(false); refreshBoard(); updateLoads(true);
  goalTo(viewStation());
  if (intro.t >= 1) introDone(); else root.classList.add("intro-on");
  renderer.compile(scene, camera);
  await raf(); if (h.dead) return;
  $(".sl-loading").classList.add("gone"); setTimeout(() => { const l = $(".sl-loading"); if (l) l.hidden = true; }, 600);
  root.dataset.ready = "1";
  frameId = requestAnimationFrame(frame);
  /* Supabase fait foi : on relit le serveur en arrière-plan, puis le bol et le score se mettent à jour */
  if (ctx.syncSalle) ctx.syncSalle().then(b => { if (h.dead || !b) return; salle = b; const r = D.readyFor(salle, today);
    if (r.today && !state.readyToday) { state.ready = r.v; state.readyToday = true; renderRecup(); renderHUD(); updateLoads(true); renderSession(); }
    refreshBowl(false); refreshBoard(); }).catch(() => { });

  h.debug = { get fps() { return perf.fps; }, get quality() { return quality; }, info: () => renderer.info, state, setReady, skipIntro, goal, showPane, setQuality,
    select: id => { for (const so of sources) for (const se of so.sessions) { const e = se.ex.find(x => x.id === id); if (e) { src = so; ses = se; selectExercise(e, true); return true; } } return false; },
    setMin, lib, renderLib, playMove: id => playMove(BIB.get(id)), freeze: t => { frozen = t; }, snap: () => { snap = true; }, cam, camera, demo, sac, avState, get look() { return look; }, get athlete() { return athlete; } };
}
