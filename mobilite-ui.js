/* ======================= PERF LAB — MOBILITÉ : ÉCRANS =======================
   Onglet Mobilité, pour les deux profils. Routes :
     #/mob            accueil : routine d'après-séance, routines toutes faites, positions
     #/mob/p/<id>     fiche d'une position
     #/mob/r/<clé>    une routine avant de la lancer
     #/mob/go/<clé>   le lecteur guidé (minuteur, côtés, enchaînement)
   Clés de routine : l'identifiant d'une routine toute faite ; « apres » ou « apres-<minutes> » (composée d'après la
   séance du jour de la Programmation) ; « zone-<groupe> » ou « zone-<groupe>-<minutes> » ; « p-<id> » (une position).
   Données et moteur : mobilite.js (PLMob). Chargé avant app.js ; utilise ses helpers ($, app, esc, toast,
   setAccent, today, unlockAudio, softBeep) au moment du rendu seulement.
   ============================================================================ */
const MobUI = (() => {
  const M = window.PLMob;
  const WHEN = { avant: "Avant la séance", apres: "Après la séance", tous: "À tout moment" };
  let area = "";            // filtre de la bibliothèque, gardé d'un écran à l'autre
  let prev = "", cur = "";  // routes, pour le retour d'une fiche vers sa routine
  let play = null;          // lecteur en cours

  const fmt = s => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : String(s); };
  const dur = p => (p.sides === 2 ? "2 × " : "") + (p.sec >= 60 && p.sec % 60 === 0 ? p.sec / 60 + " min" : p.sec + " s") + (p.sides === 2 ? " · un passage par côté" : "");
  const zoneNames = (zs, n) => zs.slice(0, n || 3).map(z => M.ZONES[z]).join(" · ");
  const daySeed = () => Math.floor(Date.parse(today() + "T00:00:00Z") / 864e5);

  /* séance de la Programmation qui sert de base : celle faite aujourd'hui, sinon la prochaine */
  function sessionOfDay(){
    try{
      if(Backend.activeProfile() !== "moss" || typeof CycleStore === "undefined" || CycleStore.needAuth()) return null;
      const cycle = CycleStore.getCycle(); if(!cycle) return null;
      const log = ((CycleStore.getAthlete() || {}).logs || {})[cycle.id] || window.PLCycle.newLog();
      const all = cycle.weeks.reduce((a, w) => a.concat(w.sessions, w.bonus ? [w.bonus] : []), []);
      const doneToday = all.filter(s => String((log.done || {})[s.id] || (log.bonus || {})[s.id] || "").startsWith(today())).pop();
      if(doneToday) return { cycle, session: doneToday, done: true };
      const v = window.PLCycle.weekView(cycle, log, today());
      const next = v.nextId && all.find(s => s.id === v.nextId);
      return next ? { cycle, session: next, done: false } : null;
    }catch(e){ return null; }
  }

  /* une séance par sa référence « <séance> » (cycle actif) ou « <cycle>/<séance> » */
  function sessionById(ref){
    try{
      if(Backend.activeProfile() !== "moss" || typeof CycleStore === "undefined" || CycleStore.needAuth()) return null;
      const parts = ref.split("/"), sid = parts.pop(), cid = parts[0];
      const cycle = cid ? CycleStore.getCycles().find(c => c.id === cid) : CycleStore.getCycle();
      const session = cycle && cycle.weeks.reduce((a, w) => a.concat(w.sessions, w.bonus ? [w.bonus] : []), []).find(s => s.id === sid);
      return session ? { cycle, session } : null;
    }catch(e){ return null; }
  }

  /* clé → routine { key, name, kicker, text, steps, sizes (durées proposées), minutes (durée visée), base } */
  function resolve(key){
    const preset = M.routine(key);
    if(preset) return { key, name: preset.name, kicker: WHEN[preset.when], text: preset.text, steps: preset.steps.map(M.get) };
    let m = key.match(/^p-(.+)$/);
    if(m){ const p = M.get(m[1]); return p ? { key, name: p.name, kicker: M.KINDS[p.kind], text: "", steps: [p], single: true } : null; }
    m = key.match(/^apres(?:-(\d+))?$/);
    if(m){
      const minutes = +m[1] || 10, sd = sessionOfDay();
      const zones = sd ? M.zonesForSession(sd.session, sd.cycle).slice(0, 4).map(z => z.zone) : [];
      const steps = M.buildRoutine({ zones, minutes, when: "apres", seed: daySeed() });
      return { key, base: "apres", minutes, sizes: [5, 10, 15], name: sd ? "Après ta séance" : "Après une séance", kicker: WHEN.apres, steps,
        text: sd && zones.length ? `Composée d'après « ${sd.session.title} » : ${zoneNames(zones, 4).toLowerCase()}.`
          : sd ? `« ${sd.session.title} » ne nomme pas de mouvement reconnu : voici un retour au calme du corps entier.`
          : "Un retour au calme du corps entier : hanches, dos, ischios, épaules." };
    }
    /* routine d'une séance précise, ouverte depuis son écran : « seance:<séance> » ou « seance:<cycle>/<séance> », durée en suffixe */
    m = key.match(/^seance:(.+?)(?::(\d+))?$/);
    if(m){
      const minutes = +m[2] || 10, sd = sessionById(m[1]);
      if(!sd) return null;
      const zones = M.zonesForSession(sd.session, sd.cycle).slice(0, 4).map(z => z.zone), title = sd.session.title.replace(/^Bonus · /, "");
      return { key, base: "seance:" + m[1], sep: ":", minutes, sizes: [5, 10, 15], name: "Après « " + title + " »", kicker: WHEN.apres,
        steps: M.buildRoutine({ zones, minutes, when: "apres", seed: daySeed() }), back: [title, "#/cf/s/" + m[1].split("/").map(encodeURIComponent).join("/")],
        text: zones.length ? `Composée d'après les mouvements de la séance : ${zoneNames(zones, 4).toLowerCase()}.` : "La séance ne nomme pas de mouvement reconnu : voici un retour au calme du corps entier." };
    }
    m = key.match(/^zone-([a-z]+)(?:-(\d+))?$/);
    if(m && M.AREAS[m[1]]){
      const a = M.AREAS[m[1]], minutes = +m[2] || 8;
      return { key, base: "zone-" + m[1], minutes, sizes: [5, 8, 12], name: a.name, kicker: "Routine par zone", steps: M.buildRoutine({ zones: a.zones, minutes, when: "tous", seed: daySeed() }),
        text: `${a.zones.map(z => M.ZONES[z]).join(", ")}. Les positions tournent d'un jour à l'autre.` };
    }
    return null;
  }

  function shell(kicker, title, body, back){
    setAccent("var(--lib-accent)");
    app.innerHTML = `<div class="view mob"><div class="wrap">
      <header${back ? "" : ' class="libhead"'}>
        <div class="topbar"><div class="kicker">${esc(kicker)}</div>
          ${back ? `<a class="back" id="mobback" href="${back[1]}">◂ ${esc(back[0])}</a>` : ""}</div>
        <h1>${esc(title)}</h1>
      </header>
      <main>${body}</main>
    </div></div>`;
  }
  const posCard = p => `<a class="card" href="#/mob/p/${p.id}" data-pos="${p.id}"><div class="tag">${esc(zoneNames(p.zones, 2))}</div><div class="ct">${esc(p.name)}</div>
      <div class="cmeta"><span>${esc(M.KINDS[p.kind])}</span><span>${esc(dur(p).split(" · ")[0])}</span>${p.equip ? `<span>${esc(M.EQUIP[p.equip])}</span>` : ""}</div></a>`;

  /* ---- accueil ---- */
  function renderHome(){
    const w = M.weekSummary(Backend.getMob(), today()), sd = sessionOfDay(), ap = resolve("apres");
    const bilan = w.count ? `Ces 7 derniers jours : <b>${w.count} routine${w.count > 1 ? "s" : ""}</b>, <b>${w.minutes} min</b>.`
      : "Aucune routine ces 7 derniers jours. Dix minutes après la séance suffisent pour commencer.";
    const routines = M.ROUTINES.map(r => `<a class="card" href="#/mob/r/${r.id}" data-routine="${r.id}"><div class="tag">${esc(WHEN[r.when])}</div><div class="ct">${esc(r.name)}</div>
      <div class="cb">${esc(r.text)}</div><div class="cmeta"><span>${M.minutesOf(r.steps.map(M.get))} min</span><span>${r.steps.length} positions</span></div></a>`).join("");
    const list = M.POSITIONS.filter(p => !area || p.zones.some(z => M.AREAS[area].zones.includes(z)));
    shell("Routines et positions", "Mobilité", `
      <p class="lede mob-bilan">${bilan}</p>
      <a class="mob-hero" href="#/mob/r/apres" data-apres>
        <div class="tag">${sd ? (sd.done ? "Séance faite aujourd'hui" : "Ta prochaine séance") : "Retour au calme"}</div>
        <div class="ct">${esc(ap.name)}</div>
        <div class="cb">${esc(ap.text)}</div>
        <div class="cmeta"><span>${M.minutesOf(ap.steps)} min</span><span>${ap.steps.length} positions</span><span>5, 10 ou 15 min</span></div>
      </a>
      <div class="shead"><h2>Routines</h2><span class="pill">${M.ROUTINES.length}</span></div>
      <div class="lib mob-lib">${routines}</div>
      <div class="shead"><h2>Positions</h2><span class="pill" id="mobcount">${list.length}</span></div>
      <div class="mob-chips" role="group" aria-label="Filtrer par zone">
        ${[["", "Toutes"]].concat(Object.keys(M.AREAS).map(k => [k, M.AREAS[k].name])).map(([k, n]) => `<button type="button" class="mob-chip" data-area="${k}" aria-pressed="${k === area}">${esc(n)}</button>`).join("")}
      </div>
      ${area ? `<a class="mob-zone" href="#/mob/r/zone-${area}">Routine « ${esc(M.AREAS[area].name)} » de 8 min ▸</a>` : ""}
      <div class="lib mob-lib" id="moblist">${list.map(posCard).join("")}</div>`);
    app.querySelectorAll("[data-area]").forEach(b => b.onclick = () => { area = b.dataset.area; const y = window.scrollY; renderHome(); window.scrollTo(0, y); });
  }

  /* ---- fiche d'une position ---- */
  function renderPosition(id){
    const p = M.get(id);
    if(!p){ location.hash = "#/mob"; return; }
    const from = /^mob\/r\//.test(prev) ? resolve(decodeURIComponent(prev.slice(6))) : null;
    const inR = M.ROUTINES.filter(r => r.steps.includes(id));
    shell(M.KINDS[p.kind], p.name, `
      <div class="mob-meta"><span>${esc(zoneNames(p.zones, 3))}</span><span>${esc(dur(p))}</span><span>${esc(M.EQUIP[p.equip])}</span><span>${esc(WHEN[p.when])}</span></div>
      <div class="mob-sec"><div class="cf-lab">Mise en place</div><p>${esc(p.setup)}</p></div>
      <div class="mob-sec"><div class="cf-lab">Points clés</div><ol class="cf-cues">${p.cues.map(c => `<li>${esc(c)}</li>`).join("")}</ol></div>
      <div class="mob-sec"><div class="cf-lab">À éviter</div><p>${esc(p.avoid)}</p></div>
      <a class="dbtn go mob-go" href="#/mob/go/p-${p.id}" data-start>Lancer le minuteur · ${esc(dur(p).split(" · ")[0])}</a>
      ${inR.length ? `<div class="mob-sec"><div class="cf-lab">Dans les routines</div><div class="mob-links">${inR.map(r => `<a href="#/mob/r/${r.id}">${esc(r.name)}</a>`).join("")}</div></div>` : ""}`,
      from ? [from.name, "#/" + prev] : ["Mobilité", "#/mob"]);
    bindStart();
  }

  /* ---- une routine avant de la lancer ---- */
  function renderRoutine(key){
    const r = resolve(key);
    if(!r || !r.steps.length || r.single){ location.hash = "#/mob"; return; }
    const equip = [...new Set(r.steps.map(p => p.equip).filter(Boolean))].map(e => M.EQUIP[e].toLowerCase());
    const min = M.minutesOf(r.steps);
    shell(r.kicker, r.name, `
      <p class="lede">${esc(r.text)}</p>
      ${r.sizes ? `<div class="mob-chips" role="group" aria-label="Durée">${r.sizes.map(n => `<a class="mob-chip" href="#/mob/r/${encodeURIComponent(r.base + (r.sep || "-") + n)}" data-size="${n}"${n === r.minutes ? ' aria-current="true"' : ""}>${n} min</a>`).join("")}</div>` : ""}
      <div class="mob-meta"><span>${min} min</span><span>${r.steps.length} positions</span><span>${equip.length ? "Matériel : " + esc(equip.join(", ")) : "Sans matériel"}</span></div>
      <ol class="mob-steps">${r.steps.map(p => `<li><a href="#/mob/p/${p.id}"><span><span class="mob-sn">${esc(p.name)}</span><span class="mob-sd">${esc(zoneNames(p.zones, 1))} · ${esc(dur(p).split(" · ")[0])}</span></span></a></li>`).join("")}</ol>
      <a class="dbtn go mob-go" href="#/mob/go/${encodeURIComponent(r.key)}" data-start>Commencer · ${min} min</a>`,
      r.back || ["Mobilité", "#/mob"]);
    bindStart();
  }
  /* le toucher qui lance le lecteur débloque le son (iOS) */
  const bindStart = () => app.querySelectorAll("[data-start]").forEach(a => a.addEventListener("click", () => { try{ unlockAudio(); }catch(e){} }));

  /* ---- lecteur guidé ----
     Une routine devient une suite de passages (un par côté) ; chacun commence par quelques secondes de mise en place.
     Le temps se lit sur l'horloge (échéance), pas sur le nombre de tics : il reste juste si l'onglet passe en arrière-plan. */
  function startPlayer(key){
    const r = resolve(key);
    if(!r || !r.steps.length){ location.hash = "#/mob"; return; }
    const parts = [];
    r.steps.forEach((p, si) => { for(let s = 0; s < p.sides; s++) parts.push({ p, si, side: p.sides === 2 ? (s ? "Côté droit" : "Côté gauche") : "" }); });
    play = { r, parts, i: 0, phase: "prep", left: M.SWITCH * 1000, end: 0, paused: false, timer: null, done: false };
    resume(); drawPlayer();
    play.timer = setInterval(tick, 200);
  }
  const now = () => MobUI.clock();
  function resume(){ play.end = now() + play.left; play.paused = false; }
  function tick(){
    if(!play || play.paused || play.done) return;
    play.left = play.end - now();
    if(play.left <= 0) advance(false); else drawTime();
  }
  /* fin d'une phase : la mise en place lance le passage ; la fin d'un passage ouvre le suivant */
  function advance(skip){
    if(play.phase === "prep" && !skip){ play.phase = "hold"; play.left = play.parts[play.i].p.sec * 1000; beep(); }
    else if(play.i >= play.parts.length - 1){ finish(); return; }
    else { play.i++; play.phase = "prep"; play.left = M.SWITCH * 1000; if(!skip) beep(); }
    if(!play.paused) resume();
    drawPlayer();
  }
  function back(){
    if(play.phase === "hold" && play.left < play.parts[play.i].p.sec * 1000 - 3000) play.phase = "prep";   // d'abord revenir au début du passage
    else if(play.i > 0){ play.i--; play.phase = "prep"; }
    play.left = M.SWITCH * 1000;
    if(!play.paused) resume();
    drawPlayer();
  }
  const beep = () => { try{ softBeep(); }catch(e){} };
  function drawTime(){
    const t = $("#mobtime"); if(!t) return;
    const s = fmt(play.left / 1000);
    if(t.textContent !== s) t.textContent = s;
    const part = play.parts[play.i], total = (play.phase === "prep" ? M.SWITCH : part.p.sec) * 1000;
    const bar = $("#mobbar"); if(bar) bar.style.transform = `scaleX(${Math.min(1, Math.max(0, 1 - play.left / total))})`;
  }
  function drawPlayer(){
    const { r, parts, i, phase, paused } = play, part = parts[i], p = part.p, next = parts[i + 1];
    setAccent("var(--lib-accent)");
    app.innerHTML = `<div class="view mob mob-play ${phase}"><div class="wrap">
      <header>
        <div class="topbar"><div class="kicker">${r.single ? esc(r.kicker) : `${esc(r.name)} · position ${part.si + 1} sur ${r.steps.length}`}</div>
          <a class="back" id="mobquit" href="#/mob/${r.single ? "p/" + p.id : "r/" + encodeURIComponent(r.key)}">Arrêter</a></div>
        <h1>${esc(p.name)}</h1>
      </header>
      <main>
        <div class="mob-clock" role="timer" aria-label="${phase === "prep" ? "Mise en place" : "Temps restant"}">
          <div class="mob-phase" id="mobphase">${phase === "prep" ? "Installe-toi" : "Tiens la position"}${part.side ? " · " + esc(part.side) : ""}</div>
          <div class="mob-time" id="mobtime">${fmt(play.left / 1000)}</div>
          <div class="mob-track"><div class="mob-bar" id="mobbar"></div></div>
        </div>
        <div class="mob-ctl">
          <button type="button" class="dbtn" id="mobprev" aria-label="Revenir en arrière">◂</button>
          <button type="button" class="dbtn go" id="mobpause" aria-pressed="${paused}">${paused ? "Reprendre" : "Pause"}</button>
          <button type="button" class="dbtn" id="mobnext" aria-label="Passer à la suite">▸</button>
        </div>
        <div class="mob-sec"><div class="cf-lab">Mise en place</div><p>${esc(p.setup)}</p></div>
        <div class="mob-sec"><div class="cf-lab">Points clés</div><ol class="cf-cues">${p.cues.map(c => `<li>${esc(c)}</li>`).join("")}</ol></div>
        <div class="mob-sec"><div class="cf-lab">À éviter</div><p>${esc(p.avoid)}</p></div>
        <p class="mob-next" id="mobnextlab">${next ? "Ensuite : " + esc(next.p.name) + (next.side ? " · " + esc(next.side.toLowerCase()) : "") : "Dernier passage."}</p>
      </main>
    </div></div>`;
    $("#mobpause").onclick = () => { try{ unlockAudio(); }catch(e){}
      if(play.paused) resume(); else { play.left = Math.max(0, play.end - now()); play.paused = true; }
      const b = $("#mobpause"); b.textContent = play.paused ? "Reprendre" : "Pause"; b.setAttribute("aria-pressed", play.paused); };
    $("#mobnext").onclick = () => advance(true);
    $("#mobprev").onclick = back;
    drawTime();
  }
  async function finish(){
    const { r } = play, min = M.minutesOf(r.steps);
    clearInterval(play.timer); play.done = true; beep();
    const store = M.addEntry(Backend.getMob(), { d: today(), r: r.base || r.key, n: r.name, min });
    try{ await Backend.saveMob(store); }catch(e){}
    const w = M.weekSummary(store, today());
    shell("Mobilité", r.single ? "Position tenue" : "Routine terminée", `
      <p class="lede"><b>${esc(r.name)}</b> · ${min} min.</p>
      <div class="mob-meta"><span>Ces 7 derniers jours : ${w.count} routine${w.count > 1 ? "s" : ""}</span><span>${w.minutes} min</span></div>
      <a class="dbtn go mob-go" href="#/mob" id="mobdone">Retour à la mobilité</a>`);
    play = null;
    window.scrollTo(0, 0);
  }
  /* quitter le lecteur (autre écran, autre onglet) : le minuteur s'arrête, rien n'est enregistré */
  function leave(){ if(play){ clearInterval(play.timer); play = null; } }

  function route(h){
    leave();
    if(h !== cur){ prev = cur; cur = h; }
    let m;
    if((m = h.match(/^mob\/p\/(.+)$/))) renderPosition(decodeURIComponent(m[1]));
    else if((m = h.match(/^mob\/r\/(.+)$/))) renderRoutine(decodeURIComponent(m[1]));
    else if((m = h.match(/^mob\/go\/(.+)$/))) startPlayer(decodeURIComponent(m[1]));
    else renderHome();
    window.scrollTo(0, 0);
  }

  return { route, leave, resolve, clock: () => Date.now(), state: () => play && { i: play.i, phase: play.phase, left: play.left, paused: play.paused, parts: play.parts.length } };
})();
