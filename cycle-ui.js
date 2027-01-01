/* ======================= PERF LAB — PROGRAMMATION : ÉCRANS =======================
   Module réservé au profil Moss. Routes :
     #/cf           Ta semaine (file ordonnée de 4 séances + bonus + team WOD)
     #/cf/s/<sid>   une séance du cycle actif
     #/cf/s/<cycle>/<sid>  une séance d'un ancien cycle (ouverte depuis Ton mois)
     #/cf/mois      ton mois (calendrier des séances faites, tous cycles confondus)
     #/cf/programme ton programme (objectifs, semaines, charges)
     #/cf/stats     tes stats (assiduité, grille du cycle, metcons, force)
     #/cf/max       tes max
     #/cf/import    importer un cycle
     #/cf/m         fiches mouvement (index)
     #/cf/m/<id>    une fiche mouvement
     #/cf/login     connexion (CLOUD, sans création de compte)
   Chargé avant app.js ; utilise ses helpers ($, app, esc, toast, setAccent,
   today) au moment du rendu seulement.
   ================================================================================= */
const CycleUI = (() => {
  const C = window.PLCycle;
  const ACC = "var(--cf-accent)";
  const PHASE = { base: "Base", montee: "Montée", surcharge: "Surcharge", decharge: "Décharge", test: "Test" };
  const DAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

  /* ---- dates AAAA-MM-JJ (UTC, comme cycle.js) ---- */
  const utc = iso => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const addDays = (iso, n) => new Date(utc(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
  const ddmm = iso => iso.slice(8, 10) + "/" + iso.slice(5, 7);
  const dayLabel = iso => DAYS[utc(iso).getUTCDay()] + " " + ddmm(iso);

  /* journal du cycle dans le blob athlète (créé à la première écriture) */
  function logFor(athlete, cycle){
    athlete.logs[cycle.id] = athlete.logs[cycle.id] || C.newLog();
    return athlete.logs[cycle.id];
  }
  const nowStamp = () => { const d = new Date(); return `${today()}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const minutesOf = s => s.blocks.filter(b => !b.optional).reduce((a, b) => a + (Number(b.minutes) || 0), 0);
  const isMoss = () => Backend.activeProfile() === "moss";
  /* bouton désactivé pendant l'envoi : pas de double tap pendant que Supabase répond */
  const busy = fn => async function(){ if(this.disabled) return; this.disabled = true; try{ await fn(); } finally{ this.disabled = false; } };

  /* gabarit commun ; le défilement est remis en haut par route(), pas ici :
     déplier un bloc re-rend l'écran sans faire sauter la page */
  function shell(kicker, title, body, back = ["Bibliothèque", "#/"], cls = ""){
    setAccent(ACC);
    app.innerHTML = `<div class="view cf${cls ? " " + cls : ""}"><div class="wrap">
      <header>
        <div class="topbar"><div class="kicker">${esc(kicker)}</div>
          <button class="back" id="cfback">◂ ${esc(back[0])}</button></div>
        <h1>${title}</h1>
      </header>
      <main>${body}</main>
    </div></div>`;
    $("#cfback").onclick = () => location.hash = back[1];
  }

  /* ---- carte de la bibliothèque ---- */
  function libraryCard(){
    if(!isMoss()) return "";
    const cycle = CycleStore.getCycle();
    let blurb = "Importe ton cycle pour démarrer.", meta = "Aucun cycle";
    if(cycle){
      const v = C.weekView(cycle, logFor(CycleStore.getAthlete(), cycle), today());
      const done = v.sessions.filter(s => s.status === "done").length;
      blurb = v.state === "upcoming" ? `${esc(cycle.title)} démarre le ${dayLabel(cycle.start)}.`
        : v.state === "finished" ? `${esc(cycle.title)} terminé.`
        : v.nextId ? `Prochaine : ${esc(v.sessions.find(s => s.id === v.nextId).title)}.`
        : "Semaine bouclée. Reste le team WOD.";
      meta = `Semaine ${v.weekIndex + 1} sur ${cycle.weeks.length} · ${done}/${v.sessions.length} séances`;
    }
    return `<a class="card cfcard" href="#/cf" data-cf>
      <div class="tag">Programmation</div>
      <div class="ct">Ton cycle CrossFit</div>
      <div class="cb">${blurb}</div>
      <div class="cs">${meta}</div>
    </a>`;
  }

  /* ---- Ta semaine ---- */
  function decisionHtml(cycle, v){
    const d = v.decision;
    const order = C.sessionOrder(cycle);
    const weeks = [...new Set(d.missed.map(sid => Math.floor(order.indexOf(sid) / 4) + 1))];
    const many = weeks.length > 1;
    const title = many
      ? `${d.missed.length} séances manquées · semaines ${weeks[0]} à ${weeks[weeks.length - 1]}`
      : `Semaine ${weeks[0]} terminée à ${4 - d.missed.length} sur 4`;
    return `<div class="cf-decide">
      <div class="cf-lab">Ta semaine a débordé</div>
      <div class="cf-dt">${title}</div>
      <p>Rattraper : tu reprends là où tu t'es arrêté. Passer : tu sautes à la semaine du calendrier, le cycle garde son rythme.</p>
      <div class="cf-dbtns">
        <button class="dbtn go" data-decide="catchup">${many ? "Les" : "La"} rattraper</button>
        <button class="dbtn" data-decide="skip">${many ? "Les" : "La"} passer</button>
      </div>
    </div>`;
  }

  /* ---- récupération du jour et bol de régularité (données de la Salle, blob `salle` du profil) ----
     Le score n'ajuste jamais les charges de la Programmation : il s'affiche avec une suggestion. */
  let readyEdit = false;
  function readyHtml(){
    const S = window.PLSalle, St = window.PLSalleStore; if(!S || !St) return "";
    const r = S.readyFor(St.get(Backend.activeProfile()), today());
    return `<section class="cf-ready" aria-label="Récupération du jour">
      <div class="cf-rrow"><span class="cf-lab">Récupération du jour</span>
        <span class="cf-rv${r.today ? "" : " none"}">${r.today ? r.v : "à saisir"}</span>
        <button class="dbtn" id="cfready-edit" aria-expanded="${readyEdit}">${readyEdit ? "Fermer" : r.today ? "Modifier" : "Saisir"}</button></div>
      ${readyEdit ? `<div class="cf-redit"><input type="range" id="cfready" min="0" max="100" step="1" value="${r.v}" aria-label="Score de récupération Athlytic, de 0 à 100">
        <output id="cfready-v" for="cfready">${r.v}</output><button class="dbtn go" id="cfready-save">Enregistrer</button></div>` : ""}
      <p class="cf-rtip">${r.today ? esc(S.cfTip(r.v)) : "Ton score Athlytic du matin. Il ne change pas tes charges : il t'oriente."}</p>
    </section>`;
  }
  function bowlHtml(cycles, athlete){
    const S = window.PLSalle, St = window.PLSalleStore; if(!S || !St) return "";
    const salle = St.get(Backend.activeProfile()), days = S.historyDays(Backend.getLog(), athlete, salle);
    const b = S.bowlSlots({ days, today: today(), weeks: 5, target: S.weekTarget(cycles, S.norm(salle).perWeek), since: [...days].sort()[0] || today() });
    const n = b.slots.length, R = 19, c = 26, gap = .06, arc = (k) => {
      const a0 = -Math.PI / 2 + k / n * 2 * Math.PI + gap / 2, a1 = -Math.PI / 2 + (k + 1) / n * 2 * Math.PI - gap / 2, p = a => (c + R * Math.cos(a)).toFixed(2) + " " + (c + R * Math.sin(a)).toFixed(2);
      return `M${p(a0)} A${R} ${R} 0 0 1 ${p(a1)}`; };
    const ring = b.slots.map((t, k) => `<path class="s-${t}" d="${arc(k)}"/>`).join("");
    const gold = b.slots.filter(x => x === "g").length;
    return `<a class="cf-bowl" href="#/salle/bol" aria-label="Régularité : ${b.held} séances tenues sur ${n} en 5 semaines. Ouvrir le bol dans la Salle.">
      <svg viewBox="0 0 52 52" aria-hidden="true">${ring}</svg>
      <span class="cf-st"><b>Régularité · ${b.held} sur ${n}</b><small>${b.cracks ? b.cracks + (b.cracks > 1 ? " fissures à réparer" : " fissure à réparer") : gold ? gold + (gold > 1 ? " fissures réparées à l'or" : " fissure réparée à l'or") : "aucune fissure"} · 5 semaines</small></span></a>`;
  }
  function bindReady(rerender){
    const S = window.PLSalle, St = window.PLSalleStore, edit = app.querySelector("#cfready-edit"); if(!edit) return;
    edit.onclick = () => { readyEdit = !readyEdit; rerender(); if(readyEdit){ const r = app.querySelector("#cfready"); if(r) r.focus(); } };
    const range = app.querySelector("#cfready"), out = app.querySelector("#cfready-v");
    if(range) range.oninput = () => { out.textContent = range.value; };
    const save = app.querySelector("#cfready-save");
    if(save) save.onclick = () => { const pid = Backend.activeProfile(); St.save(pid, S.setReady(St.get(pid), today(), +range.value)); readyEdit = false; toast("Récupération du jour notée."); rerender(); };
  }

  function renderWeek(){
    const cycle = CycleStore.getCycle();
    if(!cycle){
      shell("Programmation", "Ta semaine", `
        <div class="cf-empty"><p>Aucun cycle importé pour l'instant.</p>
          <a class="dbtn go" href="#/cf/import">Importer un cycle</a></div>
        ${footer()}`);
      bindFooter();
      return;
    }
    const athlete = CycleStore.getAthlete();
    const v = C.weekView(cycle, logFor(athlete, cycle), today());
    const w = v.week, wStart = addDays(cycle.start, v.weekIndex * 7);
    const done = v.sessions.filter(s => s.status === "done").length;

    let banner = "";
    if(v.state === "upcoming") banner = `<div class="cf-note">Le cycle démarre le ${dayLabel(cycle.start)} · tout est déjà ouvert : ce que tu coches compte dans le cycle.</div>`;
    else if(v.state === "finished") banner = `<div class="cf-note">Cycle terminé · prépare le cycle suivant avec Claude.</div>`;
    else if(v.decision) banner = decisionHtml(cycle, v);

    let next = "";
    if(v.nextId){
      const i = w.sessions.findIndex(x => x.id === v.nextId), s = w.sessions[i];
      next = `<div class="cf-next">
        <div class="cf-lab">Prochaine séance · ${i + 1} sur 4</div>
        <div class="cf-nt">${esc(s.title)}</div>
        <div class="cf-nm">${minutesOf(s)} min · ${s.blocks.filter(b => !b.optional).map(b => esc(b.title)).join(" · ")}</div>
        <button class="dbtn go" data-open="${esc(s.id)}">Ouvrir</button>
      </div>`;
    } else if(v.state !== "finished" && done === 4){
      next = `<div class="cf-next cf-closed"><div class="cf-lab">Semaine bouclée</div>
        <div class="cf-nt">4 séances sur 4</div>
        <div class="cf-nm">Reste le team WOD dimanche à la salle.</div></div>`;
    }

    const STATUS = { done: "faite", skipped: "passée", next: "à faire", todo: "ensuite", locked: "semaine suivante" };
    const rows = v.sessions.map((s, i) => `
      <button class="cf-sess st-${s.status}" data-sess="${esc(s.id)}">
        <span class="cf-num">${s.status === "done" ? "✓" : i + 1}</span>
        <span class="cf-st"><b>${esc(s.title)}</b><small>${s.status === "done" ? "faite " + dayLabel(s.date) : STATUS[s.status]}</small></span>
      </button>`).join("");
    const bonus = v.bonus ? `
      <div class="cf-bonus">
        <button class="cf-bopen" data-sess="${esc(v.bonus.id)}"><span class="cf-num">+</span>
          <span class="cf-st"><b>Bonus · facultatif</b><small>${esc(v.bonus.title)}</small></span></button>
        ${v.bonus.date ? `<span class="cf-bdate">fait ${dayLabel(v.bonus.date)}</span>`
          : v.state !== "finished" ? `<button class="dbtn" data-bonus="${esc(v.bonus.id)}">Fait</button>` : ""}
      </div>` : "";
    const wod = `<div class="cf-wod"><span class="cf-num">D</span>
      <span class="cf-st"><b>Team WOD à la salle</b><small>Compté dans ta semaine</small></span>
      <span class="cf-bdate">${dayLabel(addDays(cycle.start, Math.max(0, C.calendarWeek(cycle, today())) * 7 + 6))}</span></div>`;

    shell("Programmation", "Ta semaine", `
      ${segHtml("week")}
      <p class="lede">${esc(cycle.title)} · Semaine ${v.weekIndex + 1} sur ${cycle.weeks.length}${w.bloc && w.phase !== "test" ? ` · Bloc ${esc(w.bloc)}` : ""} · ${esc(PHASE[w.phase] || w.phase)}
        <br><span class="nw">${ddmm(wStart)} → ${ddmm(addDays(wStart, 6))}</span></p>
      ${w.intent ? `<p class="cf-intent">${esc(w.intent)}</p>` : ""}
      ${banner}
      <div id="cfdead">${deadHtml(cycle)}</div>
      ${readyHtml()}
      <div class="cf-prog"><div class="cf-bar"><div style="width:${done * 25}%"></div></div><span>${done} sur 4</span></div>
      ${next}
      <div class="blk"><div class="blk-h"><div class="bl">Dans l'ordre, le jour qui t'arrange</div><div class="line"></div></div>
        <div class="cf-list">${rows}${bonus}${wod}</div></div>
      ${bowlHtml(CycleStore.getCycles(), athlete)}
      ${footer()}`);
    bindReady(renderWeek); watchVideos(cycle);

    app.querySelectorAll("[data-open],[data-sess]").forEach(b => b.onclick = () => location.hash = "#/cf/s/" + (b.dataset.open || b.dataset.sess));
    app.querySelectorAll("[data-decide]").forEach(b => b.onclick = busy(async () => {
      const a = CycleStore.getAthlete();
      C.applyDecision(logFor(a, cycle), cycle, today(), b.dataset.decide);
      await CycleStore.saveAthlete(a);
      toast(b.dataset.decide === "skip" ? "Séances passées : on reprend au calendrier." : "On rattrape dans l'ordre.");
      renderWeek();
    }));
    app.querySelectorAll("[data-bonus]").forEach(b => b.onclick = busy(async () => {
      const a = CycleStore.getAthlete();
      C.markBonus(logFor(a, cycle), b.dataset.bonus, today());
      await CycleStore.saveAthlete(a);
      toast("Bonus noté.");
      renderWeek();
    }));
    bindFooter();
  }

  /* bascule Semaine / Mois */
  const segHtml = active => `<nav class="cf-seg" aria-label="Vue">
      <a href="#/cf"${active === "week" ? ' aria-current="page"' : ""}>Semaine</a>
      <a href="#/cf/mois"${active === "month" ? ' aria-current="page"' : ""}>Mois</a></nav>`;

  /* ---- Ton mois : séances faites à leur date, team WOD le dimanche ---- */
  let MS = { ym: null, sel: null };
  const shiftYm = (ym, d) => {
    let [y, m] = ym.split("-").map(Number);
    m += d; if(m < 1){ m = 12; y--; } if(m > 12){ m = 1; y++; }
    return `${y}-${String(m).padStart(2, "0")}`;
  };
  const ITEM_ARIA = { session: it => `séance ${it.n} faite`, bonus: () => "bonus fait", wod: () => "team WOD" };

  /* séance du cycle actif : #/cf/s/<sid> ; d'un ancien cycle : #/cf/s/<cycle>/<sid>
     (les identifiants w1s1… se répètent d'un cycle à l'autre) */
  const sKey = (sid, cid) => (cid ? cid + "/" : "") + sid;
  function sessHref(cid, sid){
    const act = CycleStore.getCycle();
    return "#/cf/s/" + (act && act.id === cid ? "" : encodeURIComponent(cid) + "/") + encodeURIComponent(sid);
  }

  /* cycles : tous les cycles connus (getCycles) ; cycle : l'actif */
  function dayDetail(cycles, cycle, athlete, cell, td){
    const titleOf = cid => { const c = cycles.find(x => x.id === cid); return c ? c.title : ""; };
    const rows = cell.items.map(it => {
      if(it.type === "wod") return `<div class="cf-ditem"><b>Team WOD à la salle · compté dans ta semaine.</b></div>`;
      const link = `<a href="${sessHref(it.cid, it.id)}">Revoir la séance</a>`;
      const named = it.cid !== cycle.id ? esc(titleOf(it.cid)) : "";   // ancien cycle : on dit lequel
      if(it.type === "bonus") return `<div class="cf-ditem"><b>Bonus · ${esc(it.title.replace(/^Bonus · /, ""))}</b>${named ? `<small>${named}</small>` : ""}${link}</div>`;
      const sc = (((athlete.logs || {})[it.cid] || {}).scores || {})[it.id];
      return `<div class="cf-ditem"><b>Séance ${it.n} · ${esc(it.title)}</b>
        <small>${named ? named + " · " : ""}Semaine ${it.wi + 1} · ${sc ? "score : " + esc(sc.text) : "pas de score"}</small>${link}</div>`;
    });
    if(!rows.length){
      const iso = cell.iso, at = C.cycleAt(cycles, iso), lastEnd = cycles.map(C.cycleEnd).sort().pop();
      let msg = "Repos.", link = "";
      if(iso < cycles[0].start) msg = `Avant le début du cycle (${dayLabel(cycles[0].start)}).`;
      else if(iso > lastEnd) msg = "Après la fin du cycle.";
      else if(!at) msg = "Entre deux cycles.";
      else if(iso === td && at.id === cycle.id){
        const v = C.weekView(cycle, logFor(athlete, cycle), td);
        if(v.nextId){
          const i = v.week.sessions.findIndex(s => s.id === v.nextId);
          msg = `Prochaine séance : Séance ${i + 1} · ${esc(v.week.sessions[i].title)}.`;
          link = `<a href="#/cf">Voir ta semaine</a>`;
        }
      } else if(iso > td) msg = "À venir : tes séances se placent ici le jour où tu les fais.";
      rows.push(`<div class="cf-ditem"><p>${msg}</p>${link}</div>`);
    }
    return `<div class="cf-dday"><div class="cf-lab">${dayLabel(cell.iso)}</div>${rows.join("")}</div>`;
  }

  function renderMonth(){
    const cycle = CycleStore.getCycle();
    if(!cycle){ location.hash = "#/cf"; return; }
    const athlete = CycleStore.getAthlete(), cycles = CycleStore.getCycles(), td = today();
    const b = C.monthBounds(cycles, td), [y, mo] = MS.ym.split("-").map(Number);
    const g = C.monthGrid(cycles, athlete.logs, y, mo, td), all = g.weeks.flat();
    const chip = it => `<span class="cf-chip c-${it.type}${it.past ? " past" : ""}">${it.chip}</span>`;
    const cells = all.map(c => `<button class="cf-day${c.inMonth ? "" : " out"}${c.today ? " today" : ""}${c.iso === MS.sel ? " sel" : ""}"
        data-day="${c.iso}"${c.inMonth ? "" : " disabled"}
        aria-label="${dayLabel(c.iso)}${c.items.map(it => ", " + ITEM_ARIA[it.type](it)).join("")}">
        <span class="cf-dn">${c.day}</span><span class="cf-chips">${c.items.map(chip).join("")}</span></button>`).join("");
    const sel = MS.sel && all.find(c => c.iso === MS.sel && c.inMonth);
    shell("Programmation", "Ton mois", `
      ${segHtml("month")}
      <div class="cf-mnav">
        <button class="dbtn" id="cfprev" aria-label="Mois précédent"${MS.ym <= b.min ? " disabled" : ""}>‹</button>
        <div class="cf-mlabel">${g.label}</div>
        <button class="dbtn" id="cfnext" aria-label="Mois suivant"${MS.ym >= b.max ? " disabled" : ""}>›</button>
      </div>
      <div class="cf-cal">
        <div class="cf-dow" aria-hidden="true">${["L", "M", "M", "J", "V", "S", "D"].map(d => `<span>${d}</span>`).join("")}</div>
        <div class="cf-grid">${cells}</div>
      </div>
      <div class="cf-legend">
        <span><span class="cf-chip c-session">S1</span>séance faite</span>
        <span><span class="cf-chip c-bonus">B</span>bonus</span>
        <span><span class="cf-chip c-wod">T</span>team WOD</span>
        <span><span class="cf-todaykey"></span>aujourd'hui</span>
      </div>
      ${sel ? dayDetail(cycles, cycle, athlete, sel, td) : `<div class="cf-dday"><p>Touche un jour.</p></div>`}
      ${footer()}`);
    const go = d => { MS.ym = shiftYm(MS.ym, d); MS.sel = td.slice(0, 7) === MS.ym ? td : null; renderMonth(); };
    $("#cfprev").onclick = () => go(-1);
    $("#cfnext").onclick = () => go(1);
    app.querySelectorAll(".cf-day:not([disabled])").forEach(btn => btn.onclick = () => { MS.sel = btn.dataset.day; renderMonth(); });
    bindFooter();
  }

  /* ---- Ton programme : le cycle, ses objectifs, chaque semaine en charges ---- */
  const PHASE_COLOR = { base: "var(--phase-base)", montee: "var(--phase-montee)", surcharge: "var(--phase-surcharge)", decharge: "var(--phase-decharge)", test: "var(--phase-test)" };
  let PS = { wi: 0 };
  function progLine(l){
    if(l.kind === "strength") return `<span>${esc(l.name)} · ${l.test
      ? `test ${esc(l.test)} · ${l.maxKg != null ? "max actuel " + fmtKg(l.maxKg) : "pas encore de max"}`
      : `${esc(l.scheme)} · ${l.kg != null ? fmtKg(l.kg) : "saisis ton max"}`}</span>`;
    if(l.kind === "skill") return `<span>${esc(l.title)} · ${esc(l.text)}</span>`;
    return `<span>Metcon · ${esc(l.title)}</span>`;
  }

  function renderProgramme(){
    const cycle = CycleStore.getCycle();
    if(!cycle){ location.hash = "#/cf"; return; }
    const athlete = CycleStore.getAthlete(), log = logFor(athlete, cycle);
    const nW = cycle.weeks.length;
    PS.wi = Math.min(PS.wi, nW - 1);   // cycle réimporté plus court
    const p = C.programmeWeek(cycle, athlete.maxes, PS.wi);
    const goals = (cycle.goals || []).length ? `<div class="cf-goals"><div class="cf-lab">Objectifs du cycle</div>
      ${cycle.goals.map(g => `<div class="cf-goal"><span class="cf-glab">${esc(g.label)}</span><span>${esc(g.text)}</span></div>`).join("")}</div>` : "";
    const strip = cycle.weeks.map((w, i) => `<button class="cf-wk" data-week="${i}" aria-pressed="${i === PS.wi}"
        aria-label="Semaine ${i + 1}, ${esc(PHASE[w.phase] || w.phase)}"><span>${i + 1}</span>
        <span class="cf-wbar" style="background:${PHASE_COLOR[w.phase] || PHASE_COLOR.decharge}"></span></button>`).join("");
    const legend = Object.keys(PHASE).map(k => `<span><span class="cf-wbar" style="background:${PHASE_COLOR[k]}"></span>${PHASE[k]}</span>`).join("");
    const card = (sid, head, body, st) => `<button class="cf-pcard" data-psess="${esc(sid)}">
        <span class="cf-pbody"><b>${head}</b>${body}</span>${st ? `<span class="cf-bdate">${st}</span>` : ""}</button>`;
    const status = sid => log.done[sid] ? `faite ${ddmm(log.done[sid])}` : (log.skipped || []).includes(sid) ? "passée" : "";
    const cards = p.sessions.map(s => card(s.id, `Séance ${s.n} · ${esc(s.title)}`, s.lines.map(progLine).join(""), status(s.id))).join("")
      + (p.bonus ? card(p.bonus.id, `Bonus · ${esc(p.bonus.title.replace(/^Bonus · /, ""))}`, `<span>Facultatif</span>`,
          (log.bonus || {})[p.bonus.id] ? `fait ${ddmm(log.bonus[p.bonus.id])}` : "") : "");
    shell("Programmation", "Ton programme", `
      <p class="lede">${esc(cycle.title)} · ${nW} semaines · <span class="nw">${ddmm(cycle.start)} → ${ddmm(C.cycleEnd(cycle))}</span></p>
      ${goals}
      <div class="cf-lab cf-mt">Les ${nW} semaines</div>
      <div class="cf-strip">${strip}</div>
      <div class="cf-plegend">${legend}</div>
      <div class="cf-whead">
        <div class="cf-lab" style="color:${PHASE_COLOR[p.phase] || PHASE_COLOR.decharge}">Semaine ${p.n} · ${esc(PHASE[p.phase] || p.phase)}${p.bloc && p.phase !== "test" ? ` · Bloc ${esc(p.bloc)}` : ""}</div>
        <div class="cf-wdates">${ddmm(p.start)} → ${ddmm(p.end)}</div>
        ${p.intent ? `<p class="cf-p">${esc(p.intent)}</p>` : ""}
      </div>
      <div class="cf-pcards">${cards}</div>
      <p class="cf-rest cf-mt">Charges calculées sur tes max, arrondies à 2,5 kg. Elles se recalculent dès qu'un max change.</p>
      ${Object.keys(cycle.movements || {}).length ? `<a class="cf-flink cf-mt" href="#/cf/m">Fiches mouvement</a>` : ""}
      ${footer()}`, ["Ta semaine", "#/cf"]);
    // bandeau plus large que l'écran (9 × 44 px) : la semaine choisie est ramenée au centre
    const band = $(".cf-strip"), on = band.querySelector('[aria-pressed="true"]');
    band.scrollLeft += on.getBoundingClientRect().left - band.getBoundingClientRect().left - (band.clientWidth - on.offsetWidth) / 2;
    app.querySelectorAll("[data-week]").forEach(b => b.onclick = () => { PS.wi = +b.dataset.week; renderProgramme(); });
    app.querySelectorAll("[data-psess]").forEach(b => b.onclick = () => location.hash = "#/cf/s/" + encodeURIComponent(b.dataset.psess));
    bindFooter();
  }

  /* état de la synchro (CLOUD) : envoi en attente ou refusé, jamais silencieux */
  function syncLine(){
    if(!CycleStore.isCloud()) return "";
    const st = CycleStore.syncState();
    if(st.error) return `<div class="cf-sync err">Envoi refusé par le serveur : ${esc(st.error)}. Tes données restent sur ce téléphone.</div>`;
    if(st.pending) return `<div class="cf-sync">Envoi en attente : il repart au retour du réseau.</div>`;
    return `<div class="cf-sync ok">Synchronisé.</div>`;
  }
  function footer(){
    const u = CycleStore.isCloud() && CycleStore.user();
    return `${syncLine()}<div class="cf-list cf-foot">
      <a class="cf-link" href="#/cf/stats"><span class="cf-st"><b>Tes stats</b><small>Assiduité, metcons, force</small></span><span class="cf-chev">›</span></a>
      <a class="cf-link" href="#/cf/programme"><span class="cf-st"><b>Ton programme</b><small>Toutes les semaines du cycle</small></span><span class="cf-chev">›</span></a>
      <a class="cf-link" href="#/cf/max"><span class="cf-st"><b>Tes max</b><small>Ils calculent toutes tes charges</small></span><span class="cf-chev">›</span></a>
      <a class="cf-link" href="#/cf/import"><span class="cf-st"><b>Importer un cycle</b><small>Le prochain, préparé avec Claude</small></span><span class="cf-chev">›</span></a>
    </div>
    ${u ? `<button class="dbtn cf-out" id="cfout">${esc(u.email || "compte")} · sortir</button>` : ""}`;
  }
  function bindFooter(){
    const o = $("#cfout");
    if(o) o.onclick = busy(async () => { await CycleStore.signOut(); toast("Déconnecté."); renderLogin(); });
  }

  /* ---- connexion (CLOUD) : pas de création de compte ici ---- */
  function renderLogin(){
    shell("Programmation", "Ta semaine", `
      <p class="lede">Connecte-toi pour retrouver ta programmation sur tous tes appareils.</p>
      <div class="authbox">
        <input id="cfemail" type="email" inputmode="email" autocomplete="email" placeholder="email" aria-label="Email">
        <input id="cfpw" type="password" autocomplete="current-password" placeholder="mot de passe" aria-label="Mot de passe">
        <div class="autherr" id="cferr"></div>
        <div class="authbtns"><button class="dbtn go" id="cfsignin">Se connecter</button></div>
      </div>`);
    const le = CycleStore.takeLinkError(); if(le) $("#cferr").textContent = le;
    $("#cfsignin").onclick = busy(async () => {
      const e = $("#cfemail").value.trim(), p = $("#cfpw").value;
      if(!e || !p){ $("#cferr").textContent = "Email et mot de passe requis."; return; }
      try{
        await CycleStore.signIn(e, p);
        await CycleStore.refresh();
        if(location.hash === "#/cf") renderWeek(); else location.hash = "#/cf";
      }catch(ex){ $("#cferr").textContent = (ex && ex.message) || String(ex) || "Connexion impossible."; }
    });
  }

  /* ---- nouveau mot de passe (ouvert par le lien de récupération) : tapé par Moss ---- */
  function renderNewPassword(){
    shell("Programmation", "Nouveau mot de passe", `
      <p class="lede">Choisis ton nouveau mot de passe. Il servira pour te connecter sur tous tes appareils.</p>
      <div class="authbox">
        <input id="cfnpw" type="password" autocomplete="new-password" placeholder="nouveau mot de passe" aria-label="Nouveau mot de passe">
        <input id="cfnpw2" type="password" autocomplete="new-password" placeholder="confirme-le" aria-label="Confirme le mot de passe">
        <div class="autherr" id="cferr"></div>
        <div class="authbtns"><button class="dbtn go" id="cfsetpw">Enregistrer</button></div>
      </div>`);
    $("#cfsetpw").onclick = busy(async () => {
      const p = $("#cfnpw").value, p2 = $("#cfnpw2").value;
      if(p.length < 6){ $("#cferr").textContent = "6 caractères au moins."; return; }
      if(p !== p2){ $("#cferr").textContent = "Les deux mots de passe diffèrent."; return; }
      try{
        await CycleStore.updatePassword(p);
        toast("Mot de passe enregistré.");
        await CycleStore.refresh();
        if(location.hash === "#/cf") renderWeek(); else location.hash = "#/cf";
      }catch(ex){ $("#cferr").textContent = (ex && ex.message) || String(ex) || "Enregistrement impossible."; }
    });
  }

  /* ---- Séance ----
     Un bloc = un en-tête qui déplie/replie (force déplié par défaut).
     Metcon : RX et INT exclusifs, score rangé par séance au niveau choisi. */
  const FLAG = { tapis: "Tapis", ceinture: "Ceinture" };
  const KIND = { warmup: "Échauffement", strength: "Force", metcon: "Metcon", accessory: "Accessoire", skill: "Technique" };
  const SCORE_HINT = { time: "Ton temps (mm:ss)", reps: "Tes reps", rounds_reps: "Tours + reps (ex. 5+8)", load: "Ta charge (kg)" };
  const SCORE_MODE = { time: "text", reps: "numeric", rounds_reps: "text", load: "decimal" };
  const fmtKg = kg => String(kg).replace(".", ",") + " kg";
  const lines = t => String(t || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => `<span>${esc(l)}</span>`).join("");
  const flagsHtml = b => (b.flags || []).map(f => `<span class="cf-flag cf-flag-${esc(f)}">${esc(FLAG[f] || f)}</span>`).join("");
  const moveHref = id => "#/cf/m/" + encodeURIComponent(id);
  /* une ligne par mouvement du bloc, vers sa fiche : c'est là que sont les explications et la vidéo (choix de Moss, 01/01 :
     plus d'aperçus dans la séance). Ids absents de movements ignorés. */
  const hasYt = (cycle, id) => typeof SalleUI !== "undefined" && !!SalleUI.videoOf(cycle, id).yt;
  function movesHtml(cycle, ids){
    const mv = cycle.movements || {}, ok = (ids || []).filter((id, i, l) => mv[id] && l.indexOf(id) === i);
    return ok.length ? `<div class="cf-moves">${ok.map(id => { const v = hasYt(cycle, id);
      return `<a href="${moveHref(id)}"><span class="cf-mvn">${esc(mv[id].name)}</span><span class="cf-mvl">${v ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>Explications et vidéo` : "Explications"}</span></a>`; }).join("")}</div>` : "";
  }
  /* vidéos retirées de YouTube (contrôle hebdomadaire de salle-ui.js) : Moss est prévenu ici et envoie un nouveau lien */
  function deadHtml(cycle){
    const d = typeof SalleUI !== "undefined" && SalleUI.deadVideos ? SalleUI.deadVideos(cycle) : [];
    return d.length ? `<div class="cf-note cf-dead" role="status"><b>${d.length > 1 ? d.length + " vidéos ne sont plus" : "Une vidéo n'est plus"} sur YouTube.</b>
      <p>${d.map(v => /^mob:/.test(v.id) ? `<a href="#/mob/p/${esc(v.id.slice(4))}">${esc(v.name)}</a>` : (cycle.movements || {})[v.id] ? `<a href="${moveHref(v.id)}">${esc(v.name)}</a>` : esc(v.name)).join(", ")}. En attendant un nouveau lien, la fiche montre la photo.</p></div>` : "";
  }
  function watchVideos(cycle){
    if(typeof SalleUI === "undefined" || !SalleUI.checkVideos) return;
    SalleUI.checkVideos(cycle).then(() => { const n = document.getElementById("cfdead"); if(n) n.innerHTML = deadHtml(cycle); }).catch(() => {});
  }
  /* un mouvement filmé mais sans fiche garde son aperçu dans la séance : sa vidéo n'a pas d'autre place */
  const orphanVideos = (cycle, ids) => videosHtml(cycle, (ids || []).filter(id => !(cycle.movements || {})[id]));
  let SS = { sid: null };   // état d'écran de la séance ouverte
  let sessBack = ["Ta semaine", "#/cf"];   // retour de la séance : l'écran d'où on l'a ouverte

  function findSession(cycle, sid){
    for(let wi = 0; wi < cycle.weeks.length; wi++){
      const w = cycle.weeks[wi], i = w.sessions.findIndex(s => s.id === sid);
      if(i >= 0) return { s: w.sessions[i], w, wi, n: i + 1, bonus: false };
      if(w.bonus && w.bonus.id === sid) return { s: w.bonus, w, wi, n: null, bonus: true };
    }
    return null;
  }

  /* lien « Voir dans la salle » d'un bloc : le poste de la Salle en image où ce bloc se fait (barre chargée, matériel) */
  function salleHref(cycle, athlete, sid, i){
    const S = window.PLSalle, room = S && S.roomFor && S.roomFor(C, cycle, athlete, sid), p = room && !room.done && room.postes.find(x => x.id !== "mat" && x.blocks.includes(i));
    return p ? "#/salle/s/" + encodeURIComponent(sid) + "/p/" + p.id : null;
  }
  /* vidéos des mouvements d'un bloc : aperçu, puis lecture sur place (salle-ui.js) */
  const videosHtml = (cycle, ids, big) => typeof SalleUI !== "undefined" ? SalleUI.videosHtml(cycle, ids, big) : "";
  function strengthBody(cycle, athlete, b, href3d){
    const lift = cycle.lifts[b.lift];
    const m = C.liftMax(cycle, athlete.maxes, b.lift);
    const src = m && m.derived ? cycle.lifts[lift.derive.from] : null;
    const maxLine = m
      ? `Calculé sur ton max : <b>${fmtKg(m.kg)}</b>${src ? ` · dérivé du ${esc(src.name.toLowerCase())}` : ""}`
      : `Pas encore de max pour ce mouvement · <a href="#/cf/max">Saisis ton max</a>`;
    // la série de travail (le % le plus haut, la dernière à égalité) passe en grand ; l'unité en petit
    const ls = C.strengthLines(cycle, athlete.maxes, b);
    const top = ls.reduce((t, l, i) => Number(l.pct) >= Number(ls[t].pct) ? i : t, 0);
    const load = l => l.kg != null ? fmtKg(l.kg).replace(/ kg$/, "<small> kg</small>") : "—";
    const rows = ls.map((l, i) => `<div class="cf-line${i === top ? " top" : ""}">
      <span class="cf-sr">${esc(l.sets)} × ${esc(l.reps)}</span><span class="cf-pc">${esc(l.pct)} %</span>
      <span class="cf-kg"><span class="cf-load">${load(l)}</span>${l.belt ? `<span class="cf-belt">Ceinture</span>` : ""}</span></div>`).join("");
    return `<div class="cf-max">${maxLine}</div>
      <div class="cf-lines">${rows}</div>
      ${b.rest ? `<div class="cf-rest">Repos : ${esc(b.rest)}</div>` : ""}
      ${b.notes ? `<div class="cf-text">${lines(b.notes)}</div>` : ""}
      <div class="cf-links">${href3d ? `<a class="cf-flink cf-room" href="${href3d}">Voir dans la salle</a>` : ""}</div>
      ${movesHtml(cycle, [b.lift])}${orphanVideos(cycle, [b.lift])}`;
  }

  function metconBody(athlete, log, b, sid){
    const levels = ["rx", "int"].map(k => {
      const open = SS.levelOpen && SS.level === k, t = b.levels[k].text || "";
      return `<button class="cf-lvh${open ? " on" : ""}" data-level="${k}" aria-expanded="${open}">
          <span class="cf-lvp lv-${k}">${k === "rx" ? "RX" : "INT"}</span>
          <span class="cf-lvs">${open ? "" : esc(t.split("\n")[0])}</span><span class="cf-chev">${open ? "−" : "+"}</span></button>
        ${open ? `<div class="cf-level" data-open-level="${k}">${lines(t)}</div>` : ""}`;
    }).join("");
    const mine = log.scores[sid];
    // « dernière fois » = avant le score de cette séance, pour ne pas le répéter
    const prev = C.previousScore(athlete, b.bench, mine ? mine.d : today());
    const draft = SS.draft != null ? SS.draft : mine ? mine.text : "";
    const score = `<div class="cf-score">
        <label for="cfscore">${SCORE_HINT[b.score]} · niveau ${SS.level === "rx" ? "RX" : "INT"}</label>
        <div class="cf-srow"><input id="cfscore" type="text" inputmode="${SCORE_MODE[b.score]}" autocomplete="off" value="${esc(draft)}">
          <button class="dbtn go" id="cfsave">Enregistrer</button></div>
        <div class="cf-err">${esc(SS.err || "")}</div>
        ${mine ? `<div class="cf-sline">Enregistré : <b>${esc(mine.text)}</b> · ${mine.level === "rx" ? "RX" : "INT"}</div>` : ""}
        ${prev ? `<div class="cf-sline">Dernière fois : ${esc(prev.text)} · ${prev.level === "rx" ? "RX" : "INT"} · ${dayLabel(prev.d)}</div>` : ""}
      </div>`;
    return `${b.text ? `<div class="cf-text">${lines(b.text)}</div>` : ""}<div class="cf-levels">${levels}</div>${score}`;
  }

  /* cid : cycle de la séance quand ce n'est pas l'actif (ouverte depuis Ton mois) */
  function renderSession(sid, cid){
    const act = CycleStore.getCycle();
    const cycle = cid ? CycleStore.getCycles().find(c => c.id === cid) : act;
    const f = cycle && findSession(cycle, sid);
    if(!f){ location.hash = "#/cf"; return; }
    const past = !act || cycle.id !== act.id, key = sKey(sid, cid);
    const athlete = CycleStore.getAthlete(), log = logFor(athlete, cycle);
    const metcon = f.s.blocks.find(b => b.kind === "metcon");
    if(SS.sid !== key){
      const prev = metcon && C.previousScore(athlete, metcon.bench, today());
      SS = { sid: key, open: new Set(f.s.blocks.map((b, i) => b.kind === "strength" ? i : -1).filter(i => i >= 0)),
             level: (log.scores[sid] || prev || {}).level || "rx", levelOpen: true, err: "" };
    }
    const doneDate = f.bonus ? log.bonus[sid] : log.done[sid];

    // coche par bloc (swipe) : heure de la coche à côté de la durée
    const stamps = C.blockStamps(log, sid);
    const stampLabel = st => st.slice(0, 10) === today() ? "fait à " + st.slice(11, 16).replace(":", "h") : "fait " + dayLabel(st.slice(0, 10));
    const blocks = f.s.blocks.map((b, i) => {
      const isMet = b.kind === "metcon", st = stamps[i], open = isMet || SS.open.has(i);
      const sub = `${Number(b.minutes) > 0 ? Number(b.minutes) + " min" : ""}${b.optional ? " · facultatif" : ""}${st ? ` · <i class="cf-stamp">${stampLabel(st)}</i>` : ""}`;
      // type du bloc à la verticale ; le titre ne le répète pas (« Force · Back squat » → « Back squat »)
      const kind = KIND[b.kind] || b.kind;
      const name = b.title === kind ? "" : b.title.startsWith(kind + " · ") ? b.title.slice(kind.length + 3) : b.title;
      const head = `<span class="cf-vk">${esc(kind)}</span>
        <span class="cf-bt">${name ? `<b>${esc(name)}</b><small>${sub}</small>` : `<b>${sub}</b>`}</span>${flagsHtml(b)}`;
      const room = b.kind === "strength" || b.kind === "warmup" || past ? null : salleHref(cycle, athlete, sid, i);
      const body = (b.kind === "strength" ? strengthBody(cycle, athlete, b, past ? null : salleHref(cycle, athlete, sid, i))
        : isMet ? metconBody(athlete, log, b, sid)
        : `<div class="cf-text">${lines(b.text)}</div>`) + movesHtml(cycle, b.moves)
        + (room ? `<div class="cf-links"><a class="cf-flink cf-room" href="${room}">Voir dans la salle</a></div>` : "") + (b.kind === "strength" ? "" : orphanVideos(cycle, b.moves));
      return `<section class="cf-blk k-${esc(b.kind)}${st ? " done" : ""}${st && SS.just === i ? " just" : ""}">
        ${isMet ? `<div class="cf-bh" data-swipe="${i}">${head}</div>`
          : `<button class="cf-bh" data-block="${i}" data-swipe="${i}" aria-expanded="${open}">${head}<span class="cf-chev">${open ? "−" : "+"}</span></button>`}
        ${open ? `<div class="cf-bb">${body}</div>` : ""}
      </section>`;
    }).join("");

    // tout est ouvert : n'importe quelle séance du cycle peut être faite, même avant le départ
    const foot = doneDate ? `<button class="donebtn ok" id="cfdone" disabled>✓ Faite ${dayLabel(doneDate)}</button>
          <button class="dbtn cf-undo" id="cfundo">Annuler : pas encore faite</button>`
      : `<button class="donebtn" id="cfdone">✓ ${f.bonus ? "Bonus fait" : "Séance faite"}</button>`;
    const bp = C.blockProgress(f.s, log, sid);
    const progress = !Object.keys(stamps).length ? "Glisse un bloc vers la droite pour le cocher."
      : !bp.complete ? `<b>${bp.done} sur ${bp.total}</b> blocs faits.`
      : doneDate ? "Tous les blocs sont faits." : "Tous les blocs sont faits : valide la séance en bas.";
    const rank = f.bonus ? "bonus" : `séance ${f.n} sur ${f.w.sessions.length}`;
    shell(`${past ? cycle.title + " · " : ""}Semaine ${f.wi + 1} · ${PHASE[f.w.phase] || f.w.phase} · ${rank}`, esc(f.s.title.replace(/^Bonus · /, "")), `
      <p class="lede">${minutesOf(f.s)} min, hors blocs facultatifs.</p>
      <p class="cf-bprog">${progress}</p>
      <div class="cf-blocks">${blocks}</div>
      ${foot}
      ${typeof MobUI !== "undefined" ? `<a class="cf-flink cf-mob" href="#/mob/r/${encodeURIComponent("seance:" + (cid ? cid + "/" : "") + sid)}">Mobilité après la séance · 10 min</a>` : ""}`, sessBack, "cf-seance");

    SS.just = null;
    app.querySelectorAll("[data-block]").forEach(btn => btn.onclick = () => {
      if(Date.now() < (SS.noClick || 0)) return;   // le relâché d'un swipe ne déplie pas le bloc
      const i = +btn.dataset.block;
      if(SS.open.has(i)) SS.open.delete(i); else SS.open.add(i);
      renderSession(sid, cid);
    });
    /* swipe : glisser l'en-tête vers la droite remplit le filet d'or au fil du geste ; passé le seuil, relâcher = coché.
       Sur un bloc fait, glisser vers la gauche vide le filet. Le bloc coché se replie, le suivant s'ouvre. */
    const toggle = async i => {
      const a = CycleStore.getAthlete(), l = logFor(a, cycle);
      if(!C.toggleBlock(l, sid, i, nowStamp())) toast("Bloc remis à faire.");
      else {
        SS.open.delete(i); SS.just = i;   // le filet du bloc coché se remplit une fois, sans rejouer ensuite
        const next = C.nextBlock(f.s, l, sid, i);
        if(next >= 0){ if(f.s.blocks[next].kind !== "metcon") SS.open.add(next); SS.scrollTo = "blk" + next; }
        else if(C.blockProgress(f.s, l, sid).complete && !doneDate) SS.scrollTo = "done";
      }
      await CycleStore.saveAthlete(a);
      renderSession(sid, cid);
    };
    app.querySelectorAll("[data-swipe]").forEach(h => {
      const i = +h.dataset.swipe, sec = h.closest(".cf-blk"), dir = sec.classList.contains("done") ? -1 : 1;
      let id = null, x0 = 0, y0 = 0, axis = null, armed = false;
      const set = (v, p) => { sec.style.setProperty("--dx", v + "px"); sec.style.setProperty("--p", p || 0); };
      const settle = () => { sec.classList.add("settle"); sec.classList.remove("swiping"); set(0); };
      h.addEventListener("pointerdown", e => { if(e.button) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; axis = null; armed = false; });
      h.addEventListener("pointermove", e => {
        if(id !== e.pointerId) return;
        const mx = e.clientX - x0, my = e.clientY - y0;
        if(!axis){
          if(Math.abs(mx) < 8 && Math.abs(my) < 8) return;
          axis = Math.abs(mx) > Math.abs(my) ? "x" : "y";
          if(axis === "x"){ try{ h.setPointerCapture(id); }catch(_){} sec.classList.remove("settle"); sec.classList.add("swiping"); }
        }
        if(axis !== "x") return;
        const t = Math.min(110, h.getBoundingClientRect().width * .4), d = Math.max(0, mx * dir);
        set((d <= t ? d : t + (d - t) * .3) * dir, Math.min(1, d / t));   // résistance au-delà du seuil
        if((d >= t) !== armed){ armed = d >= t; sec.classList.toggle("armed", armed); }
      });
      const end = e => {
        if(id !== e.pointerId) return; id = null;
        if(axis !== "x") return;
        SS.noClick = Date.now() + 400;   // le relâché ne déplie pas le bloc
        settle();
        if(armed && e.type === "pointerup") setTimeout(() => toggle(i), 200);   // le temps que le titre revienne
        else sec.classList.remove("armed");
      };
      h.addEventListener("pointerup", end);
      h.addEventListener("pointercancel", end);
    });
    if(SS.scrollTo){
      const to = SS.scrollTo; SS.scrollTo = null;
      const el = to === "done" ? $("#cfdone") : app.querySelectorAll(".cf-blk")[+to.slice(3)];
      if(el) requestAnimationFrame(() => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - (to === "done" ? 200 : 72), behavior: "smooth" }));
    }
    app.querySelectorAll("[data-level]").forEach(btn => btn.onclick = () => {
      const k = btn.dataset.level, inp = $("#cfscore");
      if(inp) SS.draft = inp.value;   // garder la saisie en cours
      if(SS.level === k && SS.levelOpen) SS.levelOpen = false; else { SS.level = k; SS.levelOpen = true; }
      renderSession(sid, cid);
    });
    const save = $("#cfsave");
    if(save) save.onclick = busy(async () => {
      let sc;
      try{ sc = C.parseScore(metcon.score, $("#cfscore").value); }
      catch(m){ SS.err = String(m); $(".cf-err").textContent = SS.err; return; }
      SS.err = ""; SS.draft = null;
      const a = CycleStore.getAthlete();
      C.recordScore(logFor(a, cycle), sid, SS.level, sc, today(), metcon.bench);
      C.stampBlock(logFor(a, cycle), sid, f.s.blocks.indexOf(metcon), nowStamp());   // le score coche le metcon
      await CycleStore.saveAthlete(a);
      toast("Score enregistré.");
      renderSession(sid, cid);
    });
    const undo = $("#cfundo");
    if(undo) undo.onclick = busy(async () => {
      const a = CycleStore.getAthlete(), l = logFor(a, cycle);
      if(f.bonus) C.unmarkBonus(l, sid); else C.unmarkDone(l, sid);
      await CycleStore.saveAthlete(a);
      toast("Séance remise à faire.");
      renderSession(sid, cid);
    });
    const done = $("#cfdone");
    if(done && !done.disabled) done.onclick = busy(async () => {
      const a = CycleStore.getAthlete(), l = logFor(a, cycle);
      if(f.bonus) C.markBonus(l, sid, today()); else C.markDone(l, sid, today());
      await CycleStore.saveAthlete(a);
      toast(f.bonus ? "Bonus noté." : "Séance enregistrée — bien joué.");
      renderSession(sid, cid);
    });
  }

  /* ---- Tes max ----
     Max saisis (le plus récent par mouvement) ; les mouvements sans max
     — dont les dérivés, avec leur estimation — dans « Pas encore de repère ».
     Date en orange : max antérieur de plus de 9 semaines au début du cycle. */
  let editLift = null;
  function maxRow(cycle, athlete, id, staleBefore){
    const l = cycle.lifts[id], own = C.liftMax({ lifts: {} }, athlete.maxes, id);
    const est = !own && l.derive ? C.liftMax(cycle, athlete.maxes, id) : null;
    const right = own
      ? `<span class="cf-mdate${own.d < staleBefore ? " stale" : ""}">${ddmm(own.d)}</span><span class="cf-mkg">${fmtKg(own.kg)}</span>`
      : `<span class="cf-mest">${est ? `estimé : ${fmtKg(Math.round(est.kg))}` : "à tester"}</span>`;
    const editor = editLift === id ? `
      <div class="cf-medit">
        <input id="cfmkg" type="text" inputmode="decimal" placeholder="kg" aria-label="Max en kg" value="${own ? String(own.kg).replace(".", ",") : ""}">
        <input id="cfmdate" type="date" value="${today()}" aria-label="Date du max">
        <button class="dbtn go" id="cfmsave">OK</button>
        <div class="cf-err" id="cfmerr"></div>
      </div>` : "";
    return `<div class="cf-mrow" data-lift="${esc(id)}">
      <div class="cf-mline"><span class="cf-mname">${esc(l.name)}</span>${right}
        <button class="dbtn" data-edit="${esc(id)}">${own ? "Modifier" : "Saisir"}</button></div>${editor}
    </div>`;
  }

  function renderMax(){
    const cycle = CycleStore.getCycle();
    if(!cycle){
      shell("Programmation", "Tes max", `<div class="cf-empty"><p>Importe d'abord un cycle : la liste des mouvements vient du cycle.</p>
        <a class="dbtn go" href="#/cf/import">Importer un cycle</a></div>`, ["Ta semaine", "#/cf"]);
      return;
    }
    const athlete = CycleStore.getAthlete();
    const ids = Object.keys(cycle.lifts);
    const has = id => (athlete.maxes[id] || []).length > 0;
    const staleBefore = addDays(cycle.start, -63);
    const withMax = ids.filter(has), without = ids.filter(id => !has(id));
    shell("Programmation", "Tes max", `
      <p class="lede">Ils calculent toutes tes charges. Chaque nouveau max recalcule les séances à venir.</p>
      ${withMax.length ? `<div class="blk"><div class="blk-h"><div class="bl">Force & haltéro</div><div class="line"></div></div>
        <div class="cf-mlist">${withMax.map(id => maxRow(cycle, athlete, id, staleBefore)).join("")}</div>
        ${withMax.some(id => C.liftMax({ lifts: {} }, athlete.maxes, id).d < staleBefore)
          ? `<div class="cf-rest">Date en orange : max de plus de 9 semaines avant le début du cycle.</div>` : ""}</div>` : ""}
      ${without.length ? `<div class="blk"><div class="blk-h"><div class="bl">Pas encore de repère</div><div class="line"></div></div>
        <div class="cf-mlist dashed">${without.map(id => maxRow(cycle, athlete, id, staleBefore)).join("")}</div></div>` : ""}`,
      ["Ta semaine", "#/cf"]);

    app.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => {
      editLift = editLift === b.dataset.edit ? null : b.dataset.edit;
      renderMax();
      const k = $("#cfmkg"); if(k) k.focus();
    });
    const save = $("#cfmsave");
    if(save) save.onclick = busy(async () => {
      const kg = parseFloat(String($("#cfmkg").value).replace(",", ".").replace(/\s*kg$/i, ""));
      const d = $("#cfmdate").value || today();
      if(!(kg > 0 && kg < 500)){ $("#cfmerr").textContent = "Une charge en kg est attendue (ex. 57,5)."; return; }
      if(d > today()){ $("#cfmerr").textContent = "La date ne peut pas être dans le futur."; return; }
      const a = CycleStore.getAthlete();
      C.setMax(a, editLift, kg, d);
      await CycleStore.saveAthlete(a);
      toast(`${cycle.lifts[editLift].name} : ${fmtKg(kg)}`);
      editLift = null;
      renderMax();
    });
  }

  /* ---- Importer un cycle (JSON perflab-cycle-v1) ---- */
  function renderImport(){
    const cur = CycleStore.getCycle();
    shell("Programmation", "Importer un cycle", `
      <p class="lede">Colle le JSON du cycle. Il remplace le cycle en cours${cur ? ` (${esc(cur.title)})` : ""} ; tes séances faites, tes scores et tes max sont conservés.</p>
      <textarea id="cfjson" class="cf-json" spellcheck="false" placeholder='{ "schema": "perflab-cycle-v1", … }' aria-label="JSON du cycle"></textarea>
      <div class="cf-err" id="cfimperr"></div>
      <button class="dbtn go cf-wide" id="cfimport">Importer</button>`, ["Ta semaine", "#/cf"]);
    $("#cfimport").onclick = busy(async () => {
      const err = m => { $("#cfimperr").textContent = m; };
      let cycle;
      try{ cycle = JSON.parse($("#cfjson").value); }catch(e){ return err("JSON invalide : " + e.message); }
      try{ await CycleStore.importCycle(cycle); }catch(m){ return err((m && m.message) || String(m)); }
      toast("Cycle importé.");
      location.hash = "#/cf";
    });
  }

  /* ---- Fiches mouvement ----
     Le retour ramène à l'écran d'où l'on vient (séance, programme…), sinon à l'index. */
  const CAT = { force: "Force", halterophilie: "Haltérophilie", gymnastique: "Gymnastique", moteur: "Moteur", accessoire: "Accessoire" };
  let prevHash = null, curHash = null;
  const BACK = [[/^cf\/s\//, "Séance"], [/^cf\/programme$/, "Ton programme"], [/^cf\/mois$/, "Ton mois"], [/^cf$/, "Ta semaine"], [/^cf\/max$/, "Tes max"]];
  function ficheBack(){
    const hit = prevHash != null && BACK.find(([re]) => re.test(prevHash));
    return hit ? [hit[1], "#/" + prevHash] : ["Fiches", "#/cf/m"];
  }

  function renderFiche(id){
    const cycle = [CycleStore.getCycle(), ...CycleStore.getCycles().reverse()].find(c => c && (c.movements || {})[id]);
    const m = cycle && cycle.movements[id];
    if(!m){ location.hash = "#/cf/m"; return; }
    const sec = (label, html) => html ? `<div class="cf-fsec"><div class="cf-lab">${label}</div>${html}</div>` : "";
    let max = "";
    if(cycle.lifts[id]){
      const mx = C.liftMax(cycle, CycleStore.getAthlete().maxes, id);
      max = `<div class="cf-fmax">${mx ? `Ton max : <b>${fmtKg(mx.kg)}</b> · ${ddmm(mx.d)}${mx.derived ? " · estimé" : ""}`
        : `Pas encore de max · <a href="#/cf/max">Saisis ton max</a>`}</div>`;
    }
    const s3d = (window.CONFIG || {}).DEMO_3D && window.PLSalle && PLSalle.moveSource(cycle, id) ? `<a class="cf-flink cf-3d" href="#/salle/f/${encodeURIComponent(id)}">Voir en 3D</a>` : "";
    const video = videosHtml(cycle, [id], true) + (s3d ? `<div class="cf-links">${s3d}</div>` : "");
    const steps = (m.progression || []).map(p => `<div class="cf-step ${esc(p.state)}">
      <span class="cf-dot">${p.state === "done" ? "✓" : ""}</span><span class="cf-stext">${esc(p.text)}</span>
      ${p.state === "current" ? `<span class="cf-here">Tu es ici</span>` : ""}</div>`).join("");
    const lv = [["rx", "RX", m.rx], ["int", "INT", m.int]].filter(x => x[2])
      .map(([k, l, t]) => `<div class="cf-fl"><span class="cf-lvp lv-${k}">${l}</span><span>${esc(t)}</span></div>`).join("");
    /* la photo ne double pas la vidéo : elle ne s'affiche que sans vidéo YouTube (elle reste l'image de secours de l'aperçu) */
    const ph = window.MV_IMG && MV_IMG.src(id), photo = ph && !hasYt(cycle, id) ? `<img class="cf-photo" src="${ph}" alt="${esc(m.name)}, démonstration en photo" width="800" height="800" decoding="async">` : "";
    shell(CAT[m.cat] || "Fiche", esc(m.name), `
      ${photo}${max}${video}
      ${m.level ? `<div class="cf-flevel"><div class="cf-lab">Ton niveau</div><p>${esc(m.level)}</p></div>` : ""}
      ${sec("Points clés", `<ol class="cf-cues">${m.cues.map(c => `<li>${esc(c)}</li>`).join("")}</ol>`)}
      ${sec("Pour enchaîner", m.chain ? `<p class="cf-p">${esc(m.chain)}</p>` : "")}
      ${sec("Progression", steps)}
      ${sec("En metcon", lv)}
      ${sec("Erreurs fréquentes", (m.faults || []).length ? `<ul class="cf-faults">${m.faults.map(f => `<li>${esc(f)}</li>`).join("")}</ul>` : "")}`,
      ficheBack());
  }

  function renderMoves(){
    const cycle = CycleStore.getCycle(), mv = (cycle && cycle.movements) || {};
    const ids = Object.keys(mv);
    const groups = C.MOVE_CATS.map(cat => ({ cat, ids: ids.filter(id => mv[id].cat === cat)
      .sort((a, b) => mv[a].name.localeCompare(mv[b].name, "fr")) })).filter(g => g.ids.length);
    shell("Programmation", "Fiches mouvement", ids.length ? groups.map(g => `
      <div class="blk"><div class="blk-h"><div class="bl">${CAT[g.cat]}</div><div class="line"></div></div>
        <div class="cf-list">${g.ids.map(id => `<button class="cf-sess" data-move="${esc(id)}">
          <span class="cf-st"><b>${esc(mv[id].name)}</b></span><span class="cf-chev">›</span></button>`).join("")}</div></div>`).join("")
      : `<div class="cf-empty"><p>Ce cycle n'a pas encore de fiches.</p></div>`, ["Ton programme", "#/cf/programme"]);
    app.querySelectorAll("[data-move]").forEach(b => b.onclick = () => location.hash = moveHref(b.dataset.move));
  }

  /* ---- Tes stats : assiduité, grille du cycle, metcons, force ---- */
  const hm = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
  const kv = (k, v) => `<div class="cf-kv"><span>${k}</span><b>${v}</b></div>`;
  const sect = (label, body) => `<div class="blk"><div class="blk-h"><div class="bl">${label}</div><div class="line"></div></div>${body}</div>`;
  const CELL = { done: "faite", open: "à faire", skipped: "passée", future: "à venir" };
  function renderStats(){
    const cycle = CycleStore.getCycle();
    if(!cycle){ shell("Programmation", "Tes stats", `<div class="cf-empty"><p>Aucun cycle importé.</p></div>`, ["Ta semaine", "#/cf"]); return; }
    const athlete = CycleStore.getAthlete(), log = logFor(athlete, cycle), td = today();
    const st = C.cycleStats(cycle, log, td), nW = cycle.weeks.length;
    const s1 = n => n > 1 ? "s" : "";

    const lede = st.started ? `${esc(cycle.title)} · semaine ${Math.min(st.weeksStarted, nW)} sur ${nW}.`
      : `${esc(cycle.title)} · départ le ${dayLabel(cycle.start)}. Ce que tu fais avant compte déjà.`;
    const hero = st.started && st.due
      ? `<div class="cf-hero"><span class="cf-hnum">${st.done}</span><span class="cf-hof">/ ${st.due}</span></div>
         <p class="cf-hcap">séance${s1(st.done)} faite${s1(st.done)} sur les ${st.due} prévues à ce jour</p>`
      : `<div class="cf-hero"><span class="cf-hnum">${st.done}</span></div><p class="cf-hcap">séance${s1(st.done)} faite${s1(st.done)}</p>`;
    const assid = hero + `<div class="cf-kvs">
      ${kv("Semaines bouclées", `${st.weeksClosed} sur ${nW}`)}
      ${kv("Bonus faits", st.bonus)}
      ${kv("Temps d'entraînement", hm(st.minutes))}
      ${st.skipped ? kv("Séances passées", st.skipped) : ""}</div>`;

    const cellBtn = (c, bonus) => `<button class="cf-gc s-${c.state}${bonus ? " bonus" : ""}" data-open="${esc(c.id)}"
      aria-label="${esc(c.id)} · ${CELL[c.state]}"></button>`;
    const grid = `<div class="cf-grid">${st.grid.map(w => `<div class="cf-gw${w.current ? " cur" : ""}">
        <span class="cf-gwl">S${w.wi + 1}</span><span class="cf-gph" style="color:${PHASE_COLOR[w.phase] || "var(--muted)"}">${esc(PHASE[w.phase] || w.phase)}</span>
        <span class="cf-gcs">${w.cells.map(c => cellBtn(c)).join("")}${w.bonus ? cellBtn(w.bonus, true) : ""}</span></div>`).join("")}</div>
      <p class="cf-glegend"><span class="cf-gc s-done"></span> faite <span class="cf-gc s-open"></span> à faire <span class="cf-gc s-skipped"></span> passée <span class="cf-gc bonus s-open"></span> bonus</p>`;

    const bm = C.benchmarks(cycle, athlete);
    const verdict = b => b.better === true ? `<i class="cf-up">mieux</i>` : b.better === false ? `<i>moins bien</i>`
      : b.first.level !== b.last.level ? `<i>autre niveau</i>` : `<i>égal</i>`;
    const lvl = x => x.level === "rx" ? "RX" : "INT";
    const metcons = `${st.scored ? kv("En RX", `${st.rx} sur ${st.scored} · ${Math.round(100 * st.rx / st.scored)} %`) : kv("En RX", "aucun score encore")}
      ${bm.length ? bm.map(b => `<div class="cf-bm"><b>${esc(b.title)}</b>
          <span>${esc(b.first.text)} <small>${lvl(b.first)} · ${ddmm(b.first.d)}</small> → ${esc(b.last.text)} <small>${lvl(b.last)} · ${ddmm(b.last.d)}</small> ${verdict(b)}</span></div>`).join("")
        : `<p class="cf-hcap">Les benchmarks reviennent en semaine de test : ton évolution s'affichera ici.</p>`}`;

    const lp = C.liftProgress(cycle, athlete.maxes);
    const force = lp.length ? `<div class="cf-kvs">${lp.map(x => `<div class="cf-kv"><span>${esc(x.name)}
        <small class="${x.delta > 0 ? "cf-up" : ""}">${x.delta ? `${x.delta > 0 ? "+" : ""}${fmtKg(x.delta)} depuis le début du cycle` : `depuis le ${ddmm(x.d)}`}</small></span>
        <b class="cf-mkg">${fmtKg(x.kg)}</b></div>`).join("")}</div>`
      : `<p class="cf-hcap">Pas encore de max · <a href="#/cf/max">Saisis tes max</a></p>`;

    shell("Programmation", "Tes stats", `<p class="lede">${lede}</p>
      ${sect("Assiduité", assid)}
      ${sect("Le cycle", grid)}
      ${sect("Metcons", metcons)}
      ${sect("Force", force)}`, ["Ta semaine", "#/cf"], "cf-stats");
    app.querySelectorAll(".cf-grid [data-open]").forEach(b => b.onclick = () => location.hash = "#/cf/s/" + b.dataset.open);
  }

  /* ---- routeur du module : true si la route est gérée ---- */
  function route(h){
    if(h !== curHash){
      // on quitte une séance : garder sa position et la saisie en cours (retour depuis une fiche)
      if(/^cf\/s\//.test(curHash || "")){ SS.y = window.scrollY; const inp = $("#cfscore"); if(inp) SS.draft = inp.value; }
      prevHash = curHash; curHash = h;
    }
    if(/^cf(\/|$)/.test(h) && CycleStore.inRecovery()){ renderNewPassword(); window.scrollTo(0, 0); return true; }
    if(!/^cf(\/|$)/.test(h) || !isMoss()) return false;
    const m = h.match(/^cf\/s\/(.+)$/), mv = h.match(/^cf\/m\/(.+)$/);
    const from = prevHash || "", back = /^cf\/[sm]\//.test(from);   // retour d'une séance ou d'une fiche
    let y = 0;
    if(CycleStore.needAuth()) renderLogin();
    else if(m){
      const parts = m[1].split("/").map(decodeURIComponent), sid = parts.pop(), cid = parts[0] || null;
      const fromFiche = /^cf\/m\//.test(from);
      if(/^cf\/(programme|mois|stats)$/.test(from)) sessBack = [{ "cf/mois": "Ton mois", "cf/stats": "Tes stats" }[from] || "Ton programme", "#/" + from];
      else if(!fromFiche) sessBack = ["Ta semaine", "#/cf"];
      if(fromFiche && SS.sid === sKey(sid, cid)) y = SS.y || 0;
      else SS = { sid: null };   // écran neuf, sauf au retour d'une fiche
      renderSession(sid, cid);
    }
    else if(mv) renderFiche(decodeURIComponent(mv[1]));
    else if(h === "cf/m") renderMoves();
    else if(h === "cf/mois"){
      if(!back || !MS.ym) MS = { ym: today().slice(0, 7), sel: today() };
      renderMonth();
    }
    else if(h === "cf/programme"){
      const c = CycleStore.getCycle();   // semaine affichée par Ta semaine (0 avant le début)
      if(!back) PS = { wi: c ? C.weekView(c, logFor(CycleStore.getAthlete(), c), today()).weekIndex : 0 };
      renderProgramme();
    }
    else if(h === "cf/max"){ editLift = null; renderMax(); }
    else if(h === "cf/stats") renderStats();
    else if(h === "cf/import") renderImport();
    else renderWeek();
    window.scrollTo(0, y);
    return true;
  }

  return { libraryCard, route };
})();
