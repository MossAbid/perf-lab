/* ============================ PERF LAB — MOTEUR ============================ */

/* ---- figures animées (SVG) ---- */
const FIG = {
  pullup:`<svg class="fig a-pullup" viewBox="0 0 54 54"><line class="bar" x1="10" y1="13" x2="44" y2="13"/><g class="mover"><line x1="20" y1="13" x2="22" y2="24"/><line x1="34" y1="13" x2="32" y2="24"/><circle cx="27" cy="28" r="4"/><line x1="27" y1="32" x2="27" y2="42"/><line x1="27" y1="42" x2="22" y2="49"/><line x1="27" y1="42" x2="32" y2="49"/></g></svg>`,
  explo:`<svg class="fig a-explo" viewBox="0 0 54 54"><line class="bar" x1="10" y1="13" x2="44" y2="13"/><g class="mover"><line x1="20" y1="13" x2="22" y2="23"/><line x1="34" y1="13" x2="32" y2="23"/><circle cx="27" cy="27" r="4"/><line x1="27" y1="31" x2="27" y2="41"/><line x1="27" y1="41" x2="22" y2="48"/><line x1="27" y1="41" x2="32" y2="48"/></g></svg>`,
  dip:`<svg class="fig a-dip" viewBox="0 0 54 54"><line class="bar" x1="13" y1="20" x2="13" y2="44"/><line class="bar" x1="41" y1="20" x2="41" y2="44"/><g class="mover"><circle cx="27" cy="22" r="4"/><line x1="27" y1="26" x2="27" y2="38"/><line x1="27" y1="28" x2="14" y2="22"/><line x1="27" y1="28" x2="40" y2="22"/><line x1="27" y1="38" x2="23" y2="46"/><line x1="27" y1="38" x2="31" y2="46"/></g></svg>`,
  press:`<svg class="fig a-press" viewBox="0 0 54 54"><line class="bar" x1="16" y1="40" x2="38" y2="40"/><circle cx="27" cy="30" r="4"/><line x1="27" y1="34" x2="27" y2="41"/><g class="mover"><line class="bar" x1="17" y1="11" x2="37" y2="11"/><line x1="22" y1="13" x2="24" y2="27"/><line x1="32" y1="13" x2="30" y2="27"/></g></svg>`,
  row:`<svg class="fig a-row" viewBox="0 0 54 54"><line x1="10" y1="30" x2="34" y2="30"/><circle cx="38" cy="28" r="4"/><g class="mover"><line class="bar" x1="22" y1="44" x2="22" y2="33"/><line x1="22" y1="34" x2="34" y2="31"/></g></svg>`,
  bench:`<svg class="fig a-bench" viewBox="0 0 54 54"><line class="bar" x1="10" y1="38" x2="44" y2="38"/><circle cx="16" cy="32" r="4"/><line x1="20" y1="33" x2="34" y2="33"/><g class="mover"><line class="bar" x1="22" y1="14" x2="42" y2="14"/><line x1="30" y1="33" x2="30" y2="16"/><line x1="34" y1="33" x2="34" y2="16"/></g></svg>`,
  curl:`<svg class="fig a-curl" viewBox="0 0 54 54"><circle cx="27" cy="13" r="4"/><line x1="27" y1="17" x2="27" y2="34"/><line x1="27" y1="20" x2="20" y2="30"/><g class="mover"><line x1="20" y1="30" x2="30" y2="34"/><line class="bar" x1="26" y1="31" x2="34" y2="36"/></g></svg>`,
  hang:`<svg class="fig a-hang" viewBox="0 0 54 54"><line class="bar" x1="10" y1="11" x2="44" y2="11"/><g class="mover"><line x1="22" y1="11" x2="24" y2="22"/><line x1="32" y1="11" x2="30" y2="22"/><circle cx="27" cy="26" r="4"/><line x1="27" y1="30" x2="27" y2="42"/><line x1="27" y1="42" x2="23" y2="49"/><line x1="27" y1="42" x2="31" y2="49"/></g></svg>`,
  crunch:`<svg class="fig a-crunch" viewBox="0 0 54 54"><line x1="14" y1="42" x2="40" y2="42"/><line x1="40" y1="42" x2="34" y2="30"/><g class="mover"><circle cx="20" cy="34" r="4"/><line x1="22" y1="37" x2="34" y2="42"/></g></svg>`,
  raise:`<svg class="fig a-raise" viewBox="0 0 54 54"><line class="bar" x1="10" y1="11" x2="44" y2="11"/><line x1="24" y1="11" x2="24" y2="20"/><line x1="30" y1="11" x2="30" y2="20"/><circle cx="27" cy="24" r="4"/><g class="mover"><line x1="27" y1="28" x2="38" y2="34"/></g></svg>`,
  hold:`<svg class="fig a-hold" viewBox="0 0 54 54"><g class="mover"><line x1="12" y1="36" x2="42" y2="30"/><circle cx="42" cy="29" r="4"/><line x1="12" y1="36" x2="9" y2="44"/><line x1="12" y1="36" x2="15" y2="44"/></g></svg>`,
  roll:`<svg class="fig a-roll" viewBox="0 0 54 54"><circle cx="18" cy="40" r="3"/><g class="mover"><circle cx="40" cy="40" r="7"/></g><line x1="21" y1="39" x2="33" y2="40"/></svg>`,
  rotate:`<svg class="fig a-rotate" viewBox="0 0 54 54"><circle cx="27" cy="14" r="4"/><line x1="27" y1="18" x2="27" y2="34"/><g class="mover"><line x1="27" y1="22" x2="42" y2="22"/><line x1="27" y1="22" x2="12" y2="22"/></g><line x1="27" y1="34" x2="22" y2="46"/><line x1="27" y1="34" x2="32" y2="46"/></svg>`,
  carry:`<svg class="fig a-carry" viewBox="0 0 54 54"><g class="mover"><circle cx="27" cy="12" r="4"/><line x1="27" y1="16" x2="27" y2="34"/><line x1="27" y1="20" x2="36" y2="24"/><rect x="34" y="24" width="6" height="9" rx="1.5"/><line x1="27" y1="34" x2="22" y2="48"/><line x1="27" y1="34" x2="32" y2="48"/></g></svg>`,
  pulse:`<svg class="fig a-pulse" viewBox="0 0 54 54"><g class="mover"><circle cx="27" cy="27" r="11"/><line x1="27" y1="20" x2="27" y2="34"/><line x1="20" y1="27" x2="34" y2="27"/></g></svg>`
};
const figFor = a => FIG[a] || FIG.pulse;

/* ---- helpers ---- */
const $ = s => document.querySelector(s);
const app = $("#app");
const setAccent = hex => document.documentElement.style.setProperty("--accent", hex);
const rLS = (k,d)=>{ try{ return JSON.parse(localStorage.getItem(k)) ?? d; }catch(e){ return d; } };
const wLS = (k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
const esc = s => String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
/* titre de séance : t2 suit t, sans espace quand t finit par un tiret (« ANTI-EXTENSION ») */
const sGlue = s => (s.t||"").endsWith("-") ? "" : " ";
const sText = s => ((s.t||"") + sGlue(s) + (s.t2||"")).trim();
/* titres saisis en capitales (PUISSANCE, UPPER) affichés en casse normale ; sigles (RX, EMOM, 3RM…) et lettres seules gardés */
const KEEP_CAPS = /^(RX|INT|BMU|T2B|C2B|HSPU|EMOM|AMRAP|RPE|WOD|J\d+|S\d+|\d+RM)$/;
const dcase = str => { const s = String(str||""); if(!/\p{Lu}/u.test(s) || s !== s.toUpperCase()) return s;
  let first = true;
  return s.replace(/[\p{L}\d]+/gu, w => { const out = KEEP_CAPS.test(w) || (w.length === 1 && !first) ? w
    : first ? w.charAt(0) + w.slice(1).toLowerCase() : w.toLowerCase(); first = false; return out; }); };
const today = ()=>{ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
/* téléchargement d'un fichier (sauvegarde JSON) */
function dl(name, text){
  const b=new Blob([text],{type:"application/json"});
  const u=URL.createObjectURL(b), a=document.createElement("a");
  a.href=u; a.download=name; document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(u); a.remove(); },500);
}
/* bip de fin de repos : iOS ne joue le son que si l'AudioContext a été débloqué par un toucher */
let audio=null;
function unlockAudio(){ try{ audio=audio||new (window.AudioContext||window.webkitAudioContext)(); if(audio.state==="suspended") audio.resume(); }catch(e){} }
function softBeep(){ try{ if(!audio) return; const o=audio.createOscillator(),g=audio.createGain(); o.connect(g);g.connect(audio.destination);o.frequency.value=880;g.gain.value=.15;o.start(); o.stop(audio.currentTime+.16);}catch(e){} }
/* écran gardé allumé pendant une séance (Wake Lock ; ignoré si le navigateur ne l'a pas) */
let wake=null, wakeOn=false, wakeBusy=false;
async function keepAwake(on){
  wakeOn=on;
  if(!on){ if(wake){ const w=wake; wake=null; w.release(); } return; }
  if(wake || wakeBusy || !navigator.wakeLock || document.visibilityState!=="visible") return;
  wakeBusy=true;
  try{
    const w=await navigator.wakeLock.request("screen");
    w.addEventListener("release",()=>{ if(wake===w) wake=null; });   // iOS relâche le verrou en arrière-plan
    if(wakeOn) wake=w; else w.release();
  }catch(e){}
  finally{ wakeBusy=false; }
}
document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible" && wakeOn) keepAwake(true); });

/* ---- state ---- */
const PL = window.PLProgression;
const CF = typeof CycleUI !== "undefined" ? CycleUI : null;   // module Programmation (Moss)
let LIBRARY=[], PROGRESS={}, PROGRESSION={}, CUR=null, activeSession=null;
const getWeek = pid => Backend.getWeek(pid);
const setWeek = (pid,n)=> Backend.setWeek(pid,n);
function weekState(pid,wk){ PROGRESS[pid]=PROGRESS[pid]||{}; PROGRESS[pid]["w"+wk]=PROGRESS[pid]["w"+wk]||{}; return PROGRESS[pid]["w"+wk]; }

/* ---- toast ---- */
let toastT=null;
function toast(msg){ let t=$("#toast"); if(!t){ t=document.createElement("div"); t.id="toast"; t.className="toast"; t.setAttribute("role","status"); t.setAttribute("aria-live","polite"); document.body.appendChild(t); }
  t.textContent=msg; t.classList.add("show"); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove("show"),2600); }

/* ---- BARRE D'ONGLETS ----
   Quatre espaces, toujours à portée de pouce : Entraînement (Ta semaine, Programmation, bibliothèques), Salle (3D),
   Mobilité, Moi (profil, progrès, réglages). La barre vit hors de #app : elle reste en place d'un écran à l'autre. */
const TAB_ICON = {
  train: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>',
  salle: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  mob: '<circle cx="12" cy="4.5" r="2"/><path d="M4 9.5c3 1.5 5 2 8 2s5-.5 8-2M12 11.5v4.5l-4 5M12 16l4 5"/>',
  moi: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20.5v-1A6.5 6.5 0 0 1 11.5 13h1a6.5 6.5 0 0 1 6.5 6.5v1"/>'
};
const TABS = [["train", "Entraînement", "#/"], ["salle", "Salle", "#/salle"], ["mob", "Mobilité", "#/mob"], ["moi", "Moi", "#/moi"]];
const tabOf = h => /^salle(\/|$)/.test(h) ? "salle" : h === "mob" ? "mob" : h === "moi" ? "moi" : "train";
function renderTabbar(h, show){
  let n = $("#tabbar");
  if(!n){
    n = document.createElement("nav"); n.id = "tabbar"; n.className = "tabbar"; n.setAttribute("aria-label", "Espaces de l'application");
    n.innerHTML = TABS.map(([k, label, href]) => `<a href="${href}" data-tab="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TAB_ICON[k]}</svg><span>${label}</span></a>`).join("");
    document.body.appendChild(n);
  }
  n.hidden = !show; document.body.classList.toggle("has-tabs", !!show);
  const cur = tabOf(h || "");
  n.querySelectorAll("a").forEach(a => { if(a.dataset.tab === cur) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
}

/* ---- BOOT ---- */
async function boot(){
  let res;
  try{ res = await Backend.init(); }catch(e){ res={mode:"local",needAuth:false}; }
  if(CF){ try{ await CycleStore.init(); }catch(e){} }
  // arrivée par le lien de récupération : on va droit à la Programmation (nouveau mot de passe ou erreur)
  if(CF && CycleStore.fromLink()) history.replaceState(null, "", location.pathname + location.search + "#/cf");
  Backend.onAuth(async u=>{
    if(u){ await hydrate(); route(); }
    else { renderAuth(); }
  });
  if(Backend.isCloud() && res.needAuth){ renderAuth(); return; }
  await hydrate(); route();
}
async function hydrate(){
  try{
    const r = await Backend.loadAll();
    LIBRARY = r.programs || []; PROGRESS = r.progress || {};
    PROGRESSION = Backend.loadProgression();
    if(r.offline) toast("Hors-ligne — données locales");
  }catch(e){ LIBRARY = DEFAULT_PROGRAMS.slice(); PROGRESS = {}; PROGRESSION = {}; }
  syncCycle();
}
/* module Programmation : synchro en arrière-plan, l'écran part du cache ;
   on ne re-rend (bibliothèque ou écrans cf) que si les données ont changé */
function syncCycle(){
  if(!CF) return;
  const snap = ()=> JSON.stringify([CycleStore.getCycle(), CycleStore.getAthlete()]);
  const before = snap();
  CycleStore.refresh().then(()=>{
    const h = location.hash.replace(/^#\/?/,"");
    if(snap() !== before && (h === "" || h.startsWith("cf"))) route();
  }, ()=>{});
}

/* ---- THÈME ---- */
/* sombre par défaut, sable ou clair au choix : réglage de l'appareil, hors des données des profils (jamais exporté) ;
   index.html le pose déjà avant le premier rendu, ici on suit le choix et la couleur de barre */
const THEME_KEY = "perflab.theme", THEMES = [["dark", "Sombre"], ["sand", "Sable"], ["light", "Clair"]];
const themeOf = () => { try{ const t = localStorage.getItem(THEME_KEY); return t === "light" || t === "sand" ? t : "dark"; }catch(e){ return "dark"; } };
function applyTheme(t){
  const root = document.documentElement;
  if(t === "dark") delete root.dataset.theme; else root.dataset.theme = t;
  const m = document.querySelector('meta[name="theme-color"]');
  if(m) m.content = getComputedStyle(root).getPropertyValue("--bg").trim();
  const sb = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if(sb) sb.content = t === "dark" ? "black-translucent" : "default";
}
function setTheme(t){
  try{ t === "dark" ? localStorage.removeItem(THEME_KEY) : localStorage.setItem(THEME_KEY, t); }catch(e){}
  applyTheme(t);
}
applyTheme(themeOf());

/* ---- ROUTER ---- */
let lastRoute=null;
function route(){
  const h = location.hash.replace(/^#\/?/,"");
  renderRoute(h);
  // fondu seulement quand on change d'écran : un re-rendu du même écran (clic, synchro) ne clignote pas
  renderTabbar(h, !(Backend.isCloud() && !Backend.user()));   // pas d'onglets devant l'écran de connexion
  const v = app.querySelector(".view");
  if(v && h!==lastRoute) v.classList.add("enter");
  lastRoute = h;
  keepAwake(/^(p\/|cf\/s\/|salle(\/|$))/.test(h));
}
function renderRoute(h){
  leaveSalle();
  if(Backend.isCloud() && !Backend.user()){ renderAuth(); return; }
  if(h==="salle" || h.startsWith("salle/")){ renderSalle(h); return; }
  if(h==="add"){ renderAdd(); return; }
  if(h==="mob"){ renderMobilite(); return; }
  if(h==="moi"){ renderMoi(); return; }
  if(h.startsWith("cf") && CF && CF.route(h)) return;
  if(h.startsWith("p/")){
    const prog = LIBRARY.find(p=>p.id===h.slice(2));
    if(prog){ renderProgram(prog); return; }
  }
  renderLibrary();
}
window.addEventListener("hashchange", route);

/* ---- SALLE (mode 3D) ----
   L'écran part tout de suite ; three.js et la scène (salle/salle.js) ne sont chargés qu'ici, à la demande.
   #/salle : vitrine (récupération, séance du jour à regarder, exemples, bol) ; on n'y coche rien.
   #/salle/b/<séance>/<bloc> : démo du mouvement d'un bloc de force, à sa charge écrite (bouton « Voir en 3D »
   de la séance) ; #/salle/f/<mouvement> : démo depuis une fiche mouvement. On n'y coche rien : la séance se
   lit et se coche dans « Ta semaine », le seul journal. #/salle/avatar : éditeur « Ton athlète » (par profil).
   Le bol lit l'historique réel : journal des bibliothèques, séances de la Programmation. */
let salleHandle=null;
/* version du module de la Salle dans son URL : un navigateur qui garde un ancien salle.js en cache HTTP
   (vu sur iPhone le 15/11, copie servie sans service worker) charge forcément le nouveau.
   À changer à chaque modification de salle/salle.js (le service worker retrouve la copie hors ligne sans la requête). */
const SALLE_V = "45";
function leaveSalle(){ if(salleHandle){ salleHandle.unmount(); salleHandle=null; } }
function renderSalle(h){
  setAccent("var(--cf-accent)");
  const S=window.PLSalle, St=window.PLSalleStore, pid=Backend.activeProfile(), C=window.PLCycle;
  const moss = !!CF && pid==="moss";
  const cycle = moss ? CycleStore.getCycle() : null, cycles = moss ? CycleStore.getCycles() : [], athlete = moss ? CycleStore.getAthlete() : null;
  const m = /^salle\/b\/([^/]+)\/(\d+)$/.exec(h||""), f = /^salle\/f\/([^/]+)$/.exec(h||""), sources=[];
  let block = null, move = null, back = "#/", avatar = false;
  if(h === "salle/avatar"){   // éditeur « Ton athlète »
    avatar = true; back = "#/salle";
    sources.push({ id:"avatar", name:"Ton athlète", sessions:[{ id:"a", name:"Ton athlète", ex:[{ id:"av", name:"Ton athlète", sets:1, reps:"", kg:null, rpe:8, motion:"idle", fixed:true }] }] });
  } else if(m){
    const sid = decodeURIComponent(m[1]), i = +m[2], bs = cycle && S.blockSource(C, cycle, athlete, sid, i);
    if(!bs){ location.hash = moss ? "#/cf" : "#/"; return; }
    sources.push(bs); back = "#/cf/s/" + encodeURIComponent(sid); block = { sid, i };
  } else if(f){
    move = decodeURIComponent(f[1]); const mc = moss && [cycle, ...cycles].find(c => c && (c.movements || {})[move]), ms = mc && S.moveSource(mc, move);
    if(!ms){ location.hash = moss ? "#/cf" : "#/"; return; }
    sources.push(ms); back = "#/cf/m/" + encodeURIComponent(move); block = { move };
  } else {
    if(moss){ const cs=S.cycleSource(C, cycle, athlete, today()); if(cs && cs.sessions[0].ex.length) sources.push(cs); }
  }
  app.innerHTML = `<div class="view salle" id="salle"><div class="sl-loading"><b>Salle</b><span data-el="loadmsg">Chargement de la salle…</span><a href="${back}">${block ? "Retour à la séance" : "Retour à l'accueil"}</a></div></div>`;
  const root=$("#salle");
  /* tableau des max de la Salle : le dernier max noté de chaque mouvement du cycle */
  const records = cycle && athlete ? Object.keys(athlete.maxes||{}).map(id=>{ const e=(athlete.maxes[id]||[])[0], l=(cycle.lifts||{})[id]; return e && l && e.kg ? { name:String(l.name||id).replace(/\s*\(.*\)\s*$/,""), kg:e.kg } : null; }).filter(Boolean) : [];
  const ctx = { profile:pid, sources, back, block, move, avatar, records, fiches: cycle ? Object.keys(cycle.movements||{}) : [], pane: h==="salle/bol" ? "bol" : null,
    getSalle:()=>St.get(pid), saveSalle:b=>St.save(pid,b), syncSalle:()=>St.sync(pid).then(r=>r.blob), cloud:()=>St.isCloud(pid),
    history:salle=>{ const days=S.historyDays(Backend.getLog(), athlete, salle); return { days, since:[...days].sort()[0]||today(), target:S.weekTarget(cycles, S.norm(salle).perWeek) }; } };
  import("./salle/salle.js?v=" + SALLE_V).then(mod=>{
    if(!root.isConnected) return;
    salleHandle = mod.mount(root, ctx); window.PLSalleHandle = salleHandle;   // exposé pour les tests e2e
  }).catch(()=>{ const l=root.querySelector('[data-el="loadmsg"]'); if(l) l.textContent="La salle n'a pas pu se charger. Elle a besoin du réseau la première fois ; ensuite elle marche hors ligne."; });
}

/* ---- AUTH ---- */
function renderAuth(){
  setAccent("var(--lib-accent)");
  renderTabbar("", false);
  app.innerHTML = `<div class="view"><main class="wrap auth">
    <div class="kicker">Perf Lab · Compte</div>
    <h1>Perf Lab</h1>
    <p class="lede">Connecte-toi pour retrouver tes programmes et tes charges sur tous tes appareils.</p>
    <div class="authbox">
      <input id="email" type="email" inputmode="email" autocomplete="email" placeholder="email" aria-label="Email">
      <input id="pw" type="password" autocomplete="current-password" placeholder="mot de passe" aria-label="Mot de passe">
      <div class="autherr" id="autherr"></div>
      <div class="authbtns">
        <button class="dbtn go" id="signin">Se connecter</button>
        <button class="dbtn" id="signup">Créer un compte</button>
      </div>
    </div>
  </main></div>`;
  const err = m => { $("#autherr").textContent = m; };
  const creds = ()=>({ e:$("#email").value.trim(), p:$("#pw").value });
  $("#signin").onclick = async ()=>{ const {e,p}=creds(); if(!e||!p)return err("Email et mot de passe requis.");
    try{ await Backend.signIn(e,p); }catch(ex){ err(ex.message||"Connexion impossible."); } };
  $("#signup").onclick = async ()=>{ const {e,p}=creds(); if(!e||!p)return err("Email et mot de passe requis.");
    try{ await Backend.signUp(e,p); toast("Compte créé — connecte-toi."); }catch(ex){ err(ex.message||"Création impossible."); } };
  window.scrollTo(0,0);
}

/* ---- profil, assiduité, sauvegarde, thème : les mêmes blocs sur l'accueil et sur l'écran Moi ---- */
function profSelHtml(){
  const prof = Backend.activeProfile();
  return `<div class="profsel">${Backend.profiles().map(p=>
    `<button class="profbtn${p.id===prof?" active":""}" data-prof="${esc(p.id)}" aria-pressed="${p.id===prof}">${esc(p.name)}</button>`).join("")}</div>`;
}
/* assiduité : 14 derniers jours du journal de séances du profil */
function assidHtml(log){
  const doneDays = new Set(log.map(e=>e.d));
  let assid = "";
  for(let i=13;i>=0;i--){
    const d = new Date(Date.now()-i*864e5);
    const iso = d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
    assid += `<span class="aday${doneDays.has(iso)?" on":""}" title="${iso.split("-").reverse().join("/")}"></span>`;
  }
  return `<div class="assid"><span class="alab">14 jours</span>${assid}<span class="acount">${log.length} séance${log.length>1?"s":""}</span></div>`;
}
/* rappel de sauvegarde : jamais exporté avec des données, ou > 7 jours */
function backupHtml(log){
  const le = Backend.lastExport();
  const hasData = log.length>0 || Object.keys(PROGRESSION).length>0;
  const staleDays = le ? Math.floor((Date.now()-le)/864e5) : null;
  const warn = (!le && hasData) || (staleDays!=null && staleDays>7);
  return `<div class="backup${warn?" warn":""}">
      <span>Sauvegarde : ${le ? (staleDays===0?"aujourd'hui":"il y a "+staleDays+" j") : "jamais"}</span>
      <button class="dbtn" id="backup">Exporter</button>
    </div>`;
}
const themesHtml = () => `<footer class="prefs">
      <div class="themes"><span id="themelab">Thème</span><div id="theme" role="radiogroup" aria-labelledby="themelab">${THEMES.map(([k, n]) =>
        `<button type="button" role="radio" data-theme-opt="${k}" aria-checked="${themeOf() === k}"><span class="dot t-${k}" aria-hidden="true"></span>${n}</button>`).join("")}</div></div>
    </footer>`;
function bindPrefs(rerender){
  app.querySelectorAll("[data-theme-opt]").forEach(b => b.onclick = () => { setTheme(b.dataset.themeOpt);
    app.querySelectorAll("[data-theme-opt]").forEach(x => x.setAttribute("aria-checked", x === b)); });
  app.querySelectorAll("[data-prof]").forEach(b=> b.onclick=async()=>{
    if(b.dataset.prof===Backend.activeProfile()) return;
    Backend.setProfile(b.dataset.prof);
    await hydrate(); rerender();
  });
  const so=$("#signout"); if(so) so.onclick=async()=>{ await Backend.signOut(); renderAuth(); };
  const bk=$("#backup"); if(bk) bk.onclick=()=>{
    dl("perflab-backup-"+today()+".json", JSON.stringify(Backend.exportAll(),null,2));
    Backend.markExported(); toast("Sauvegarde téléchargée."); rerender();
  };
}

/* ---- MOI : profil, progrès, réglages ---- */
function renderMoi(){
  setAccent("var(--lib-accent)");
  const cloud = Backend.isCloud(), u = Backend.user(), prof = Backend.activeProfile(), log = Backend.getLog();
  const name = (Backend.profiles().find(p=>p.id===prof) || {}).name || prof;
  const moss = !!CF && prof === "moss";
  const card = (href, tag, title, text) => `<a class="card" href="${href}"><div class="tag">${tag}</div><div class="ct">${title}</div><div class="cb">${text}</div></a>`;
  app.innerHTML = `<div class="view"><div class="wrap">
    <header class="libhead">
      <div class="topbar">
        <div class="kicker">Moi</div>
        ${cloud&&u?`<button class="back" id="signout">${esc(u.email||'compte')} · sortir</button>`:profSelHtml()}
      </div>
      <h1>${esc(name)}</h1>
      <p class="lede">${cloud?"Tes données sont synchronisées sur tes appareils.":"Tes données sont stockées sur cet appareil : pense à la sauvegarde."}</p>
      ${assidHtml(log)}
      ${cloud?"":backupHtml(log)}
    </header>
    <main>
      <div class="lib">
        ${moss ? card("#/cf/max", "Programmation", "Tes max", "Les charges de tes séances se calculent dessus.")
          + card("#/cf/stats", "Programmation", "Tes stats", "Le cycle, tes metcons et ta force, semaine après semaine.")
          + card("#/cf/mois", "Programmation", "Ton mois", "Le calendrier de tes séances.") : ""}
        ${card("#/salle/bol", "Régularité", "Ton bol", "Une pièce par séance tenue, une fissure dorée par séance rattrapée.")}
        ${card("#/salle/avatar", "Salle", "Ton athlète", "Corps, visage, vestiaire et sac de ton personnage.")}
      </div>
    </main>
    ${themesHtml()}
  </div></div>`;
  bindPrefs(renderMoi);
  window.scrollTo(0,0);
}

/* ---- MOBILITÉ ----
   Premier écran du module : il annonce ce qui arrive et montre les positions déjà décrites dans la bibliothèque
   de la Salle (salle/biblio.js, chargé à la demande). Une position qui a sa fiche dans le cycle y renvoie. */
function renderMobilite(){
  setAccent("var(--lib-accent)");
  app.innerHTML = `<div class="view"><div class="wrap">
    <header class="libhead">
      <div class="topbar"><div class="kicker">Bientôt</div></div>
      <h1>Mobilité</h1>
      <p class="lede">Le module arrive. Il aura un <b>test de mobilité</b>, des <b>routines avant et après la séance</b>, et une <b>routine du jour</b> sur tes points faibles.</p>
    </header>
    <main>
      <div class="lib" id="moblist" aria-label="Positions déjà disponibles"></div>
    </main>
  </div></div>`;
  window.scrollTo(0,0);
  const moss = !!CF && Backend.activeProfile() === "moss", cyc = moss ? CycleStore.getCycle() : null, fiches = (cyc && cyc.movements) || {};
  import("./salle/biblio.js").then(B=>{
    const box = $("#moblist"); if(!box) return;
    box.innerHTML = B.LIB.filter(m=>m.zones.includes("mobilite")).map(m=>{
      const inner = `<div class="tag">${esc(B.describe(m))}</div><div class="ct">${esc(m.name)}</div>`;
      return fiches[m.id] ? `<a class="card" href="#/cf/m/${encodeURIComponent(m.id)}">${inner}<div class="cmeta"><span>Voir la fiche</span></div></a>` : `<div class="card still">${inner}</div>`;
    }).join("");
  }).catch(()=>{ const box = $("#moblist"); if(box) box.innerHTML = `<p class="lede">Les positions n'ont pas pu se charger.</p>`; });
}

/* ---- LIBRARY ---- */
function salleMeta(){
  try{ const r=window.PLSalle.readyFor(window.PLSalleStore.get(Backend.activeProfile()), today()); return r.today ? "Récupération "+r.v : "Récupération à saisir"; }catch(e){ return "Salle 3D"; }
}
function renderLibrary(){
  setAccent("var(--lib-accent)");
  const cloud = Backend.isCloud(), u = Backend.user();
  const cards = LIBRARY.map(p=>`
    <a class="card" href="#/p/${esc(p.id)}" data-go="${esc(p.id)}">
      <div class="tag">${esc(p.tag||'')}</div>
      <div class="ct">${esc(dcase(p.title))} ${esc(dcase(p.title2))}</div>
      <div class="cb">${esc(p.blurb||'')}</div>
      <div class="cmeta">${(p.meta||[]).map(m=>`<span>${esc(m)}</span>`).join("")}</div>
    </a>`).join("");
  const prof = Backend.activeProfile();
  const profSel = cloud ? "" : profSelHtml();
  const log = Backend.getLog();
  const assidHtmlS = assidHtml(log), backupHtmlS = cloud ? "" : backupHtml(log);
  app.innerHTML = `<div class="view"><div class="wrap">
    <header class="libhead">
      <div class="topbar">
        <div class="kicker">Bibliothèque</div>
        ${cloud&&u?`<button class="back" id="signout">${esc(u.email||'compte')} · sortir</button>`:profSel}
      </div>
      <h1>Perf Lab</h1>
      <p class="lede">${LIBRARY.length} programme${LIBRARY.length>1?"s":""} · ${cloud?"synchronisé sur tes appareils":"profil "+esc(prof.charAt(0).toUpperCase()+prof.slice(1))+" · stocké sur cet appareil"}.</p>
      ${assidHtmlS}
      ${backupHtmlS}
    </header>
    <main>
      <div class="lib">
        ${CF ? CF.libraryCard() : ""}
        <a class="card" href="#/salle" data-salle>
          <div class="tag">Mode 3D</div>
          <div class="ct">Salle</div>
          <div class="cb">Tes mouvements en volume : l'athlète, la barre chargée, ta récupération du jour et le bol de régularité.</div>
          <div class="cmeta"><span>${esc(salleMeta())}</span></div>
        </a>
        ${cards}
        <a class="card add" href="#/add" data-add>
          <div class="plus">＋</div>
          <div class="ct">Ajouter</div>
          <div class="cb">Colle un programme (JSON) — il apparaît partout.</div>
        </a>
      </div>
    </main>
    ${themesHtml()}
  </div></div>`;
  bindPrefs(renderLibrary);
  window.scrollTo(0,0);
}

/* ---- ADD / MANAGE ---- */
const TEMPLATE = {
  id:"mon-prog", title:"MON", title2:"PROG", tag:"Catégorie", accent:"#4dd2ff",
  blurb:"Une phrase de description.", meta:["4 séances","≤15 min"],
  intro:"Phrase d'intro en haut du programme.",
  sessions:[{ id:"s1", t:"BLOC", t2:"UN", sub:"sous-titre", accent:"#4dd2ff", pill:"~15 MIN",
    focus:"Objectif de la séance.",
    blocks:[{ label:"BLOC A — 4 tours", note:"consigne du bloc",
      ex:[{ k:"ex1", name:"Exercice", reps:"8-10 reps", anim:"pullup", load:true, sets:4,
            tempo:["3","0","1","0"], key:0, cue:"Consigne d'exécution.",
            tiers:{ u:"kg", steps:[10,12.5,15,17.5,20], start:1 },
            yt:"https://www.youtube.com/results?search_query=exercice" }] }] }]
};
function renderAdd(){
  setAccent("var(--lib-accent)");
  const list = LIBRARY.map(p=>`
    <div class="mrow">
      <div><div class="mt">${esc(dcase(p.title))} ${esc(dcase(p.title2))}</div><div class="ms">${esc(p.id)}</div></div>
      <div class="mbtns">
        <button class="dbtn" data-exp="${esc(p.id)}">Exporter</button>
        <button class="dbtn" data-del="${esc(p.id)}">Suppr.</button>
      </div>
    </div>`).join("");
  app.innerHTML = `<div class="view"><div class="wrap">
    <header>
      <div class="topbar"><div class="kicker">Bibliothèque · Ajouter</div>
        <button class="back" id="back">◂ Retour</button></div>
      <h1>Ajouter un programme</h1>
      <p class="lede">Colle un programme au format JSON puis <b>Importer</b>. Astuce : demande à Claude « génère-moi un programme Perf Lab pour … » et colle sa réponse ici.</p>
    </header>
    <main>
    <div class="addbox">
      <textarea id="jsonin" spellcheck="false" placeholder="{ ... programme JSON ... }" aria-label="JSON du programme"></textarea>
      <div class="autherr" id="adderr"></div>
      <div class="authbtns">
        <button class="dbtn go" id="import">Importer</button>
        <button class="dbtn" id="tmpl">Insérer un modèle</button>
        ${Backend.isCloud()?"":`<button class="dbtn" id="expall">Exporter tout (profils)</button>`}
      </div>
    </div>
    <div class="blk"><div class="blk-h"><div class="bl">Dans ta bibliothèque</div><div class="line"></div></div>
      ${list||'<div class="blk-note">Aucun programme.</div>'}</div>
    </main>
  </div></div>`;
  $("#back").onclick=()=> location.hash="#/";
  $("#tmpl").onclick=()=>{ $("#jsonin").value = JSON.stringify(TEMPLATE,null,2); };
  $("#import").onclick=async()=>{
    let r; try{ r=PL.classifyImport(JSON.parse($("#jsonin").value)); }
    catch(ex){ $("#adderr").textContent = "Erreur : "+(ex.message||ex); return; }
    if(r.kind==="profiles"){
      Backend.importProfilesDoc(r.doc);
      // programmation restaurée : la remettre en file d'envoi, sinon la synchro la réécraserait
      if(CF && (r.doc.profiles||[]).some(p=>p.id==="moss" && p.cycle)) CycleStore.saveAthlete(CycleStore.getAthlete());
      await hydrate(); toast("Profils importés."); location.hash="#/"; return;
    }
    // ancien format (racine id + sessions) : rattaché au profil Moss, silencieusement
    const p=r.program;
    const dest = Backend.isCloud() ? Backend.activeProfile() : "moss";
    if(dest===Backend.activeProfile()){
      if(LIBRARY.some(x=>x.id===p.id) && !confirm(`Un programme « ${p.id} » existe déjà. Le remplacer ?`)) return;
      await Backend.upsertProgram(p);
    } else {
      await Backend.upsertProgramFor("moss", p);
    }
    await hydrate(); toast("Programme importé."); location.hash="#/";
  };
  const ea=$("#expall"); if(ea) ea.onclick=async()=>{
    const txt=JSON.stringify(Backend.exportAll(),null,2);
    Backend.markExported();
    try{ await navigator.clipboard.writeText(txt); toast("Export profils copié."); }
    catch(e){ const t=$("#jsonin"); t.value=txt; toast("Export affiché ci-dessus."); }
  };
  app.querySelectorAll("[data-exp]").forEach(b=>b.onclick=async()=>{
    const p=LIBRARY.find(x=>x.id===b.dataset.exp); const txt=JSON.stringify(p,null,2);
    try{ await navigator.clipboard.writeText(txt); toast("JSON copié."); }
    catch(e){ const t=$("#jsonin"); t.value=txt; t.scrollIntoView({behavior:"smooth"}); toast("JSON affiché ci-dessus."); }
  });
  app.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{
    if(!confirm(`Supprimer « ${b.dataset.del} » et sa progression ?`)) return;
    await Backend.deleteProgram(b.dataset.del); await hydrate(); renderAdd(); toast("Supprimé.");
  });
  window.scrollTo(0,0);
}

/* ---- PROGRAM ---- */
function renderProgram(prog){
  // un seul accent (l'or) : la couleur propre au programme reste dans ses données, sans être affichée
  CUR = prog; setAccent("var(--lib-accent)");
  activeSession = prog.sessions[0].id;
  const wk = getWeek(prog.id);
  app.innerHTML = `<div class="view"><div class="wrap">
    <header>
      <div class="topbar"><div class="kicker">${esc(prog.tag||'')}</div>
        <button class="back" id="back">◂ Bibliothèque</button></div>
      <h1>${esc(dcase(prog.title))} ${esc(dcase(prog.title2))}</h1>
      <p class="lede">${esc(prog.intro||'')}</p>
      <div class="meta">
        <div class="weekbox"><span class="wl">Semaine</span>
          <button class="wbtn" id="wdown" aria-label="Semaine précédente">−</button>
          <div class="wnum" id="wnum">${wk}</div>
          <button class="wbtn" id="wup" aria-label="Semaine suivante">+</button></div>
        <div class="gprog"><div class="bar"><div class="fill" id="gfill"></div></div>
          <div class="lab"><span id="gtxt">0 / 0</span><span id="gpct">0%</span></div></div>
      </div>
      <div class="tabs" id="tabs"></div>
    </header>
    <main id="main"></main>
    <button class="reset" id="reset">↺ Réinitialiser la semaine</button>
    <footer>${esc(dcase(prog.title))} ${esc(dcase(prog.title2))} · ${Backend.isCloud()?"synchronisé":"local"} · surcharge progressive</footer>
  </div></div>`;
  $("#back").onclick=()=> location.hash="#/";
  $("#wup").onclick=()=> changeWeek(1);
  $("#wdown").onclick=()=> changeWeek(-1);
  $("#reset").onclick=()=>{ const wk=getWeek(CUR.id); if(confirm("Réinitialiser la semaine "+wk+" ?")){
    PROGRESS[CUR.id]=PROGRESS[CUR.id]||{}; PROGRESS[CUR.id]["w"+wk]={}; Backend.saveProgress(CUR.id,wk,{}); renderSession(); updateGlobal(); } };
  renderTabs(); renderSession(); updateGlobal(); window.scrollTo(0,0);
}
function changeWeek(d){
  const n = Math.max(1, Math.min(12, getWeek(CUR.id)+d));
  setWeek(CUR.id,n); $("#wnum").textContent=n; renderSession(); updateGlobal();
}
function renderTabs(){
  const tabs=$("#tabs"); tabs.innerHTML="";
  CUR.sessions.forEach(s=>{ const b=document.createElement("button");
    b.className="tab"+(s.id===activeSession?" active":""); b.setAttribute("aria-pressed",s.id===activeSession);
    b.innerHTML=`<div class="t">${esc(dcase(sText(s)))}</div><div class="s">${esc(s.sub||'')}</div>`;
    b.onclick=()=>{ activeSession=s.id; renderTabs(); renderSession(); updateGlobal(); };
    tabs.appendChild(b); });
}
function tempoGrid(t,key){ const L=["EXC","PAUSE","CONC","PAUSE"];
  return `<div class="tempo">`+t.map((n,i)=>`<div class="tcell${i===key?" key":""}"><div class="n">${esc(n)}</div><div class="l">${L[i]}</div></div>`).join("")+`</div>`; }
function exCard(s,ex,blockTimer){
  const wk=getWeek(CUR.id); const st=weekState(CUR.id,wk);
  const d=(st[s.id]&&st[s.id][ex.k])||{done:[],load:[]};
  const sets=ex.sets||1; let setsHtml="";
  for(let i=0;i<sets;i++){ const done=d.done&&d.done[i]; const lv=(d.load&&d.load[i]!=null)?d.load[i]:"";
    setsHtml+=`<div class="setcol"><button class="setbtn${done?" done":""}" data-s="${esc(s.id)}" data-k="${esc(ex.k)}" data-i="${i}" aria-label="Série ${i+1}" aria-pressed="${!!done}">${i+1}</button>${ex.load?`<input class="load" type="number" inputmode="decimal" placeholder="–" value="${esc(lv)}" data-ls="${esc(s.id)}" data-lk="${esc(ex.k)}" data-li="${i}" aria-label="Charge série ${i+1} (kg)"><div class="loadu" aria-hidden="true">kg</div>`:""}</div>`; }
  const entry=PROGRESSION[CUR.id]&&PROGRESSION[CUR.id][ex.k];
  let tierHtml="", rpeHtml="", testHtml="";
  if(ex.tiers && Array.isArray(ex.tiers.steps) && ex.tiers.steps.length){
    const ti=PL.effectiveTier(PROGRESSION,CUR.id,ex.k,wk,ex.tiers);
    tierHtml=`<div class="target tier">Palier ${ti+1}/${ex.tiers.steps.length} — ${esc(PL.tierLabel(ex.tiers,ti))}</div>`;
    const spark=PL.sparklineSVG(entry&&entry.hist, ex.tiers);
    if(spark) tierHtml+=`<div class="sparkrow">${spark}<span class="sparklab">évolution du palier</span></div>`;
    const prop=(entry&&entry.week===wk&&entry.next!=null)
      ? (entry.next>entry.tier?"→ prochaine séance : "+PL.tierLabel(ex.tiers,entry.next)
        :entry.next<entry.tier?"→ retour à : "+PL.tierLabel(ex.tiers,entry.next)
        :"→ maintien du palier") : "";
    const rv=d.rpe!=null?+d.rpe:null;
    rpeHtml=`<div class="setlab top">RPE 0-10 après l'exercice — ≤6 monte · 7-8 maintient · ≥9 ou douleur descend</div>
      <div class="rpe-pick" role="group" aria-label="RPE de l'exercice">${Array.from({length:11},(_,v)=>
        `<button class="rpe-b${rv===v?" on":""}" data-rs="${esc(s.id)}" data-rk="${esc(ex.k)}" data-v="${v}" aria-pressed="${rv===v}">${v}</button>`).join("")}</div>
      <div class="rpe-row">
        <button class="painbtn${d.pain?" on":""}" data-ps="${esc(s.id)}" data-pk="${esc(ex.k)}" aria-pressed="${!!d.pain}">Douleur</button>
        <span class="rpe-next" data-ns="${esc(s.id)}" data-nk="${esc(ex.k)}">${esc(prop)}</span>
      </div>`;
  }
  if(ex.test){
    const tests=(entry&&entry.tests)||[];
    const cur=tests.find(t=>t.d===today());
    const hist=tests.slice(-6).map(t=>
      `<span class="tres${t.reps>0?" win":""}">${esc(t.d.slice(5).split("-").reverse().join("/"))} → ${t.reps}</span>`).join("");
    testHtml=`<div class="setlab top">Résultat du jour — répétitions strictes réussies</div>
      <div class="rpe-row">
        <input class="load tin" type="number" inputmode="numeric" min="0" placeholder="–" value="${cur?cur.reps:""}" data-tt="${esc(ex.k)}" aria-label="Répétitions strictes réussies">
        <span class="rpe-next" data-tout="${esc(ex.k)}"></span>
      </div>
      ${hist?`<div class="tresrow">${hist}</div>`:""}`;
  }
  return `<div class="ex" data-ex data-rest-s="${blockTimer||90}">
    <button class="ex-top" data-toggle aria-expanded="false">
      <span class="anim a-${esc(ex.anim||'pulse')}">${figFor(ex.anim)}</span>
      <span class="ex-id"><span class="ex-name">${esc(ex.name)}</span><span class="ex-scheme">${esc(ex.reps||'')}</span></span>
      <span class="chev" aria-hidden="true">▶</span></button>
    <div class="ex-body"><div class="ex-inner">
      <div class="cue">${esc(ex.cue||'')}</div>
      ${ex.target?`<div class="target">Charge cible — ${esc(ex.target)}</div>`:""}
      ${tierHtml}
      ${ex.tempo?tempoGrid(ex.tempo,ex.key||0):""}
      <div class="setlab">Séries — coche${ex.load?" + note ta charge":""}</div>
      <div class="sets">${setsHtml}</div>
      <button class="rest" data-rest hidden></button>
      ${rpeHtml}
      ${testHtml}
      <div class="exbtns">
        <button class="gbtn" data-play><svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>Animer</button>
        ${ex.yt?`<a class="gbtn" href="${esc(ex.yt)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M10 15l5.2-3L10 9v6zm12-3c0 2-.2 3.4-.5 4.2-.3.9-1 1.6-1.9 1.9-.8.3-2.6.4-5.6.4s-4.8-.1-5.6-.4c-.9-.3-1.6-1-1.9-1.9C5.2 15.4 5 14 5 12s.2-3.4.5-4.2c.3-.9 1-1.6 1.9-1.9C8.2 5.6 10 5.5 13 5.5s4.8.1 5.6.4c.9.3 1.6 1 1.9 1.9.3.8.5 2.2.5 4.2z"/></svg>Vidéo</a>`:""}
      </div></div></div></div>`;
}
function renderSession(){
  stopRest();
  const s=CUR.sessions.find(x=>x.id===activeSession);
  let html=`<div class="shead"><h2>${esc(dcase(sText(s)))}</h2><div class="pill">${esc(dcase(s.pill))}</div></div><p class="sfocus">${esc(s.focus||'')}</p>`;
  s.blocks.forEach(b=>{ html+=`<div class="blk"><div class="blk-h"><div class="bl">${esc(dcase(b.label))}</div><div class="line"></div>`;
    html+=`</div>`; if(b.note) html+=`<div class="blk-note">${esc(b.note)}</div>`;
    (b.ex||[]).forEach(ex=> html+=exCard(s,ex,b.timer)); html+=`</div>`; });
  const logged=Backend.getLog().some(e=>e.d===today() && e.prog===CUR.id && e.s===s.id);
  html+=`<button class="donebtn${logged?" ok":""}" id="sdone" ${logged?"disabled":""}>${logged?"✓ Séance enregistrée aujourd'hui":"✓ Séance faite"}</button>`;
  $("#main").innerHTML=html; bindSession();
  $("#sdone").onclick=()=>{
    Backend.addLog({ d:today(), prog:CUR.id, s:s.id, w:getWeek(CUR.id) });
    toast("Séance enregistrée — bien joué."); renderSession();
  };
}
function findEx(sid,k){
  const s=CUR.sessions.find(x=>x.id===sid); if(!s) return null;
  let r=null; s.blocks.forEach(b=>(b.ex||[]).forEach(e=>{ if(e.k===k) r=e; })); return r;
}
/* réévalue le palier proposé dès qu'un RPE / douleur / série change */
function reevaluate(sid,k){
  const ex=findEx(sid,k);
  if(!ex||!ex.tiers||!Array.isArray(ex.tiers.steps)||!ex.tiers.steps.length) return;
  const wk=getWeek(CUR.id), st=weekState(CUR.id,wk);
  const d=(st[sid]&&st[sid][k])||{};
  if(d.rpe==null && !d.pain) return;
  const n=ex.sets||1, done=d.done||[];
  let all=true; for(let i=0;i<n;i++) if(!done[i]) all=false;
  const r=PL.recordRpe(PROGRESSION,CUR.id,k,wk,ex.tiers,d.rpe,!!d.pain,all);
  Backend.saveProgression(PROGRESSION);
  const out=$("#main").querySelector(`[data-ns="${sid}"][data-nk="${k}"]`);
  if(out) out.textContent = r.next>r.tier ? "→ prochaine séance : "+PL.tierLabel(ex.tiers,r.next)
    : r.next<r.tier ? "→ retour à : "+PL.tierLabel(ex.tiers,r.next)
    : "→ maintien du palier";
}
/* ---- repos inline : compte à rebours discret dans la carte après une série ---- */
let restInt=null, restEl=null;
function stopRest(){ clearInterval(restInt); restInt=null; if(restEl){ restEl.hidden=true; restEl=null; } }
function startRest(card, sec){
  stopRest();
  const el=card.querySelector("[data-rest]"); if(!el) return;
  const end=Date.now()+sec*1000; restEl=el; el.hidden=false;
  const fmt=r=>Math.floor(r/60)+":"+String(r%60).padStart(2,"0");
  const draw=rem=>{ el.textContent="REPOS "+fmt(rem)+" · toucher pour arrêter"; };
  draw(sec);
  el.onclick=stopRest;
  // calé sur l'heure de fin : écran verrouillé, les intervalles ralentissent mais le repos reste juste
  restInt=setInterval(()=>{ const rem=Math.ceil((end-Date.now())/1000); if(rem<=0){ softBeep(); stopRest(); } else draw(rem); },250);
}
function bindSession(){
  const main=$("#main");
  main.querySelectorAll("[data-toggle]").forEach(t=>{ t.onclick=()=>{ t.setAttribute("aria-expanded", t.closest("[data-ex]").classList.toggle("open")); }; });
  main.querySelectorAll(".setbtn").forEach(b=>{ b.onclick=()=>{ const {s,k,i}=b.dataset; const wk=getWeek(CUR.id); const st=weekState(CUR.id,wk);
    unlockAudio();
    st[s]=st[s]||{}; st[s][k]=st[s][k]||{done:[],load:[]}; st[s][k].done[i]=!st[s][k].done[i]; b.classList.toggle("done",st[s][k].done[i]); b.setAttribute("aria-pressed",!!st[s][k].done[i]);
    Backend.saveProgress(CUR.id,wk,st); updateGlobal(); reevaluate(s,k);
    // repos auto après une série cochée, sauf la dernière de l'exercice
    if(st[s][k].done[i]){
      const ex=findEx(s,k); const n=(ex&&ex.sets)||1;
      let done=0; for(let j=0;j<n;j++) if(st[s][k].done[j]) done++;
      const card=b.closest("[data-ex]");
      if(done<n) startRest(card, +card.dataset.restS||90); else stopRest();
    } else stopRest(); }; });
  main.querySelectorAll(".load[data-ls]").forEach(inp=>{ inp.onchange=()=>{ const {ls,lk,li}=inp.dataset; const wk=getWeek(CUR.id); const st=weekState(CUR.id,wk);
    st[ls]=st[ls]||{}; st[ls][lk]=st[ls][lk]||{done:[],load:[]}; st[ls][lk].load[li]=inp.value; Backend.saveProgress(CUR.id,wk,st); }; });
  main.querySelectorAll(".rpe-b").forEach(b=>{ b.onclick=()=>{ const {rs,rk}=b.dataset; const wk=getWeek(CUR.id); const st=weekState(CUR.id,wk);
    st[rs]=st[rs]||{}; st[rs][rk]=st[rs][rk]||{done:[],load:[]};
    const v=+b.dataset.v;
    st[rs][rk].rpe = st[rs][rk].rpe===v ? null : v;   // retoucher la valeur l'efface (comme vider l'ancien champ)
    b.parentNode.querySelectorAll(".rpe-b").forEach(x=>{ const on=+x.dataset.v===st[rs][rk].rpe; x.classList.toggle("on",on); x.setAttribute("aria-pressed",on); });
    Backend.saveProgress(CUR.id,wk,st); reevaluate(rs,rk); }; });
  main.querySelectorAll(".painbtn").forEach(b=>{ b.onclick=()=>{ const {ps,pk}=b.dataset; const wk=getWeek(CUR.id); const st=weekState(CUR.id,wk);
    st[ps]=st[ps]||{}; st[ps][pk]=st[ps][pk]||{done:[],load:[]};
    st[ps][pk].pain=!st[ps][pk].pain; b.classList.toggle("on",st[ps][pk].pain); b.setAttribute("aria-pressed",st[ps][pk].pain);
    Backend.saveProgress(CUR.id,wk,st); reevaluate(ps,pk); }; });
  main.querySelectorAll(".tin").forEach(inp=>{ inp.onchange=()=>{ const k=inp.dataset.tt;
    if(inp.value==="") return;
    const v=Math.max(0,Math.round(+inp.value)); inp.value=v;
    PL.recordTest(PROGRESSION,CUR.id,k,today(),v);
    Backend.saveProgression(PROGRESSION);
    const out=main.querySelector(`[data-tout="${k}"]`);
    if(out) out.textContent = v>0 ? "✓ "+v+" stricte"+(v>1?"s":"")+" — enregistré" : "enregistré — la prochaine est pour bientôt";
    toast("Test enregistré."); }; });
  main.querySelectorAll("[data-play]").forEach(p=>{ p.onclick=()=>{ const a=p.closest("[data-ex]").querySelector(".anim"); const on=a.classList.toggle("go"); p.classList.toggle("on",on); }; });
}
function updateGlobal(){
  const s=CUR.sessions.find(x=>x.id===activeSession); const wk=getWeek(CUR.id); const st=weekState(CUR.id,wk);
  let total=0,done=0;
  s.blocks.forEach(b=>(b.ex||[]).forEach(ex=>{ const n=ex.sets||1; total+=n; const arr=(st[s.id]&&st[s.id][ex.k]&&st[s.id][ex.k].done)||[]; for(let i=0;i<n;i++) if(arr[i]) done++; }));
  const pct=total?Math.round(done/total*100):0;
  $("#gfill").style.width=pct+"%"; $("#gtxt").textContent=`${done} / ${total} séries · ${dcase(sText(s))}`; $("#gpct").textContent=pct+"%";
}

/* ---- service worker + go ---- */
if("serviceWorker" in navigator){ window.addEventListener("load",()=> navigator.serviceWorker.register("sw.js").catch(()=>{}) ); }
boot();
