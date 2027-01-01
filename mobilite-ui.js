/* ======================= PERF LAB — MOBILITÉ : ÉCRANS =======================
   Onglet Mobilité, pour les deux profils. Routes :
     #/mob                          accueil : quatre grandes cartes (Quotidien, Activation, Récupération, Bibliothèque)
     #/mob/<rubrique>               quotidien | activation | recuperation
     #/mob/c/<rubrique>/<type>/<n>  parcours de protocole ; type : crossfit, hyrox, haltero, zones, flow ; n : 1 mouvements ou zones,
                                    2 temps, 3 équipement, 4 récapitulatif
     #/mob/biblio, /fav, /protos    bibliothèque, favoris, protocoles personnels
     #/mob/edit/<id|nouveau>        créer ou modifier un protocole personnel
     #/mob/p/<id>                   fiche d'une position
     #/mob/r/<clé>                  une routine avant de la lancer
     #/mob/go/<clé>                 le lecteur guidé (minuteur, côtés, enchaînement)
   Clés de routine : l'identifiant d'une routine toute faite ; « apres », « avant » (d'après la séance du jour, durée en
   suffixe « -5 ») ; « seance:<séance>[:durée] » ; « zone-<groupe>[-durée] » ; « p-<id> » ; « mien-<id> » (protocole
   personnel) ; « c:<rubrique>:<type> » (parcours en cours).
   Un seul jeu de composants pour tous les écrans : pic, tall (carte portrait), wide (carte paysage), carousel, page (en-tête),
   hero, row (ligne de liste), foot (boutons du bas), sheet (feuille montante). Données : mobilite.js ; images : mob-img.js.
   Chargé avant app.js ; utilise ses helpers ($, app, esc, toast, setAccent, today, unlockAudio, softBeep) au rendu.
   ============================================================================ */
const MobUI = (() => {
  const M = window.PLMob, IMG = window.MOB_IMG;
  const WHEN = { avant: "Avant la séance", apres: "Après la séance", tous: "À tout moment" };
  let prev = "", cur = "";  // routes, pour le retour d'une fiche vers l'écran d'où elle vient
  let play = null;          // lecteur en cours
  let slide = 0;            // carte de l'accueil, gardée d'un écran à l'autre
  let BIB = null;           // bibliothèque de mouvements de la Salle, chargée au premier parcours
  let edit = null;          // protocole personnel en cours d'écriture
  const lib = { q: "", area: "", kind: "", equip: "" };   // recherche et filtres de la bibliothèque

  const fmt = s => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : String(s); };
  const dur = p => (p.sides === 2 ? "2 × " : "") + (p.sec >= 60 && p.sec % 60 === 0 ? p.sec / 60 + " min" : p.sec + " s");
  const zoneNames = (zs, n) => zs.slice(0, n || 3).map(z => M.ZONES[z]).join(" · ");
  const areaNames = l => l.map(k => M.AREAS[k].name).join(", ");
  const daySeed = () => Math.floor(Date.parse(today() + "T00:00:00Z") / 864e5);
  const plural = (n, w) => n + " " + w + (n > 1 ? "s" : "");
  const store = () => M.norm(Backend.getMob());
  const save = s => Promise.resolve(Backend.saveMob(s)).catch(() => {});
  const link = (...parts) => "#/mob/" + parts.map(encodeURIComponent).join("/");

  /* ---------- séances de la Programmation ---------- */
  const sessionsOf = cycle => cycle.weeks.reduce((a, w) => a.concat(w.sessions, w.bonus ? [w.bonus] : []), []);
  const cycleReady = () => Backend.activeProfile() === "moss" && typeof CycleStore !== "undefined" && !CycleStore.needAuth();
  /* séance qui sert de base : celle faite aujourd'hui, sinon la prochaine */
  function sessionOfDay(){
    try{
      if(!cycleReady()) return null;
      const cycle = CycleStore.getCycle(); if(!cycle) return null;
      const log = ((CycleStore.getAthlete() || {}).logs || {})[cycle.id] || window.PLCycle.newLog(), all = sessionsOf(cycle);
      const doneToday = all.filter(s => String((log.done || {})[s.id] || (log.bonus || {})[s.id] || "").startsWith(today())).pop();
      if(doneToday) return { cycle, session: doneToday, done: true };
      const v = window.PLCycle.weekView(cycle, log, today()), next = v.nextId && all.find(s => s.id === v.nextId);
      return next ? { cycle, session: next, done: false } : null;
    }catch(e){ return null; }
  }
  /* une séance par sa référence « <séance> » (cycle actif) ou « <cycle>/<séance> » */
  function sessionById(ref){
    try{
      if(!cycleReady()) return null;
      const parts = ref.split("/"), sid = parts.pop(), cid = parts[0];
      const cycle = cid ? CycleStore.getCycles().find(c => c.id === cid) : CycleStore.getCycle();
      const session = cycle && sessionsOf(cycle).find(s => s.id === sid);
      return session ? { cycle, session } : null;
    }catch(e){ return null; }
  }

  /* ---------- brouillon de parcours : un par rubrique et type, gardé tant que l'onglet du navigateur vit ---------- */
  const D = {}, dkey = (rub, kind) => "perflab.mobdraft." + Backend.activeProfile() + "." + rub + "." + kind;
  function draft(rub, kind){
    const k = dkey(rub, kind);
    if(!D[k]){
      let d = null; try{ d = JSON.parse(sessionStorage.getItem(k)); }catch(e){}
      D[k] = Object.assign({ moves: [], zones: [], min: 0, have: M.GEAR.map(g => g[0]), focus: "", geared: false }, d);
    }
    return D[k];
  }
  const keep = (rub, kind) => { try{ sessionStorage.setItem(dkey(rub, kind), JSON.stringify(draft(rub, kind))); }catch(e){} };
  const validKind = (rub, kind) => !!M.RUBRICS[rub] && M.RUBRICS[rub].kinds.includes(kind);
  const byMoves = kind => !!M.SPORTS[kind];
  const step1Done = (kind, d) => kind === "flow" || (byMoves(kind) ? d.moves.length > 0 : d.zones.length > 0);

  /* ---------- clé → routine { key, name, kicker, text, steps, sizes (durées proposées), minutes, base, back } ---------- */
  const RUB_OF = {}; Object.keys(M.RUBRICS).forEach(k => { const r = M.RUBRICS[k]; [].concat(r.essentials || [], r.classics || [], r.ready || []).forEach(id => { RUB_OF[id] = k; }); });
  const toRub = k => [M.RUBRICS[k].name, link(k)];
  function resolve(key){
    const preset = M.routine(key);
    if(preset) return { key, name: preset.name, kicker: WHEN[preset.when], text: preset.text, steps: preset.steps.map(M.get), back: toRub(RUB_OF[key] || "quotidien"), rub: RUB_OF[key] || "quotidien" };
    let m = key.match(/^p-(.+)$/);
    if(m){ const p = M.get(m[1]); return p ? { key, name: p.name, kicker: M.KINDS[p.kind], text: "", steps: [p], single: true } : null; }
    m = key.match(/^mien-([a-z0-9]+)$/);
    if(m){ const p = store().protos.find(x => x.id === m[1]); return p ? { key, name: p.name, kicker: "Protocole personnel", text: "", steps: p.steps.map(M.get), mine: p.id, back: ["Protocoles personnels", "#/mob/protos"], rub: "quotidien" } : null; }
    m = key.match(/^c:([a-z]+):([a-z]+)$/);
    if(m){
      const rub = m[1], kind = m[2]; if(!validKind(rub, kind) || (byMoves(kind) && !BIB)) return null;
      const d = draft(rub, kind); if(!step1Done(kind, d) || !d.min) return null;
      const R = M.RUBRICS[rub], K = M.KINDS_OF[kind];
      return { key, name: kind === "flow" ? K.name : R.name + " · " + (kind === "zones" ? areaNames(d.zones) : K.name), kicker: R.sub, text: "", minutes: d.min, rub, quit: link("c", rub, kind, "4"),
        steps: M.buildProtocol(rub, kind, d, BIB ? BIB.LIB : [], daySeed()) };
    }
    m = key.match(/^(apres|avant)(?:-(\d+))?$/);
    if(m){
      const when = m[1], ap = when === "apres", minutes = +m[2] || (ap ? 10 : 5), sd = sessionOfDay();
      const zones = sd ? M.zonesForSession(sd.session, sd.cycle).slice(0, 4).map(z => z.zone) : [];
      return { key, base: when, minutes, sizes: [5, 10, 15], name: (ap ? "Après " : "Avant ") + (sd ? "ta" : "une") + " séance", kicker: WHEN[when], rub: ap ? "recuperation" : "activation", back: toRub(ap ? "recuperation" : "activation"),
        steps: M.buildRoutine({ zones, minutes, when, seed: daySeed(), style: ap ? undefined : "dynamique" }),
        text: sd && zones.length ? `Composée d'après « ${sd.session.title} » : ${zoneNames(zones, 4).toLowerCase()}.`
          : sd ? `« ${sd.session.title} » ne nomme pas de mouvement reconnu : voici une routine du corps entier.`
          : ap ? "Un retour au calme du corps entier : hanches, dos, ischios, épaules." : "Une mise en route du corps entier : hanches, dos, ischios, épaules." };
    }
    /* routine d'une séance précise, ouverte depuis son écran : « seance:<séance> » ou « seance:<cycle>/<séance> », durée en suffixe */
    m = key.match(/^seance:(.+?)(?::(\d+))?$/);
    if(m){
      const minutes = +m[2] || 10, sd = sessionById(m[1]);
      if(!sd) return null;
      const zones = M.zonesForSession(sd.session, sd.cycle).slice(0, 4).map(z => z.zone), title = sd.session.title.replace(/^Bonus · /, "");
      return { key, base: "seance:" + m[1], sep: ":", minutes, sizes: [5, 10, 15], name: "Après « " + title + " »", kicker: WHEN.apres, rub: "recuperation",
        steps: M.buildRoutine({ zones, minutes, when: "apres", seed: daySeed() }), back: [title, "#/cf/s/" + m[1].split("/").map(encodeURIComponent).join("/")],
        text: zones.length ? `Composée d'après les mouvements de la séance : ${zoneNames(zones, 4).toLowerCase()}.` : "La séance ne nomme pas de mouvement reconnu : voici un retour au calme du corps entier." };
    }
    m = key.match(/^zone-([a-z]+)(?:-(\d+))?$/);
    if(m && M.AREAS[m[1]]){
      const a = M.AREAS[m[1]], minutes = +m[2] || 8;
      return { key, base: "zone-" + m[1], minutes, sizes: [5, 8, 12], name: a.name, kicker: "Routine par zone", rub: "quotidien", back: toRub("quotidien"), steps: M.buildRoutine({ zones: a.zones, minutes, when: "tous", seed: daySeed() }),
        text: `${a.zones.map(z => M.ZONES[z]).join(", ")}. Les positions tournent d'un jour à l'autre.` };
    }
    return null;
  }

  /* ================= composants ================= */
  const svg = (d, cls) => `<svg class="${cls || "mb-svg"}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 5l7 7-7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    up: '<path d="M5 15l7-7 7 7"/>', down: '<path d="M5 9l7 7 7-7"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', filter: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>', edit: '<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/>', heart: '<path d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 20 9.2C20 15 12 20 12 20z"/>', list: '<path d="M9 7h11M9 12h11M9 17h11M4.5 7v.01M4.5 12v.01M4.5 17v.01"/>',
    moves: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>', time: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 3h5"/>', gear: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>', body: '<circle cx="12" cy="4.5" r="2"/><path d="M4 9.5c3 1.5 5 2 8 2s5-.5 8-2M12 11.5V16l-4 5M12 16l4 5"/>',
    baton: '<path d="M4 20L20 4M6.5 20.5l-3-3M20.5 6.5l-3-3"/>', box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>', elastique: '<path d="M8 4c-4 3-4 13 0 16s8 0 8-3-6-4-6-7 3-3 6-6"/>', rouleau: '<ellipse cx="6.5" cy="12" rx="2.5" ry="5"/><path d="M6.5 7h11c1.4 0 2.5 2.2 2.5 5s-1.1 5-2.5 5h-11"/>', barre: '<path d="M3 5h18M6 5v15M18 5v15M10 5v3M14 5v3"/>'
  };
  /* image : la composition graphique est dessous, la photo se pose dessus quand elle existe (fichier absent : retirée et retenue) */
  const missing = new Set();
  document.addEventListener("error", e => { const t = e.target; if(t && t.dataset && t.dataset.mobimg){ missing.add(t.dataset.mobimg); t.remove(); } }, true);
  const ROOT = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  const pic = (name, icon) => `<span class="mb-pic" aria-hidden="true">${svg(I[icon || "body"], "mb-art")}${name && !missing.has(name) ? `<img src="${ROOT + IMG.dir + name}.webp" data-mobimg="${esc(name)}"${IMG.cadre[name] ? ` style="--cadre:${IMG.cadre[name]}"` : ""} alt="" decoding="async">` : ""}</span>`;
  const thumb = id => `<span class="mb-th">${pic(IMG.position(id))}</span>`;
  /* carte portrait et carte paysage : même matière, même dégradé, mêmes titres */
  const card = cls => o => `<a class="mb-card ${cls}" href="${o.href}"${o.attr ? " " + o.attr : ""}>${pic(o.img)}<span class="mb-cap"><b>${esc(o.title)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</span></a>`;
  const tall = card("mb-tall"), wide = card("mb-wide");
  const carousel = (cards, cls, label) => `<div class="mb-car ${cls || ""}" role="group" aria-label="${esc(label)}">${cards.join("")}</div>`;
  const section = (title, body, count) => `<section class="mb-sec"><h2>${esc(title)}${count != null ? ` <small id="mobcount">${count}</small>` : ""}</h2>${body}</section>`;
  /* ligne de liste : vignette, titre, détail, chevron (ou une action) */
  const row = o => `<li class="mb-row"${o.attr ? " " + o.attr : ""}>${o.href ? `<a href="${o.href}">` : `<div class="mb-rin">`}${o.thumb ? thumb(o.thumb) : ""}<span class="mb-rt"><b>${esc(o.title)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</span>${o.end != null ? o.end : o.href ? svg(I.chev, "mb-chev") : ""}${o.href ? "</a>" : "</div>"}</li>`;
  const rows = (l, id, tag) => `<${tag || "ul"} class="mb-list"${id ? ` id="${id}"` : ""}>${l.join("")}</${tag || "ul"}>`;
  const posRow = (p, extra) => row(Object.assign({ href: link("p", p.id), thumb: p.id, title: p.name, sub: zoneNames(p.zones, 3), attr: `data-pos="${p.id}"` }, extra));
  const icBtn = (id, icon, label, attr) => `<button type="button" class="mb-ic" id="${id}" aria-label="${esc(label)}"${attr ? " " + attr : ""}>${svg(I[icon])}</button>`;
  const empty = (t, more) => `<div class="mb-empty"><p>${t}</p>${more || ""}</div>`;
  /* en-tête et corps : le même pour tous les écrans. o : { title, sub, back: [nom, lien], action, foot, cls } */
  function page(o, body){
    setAccent("var(--lib-accent)");
    app.innerHTML = `<div class="view mob ${o.cls || ""}"><div class="wrap">
      <header class="mb-head">${o.back || o.action ? `<div class="mb-bar">${o.back ? `<a class="mb-ic" id="mobback" href="${o.back[1]}" aria-label="Retour : ${esc(o.back[0])}">${svg(I.back)}</a>` : "<span></span>"}${o.action || ""}</div>` : ""}
        <h1>${esc(o.title)}</h1>${o.sub ? `<p class="mb-sub">${o.sub}</p>` : ""}</header>
      <main>${body}</main></div></div>${o.foot ? `<div class="mb-foot"><div>${o.foot}</div></div>` : ""}`;
  }
  const primary = (label, attr) => `<button type="button" class="mb-btn go" ${attr || ""}>${label}</button>`;
  const startLink = (key, label) => `<a class="mb-btn go" href="${link("go", key)}" data-start>${label}</a>`;
  /* le toucher qui lance le lecteur débloque le son (iOS) */
  const bindStart = () => app.querySelectorAll("[data-start]").forEach(a => a.addEventListener("click", () => { try{ unlockAudio(); }catch(e){} }));

  /* feuille montante : poignée (glisser vers le bas ferme), fond, Échap ; reste au-dessus du clavier (visualViewport) */
  let sheetEl = null;
  function sheet(title, body, mount){
    closeSheet();
    const from = document.activeElement, el = document.createElement("div"); el.className = "mb-sheet"; el.id = "mobsheet";
    el.innerHTML = `<div class="mb-veil" data-close></div><div class="mb-panel" role="dialog" aria-modal="true" aria-labelledby="mobsheett" tabindex="-1">
      <div class="mb-grab"><i></i></div><div class="mb-sh"><h2 id="mobsheett">${esc(title)}</h2><button type="button" class="mb-txt" data-close>Terminé</button></div>${body}</div>`;
    document.body.appendChild(el); sheetEl = el;
    const behind = [app, document.getElementById("tabbar")].filter(Boolean); behind.forEach(n => { n.inert = true; });
    document.documentElement.classList.add("mb-lock");
    const panel = el.querySelector(".mb-panel"), vv = window.visualViewport;
    const fit = () => { if(!vv) return; el.style.setProperty("--kb", Math.max(0, innerHeight - vv.height - vv.offsetTop) + "px"); el.style.setProperty("--vvh", vv.height + "px"); };
    if(vv){ vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); } fit();
    const key = e => {
      if(e.key === "Escape"){ closeSheet(); return; }
      if(e.key !== "Tab") return;
      const f = [...panel.querySelectorAll("button:not(:disabled),input,a[href]")].filter(x => x.offsetParent), a = f[0], z = f[f.length - 1];
      if(e.shiftKey && (document.activeElement === a || document.activeElement === panel)){ e.preventDefault(); z.focus(); } else if(!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); }
    };
    document.addEventListener("keydown", key);
    el.querySelectorAll("[data-close]").forEach(b => b.onclick = closeSheet);
    let y0 = null; const grab = el.querySelector(".mb-grab");
    grab.onpointerdown = e => { y0 = e.clientY; grab.setPointerCapture(e.pointerId); panel.style.transition = "none"; };
    grab.onpointermove = e => { if(y0 != null) panel.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; };
    grab.onpointerup = grab.onpointercancel = e => { if(y0 == null) return; const d = e.clientY - y0; y0 = null; panel.style.transition = panel.style.transform = ""; if(d > 90) closeSheet(); };
    el._off = () => { document.removeEventListener("keydown", key); if(vv){ vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); }
      behind.forEach(n => { n.inert = false; }); document.documentElement.classList.remove("mb-lock"); if(from && from.isConnected) from.focus({ preventScroll: true }); };
    panel.focus({ preventScroll: true }); if(mount) mount(el);
    return el;
  }
  function closeSheet(){ if(sheetEl){ const el = sheetEl; sheetEl = null; const done = el._close; el._off(); el.remove(); if(done) done(); } }
  const field = (id, ph) => `<div class="mb-find">${svg(I.search)}<input id="${id}" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ph}" aria-label="${ph}"><button type="button" class="mb-ic" data-clear aria-label="Effacer la recherche" hidden>${svg(I.close)}</button></div>`;
  function bindField(root, id, value, on){
    const i = root.querySelector("#" + id), c = i.parentNode.querySelector("[data-clear]"); i.value = value; c.hidden = !value;
    i.oninput = () => { c.hidden = !i.value; on(i.value); };
    i.onkeydown = e => { if(e.key === "Enter") i.blur(); };
    c.onclick = () => { i.value = ""; c.hidden = true; on(""); i.focus(); };
  }
  /* feuille de recherche à lignes « + » : find(q) → { note, items: [{ id, title, sub, thumb }] } ; toggle(id) → choisi ou non */
  function pickSheet(title, ph, find, has, toggle, done){
    const el = sheet(title, field("mobq", ph) + `<p class="mb-note" id="mobnote" aria-live="polite"></p><ul class="mb-list mb-scroll" id="mobhits"></ul>`, root => {
      const draw = q => { const r = find(q); root.querySelector("#mobnote").textContent = r.note || "";
        root.querySelector("#mobhits").innerHTML = r.items.map(x => `<li class="mb-row"><button type="button" data-add="${esc(x.id)}" aria-pressed="${has(x.id)}">${x.thumb ? thumb(x.thumb) : ""}<span class="mb-rt"><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span><span class="mb-add">${svg(I.plus, "mb-p")}${svg(I.check, "mb-c")}</span></button></li>`).join(""); };
      root.querySelector("#mobhits").onclick = e => { const b = e.target.closest("[data-add]"); if(b) b.setAttribute("aria-pressed", toggle(b.dataset.add)); };
      bindField(root, "mobq", "", draw); draw(""); root.querySelector("#mobq").focus({ preventScroll: true });
    });
    el._close = done;
  }

  /* ================= écrans ================= */
  function renderHome(){
    const w = M.weekSummary(store(), today()), name = (Backend.profiles().find(p => p.id === Backend.activeProfile()) || {}).name || "";
    const cards = Object.keys(M.RUBRICS).map(k => tall({ href: link(k), title: M.RUBRICS[k].name, sub: M.RUBRICS[k].sub, img: IMG.accueil[k], attr: `data-rub="${k}"` }))
      .concat(tall({ href: link("biblio"), title: "Bibliothèque", sub: M.POSITIONS.length + " positions", img: IMG.accueil.biblio, attr: 'data-rub="biblio"' }));
    page({ title: "Bonjour, " + name, sub: "Mobilité", cls: "mb-home" }, `${carousel(cards, "mb-big", "Rubriques")}
      <div class="mb-dots" aria-hidden="true">${cards.map(() => "<i></i>").join("")}</div>
      <p class="mb-bilan">${w.count ? `Ces 7 derniers jours : <b>${plural(w.count, "routine")}</b>, <b>${w.minutes} min</b>.` : "Aucune routine ces 7 derniers jours."}</p>`);
    const car = $(".mb-big"), items = [...car.children], dots = [...app.querySelectorAll(".mb-dots i")], mid = el => el.offsetLeft - car.offsetLeft + el.offsetWidth / 2;
    const mark = () => { const c = car.scrollLeft + car.clientWidth / 2; let b = 0; items.forEach((el, i) => { if(Math.abs(mid(el) - c) < Math.abs(mid(items[b]) - c)) b = i; });
      slide = b; items.forEach((el, i) => el.classList.toggle("on", i === b)); dots.forEach((el, i) => el.classList.toggle("on", i === b)); };
    car.scrollLeft = mid(items[slide]) - car.clientWidth / 2; mark();
    let raf = 0; car.addEventListener("scroll", () => { if(!raf) raf = requestAnimationFrame(() => { raf = 0; mark(); }); }, { passive: true });
  }

  function renderRubric(rub){
    const R = M.RUBRICS[rub], Q = R.kinds.includes("flow");
    const preset = id => { const r = M.routine(id); return wide({ href: link("r", id), title: r.name, sub: M.minutesOf(r.steps.map(M.get)) + " min", img: IMG.routine[id], attr: `data-routine="${id}"` }); };
    const zones = wide({ href: link("c", rub, "zones", "1"), title: "Par zones du corps", sub: "Choisis ce qui coince", img: IMG.carte[rub].zones, attr: 'data-kind="zones"' });
    const ready = R.ready.map(id => { const r = resolve(id); return row({ href: link("r", id), thumb: r.steps[0].id, title: r.name, sub: `${M.minutesOf(r.steps)} min · ${plural(r.steps.length, "position")}`, attr: `data-routine="${id}"` }); });
    page({ title: R.name, sub: esc(R.sub), back: ["Mobilité", "#/mob"] }, (Q
      ? `<div class="mb-stack">${wide({ href: link("c", rub, "flow", "1"), title: "Flow personnalisé", sub: "Ton temps, ton équipement", img: IMG.carte[rub].flow, attr: 'data-kind="flow"' })}${zones}</div>
        ${section("Essentiels", carousel(R.essentials.map(preset), "", "Essentiels"))}${section("Flows classiques", carousel(R.classics.map(preset), "", "Flows classiques"))}`
      : `${carousel(R.kinds.filter(byMoves).map(k => tall({ href: link("c", rub, k, "1"), title: M.SPORTS[k].name, sub: R.sub, img: IMG.sport[k], attr: `data-kind="${k}"` })), "", "Disciplines")}<div class="mb-stack">${zones}</div>`)
      + section("Prêts à lancer", rows(ready)));
  }

  /* ---------- parcours de protocole ---------- */
  const TITLES = kind => [byMoves(kind) ? "Mouvements" : kind === "flow" ? "Focus" : "Zones", "Temps", "Équipement"];
  const kindImg = (rub, kind) => IMG.sport[kind] || IMG.carte[rub][kind];
  function renderFlow(rub, kind, n){
    const d = draft(rub, kind), R = M.RUBRICS[rub], K = M.KINDS_OF[kind], T = TITLES(kind), url = i => link("c", rub, kind, String(i));
    if(n > 1 && !step1Done(kind, d)){ location.replace(url(1)); return; }
    if(n > 2 && !d.min){ location.replace(url(2)); return; }
    const save = () => keep(rub, kind), go = i => { save(); location.hash = url(i); }, again = () => { save(); const y = scrollY, f = document.activeElement && document.activeElement.dataset, k = f && (f.tile || f.del) ; renderFlow(rub, kind, n); scrollTo(0, y); if(k){ const b = app.querySelector(`[data-tile="${k}"]`); if(b) b.focus({ preventScroll: true }); } };
    const lit = [n > 1 || (kind !== "flow" && step1Done(kind, d)), !!d.min && n > 1, d.geared && n > 2];
    const pills = `<div class="mb-pills" role="list" aria-label="Protocole adapté à">${["moves", "time", "gear"].map((ic, i) => `<span role="listitem" class="mb-pill${lit[i] ? " on" : ""}${n === i + 1 ? " now" : ""}"><i>${svg(I[i === 0 && !byMoves(kind) ? "body" : ic])}</i><small>${T[i]}</small><span class="mb-vh">${lit[i] ? "rempli" : "à remplir"}</span></span>`).join("")}</div>`;
    const back = n === 1 ? toRub(rub) : [n === 2 ? T[0] : T[n - 2], url(n - 1)];
    const hero = more => `<div class="mb-hero${more ? " open" : ""}"><div class="mb-card mb-wide">${pic(kindImg(rub, kind))}<span class="mb-cap"><small>${esc(R.name)}</small><b>${esc(K.name)}</b></span></div>${more || `<div class="mb-adapt"><p>Protocole adapté à :</p>${pills}</div>`}</div>`;
    const tiles = (l, on) => `<div class="mb-tiles" role="group">${l.map(([k, name, icon]) => `<button type="button" class="mb-tile" data-tile="${k || "tout"}" aria-pressed="${on(k)}">${I[icon] ? svg(I[icon]) : thumb(icon)}<span>${esc(name)}</span></button>`).join("")}</div>`;
    const frame = (h2, body, foot) => { page({ title: n === 4 ? "Ton protocole" : h2, back, action: icBtn("mobinfo", "info", "Comment ce protocole est composé"), foot, cls: "mb-flow" }, hero(n === 4 ? body : "") + (n === 4 ? "" : body)); $("#mobinfo").onclick = info; };
    const areas = Object.keys(M.AREAS).filter(k => rub !== "activation" || k !== "calme").map(k => [k, M.AREAS[k].name, IMG.zone[k]]);

    if(n === 1 && byMoves(kind)){
      const sd = sessionOfDay(), sm = sd ? M.movesOfSession(sd.session, BIB.LIB) : [], fill = sm.some(id => !d.moves.includes(id));
      const list = d.moves.map(id => BIB.get(id)).filter(Boolean);
      frame("Mouvements de l'entraînement", `${fill ? `<button type="button" class="mb-offer" id="mobfill">${svg(I.list)}<span><b>Reprendre « ${esc(sd.session.title)} »</b><small>${sd.done ? "Séance faite aujourd'hui" : "Ta prochaine séance"} · ${plural(sm.length, "mouvement")}</small></span></button>` : ""}
        ${list.length ? rows(list.map(m => row({ title: m.name, sub: BIB.describe(m), attr: `data-move="${m.id}"`, end: `<button type="button" class="mb-ic" data-del="${m.id}" aria-label="Retirer ${esc(m.name)}">${svg(I.close)}</button>` })), "mobmoves")
          : `<p class="mb-help">Ajoute les mouvements de ta séance : les positions sont choisies d'après les zones qu'ils sollicitent.</p>`}`,
        `<button type="button" class="mb-btn" id="mobadd">Ajouter un mouvement</button>${primary("Suivant", `id="mobnextstep"${list.length ? "" : " disabled"}`)}`);
      if(fill) $("#mobfill").onclick = () => { d.moves = [...new Set(d.moves.concat(sm))]; again(); };
      app.querySelectorAll("[data-del]").forEach(b => b.onclick = () => { d.moves = d.moves.filter(x => x !== b.dataset.del); again(); const f = app.querySelector("[data-del]") || $("#mobadd"); f.focus({ preventScroll: true }); });
      const item = m => ({ id: m.id, title: m.name, sub: BIB.describe(m) }), train = m => !m.zones.includes("mobilite");
      $("#mobadd").onclick = () => pickSheet("Ajouter un mouvement", "Chercher un mouvement", q => {
        if(!q.trim()) return { note: "Souvent en " + K.name, items: K.moves.map(BIB.get).filter(Boolean).map(item) };
        const r = BIB.search(q), l = r.items.map(x => x.m).filter(train);
        return { note: !l.length ? "Aucun mouvement trouvé. Essaie un autre mot : squat, traction, course." : r.of ? "À la place de : " + r.of.name : r.loose ? "Rien d'exact, voici le plus proche." : plural(l.length, "résultat"), items: l.map(item) };
      }, id => d.moves.includes(id), id => { const on = !d.moves.includes(id); d.moves = on ? d.moves.concat(id) : d.moves.filter(x => x !== id); save(); return on; }, () => { if(cur === decodeURI(url(1).slice(2))) again(); });
      $("#mobnextstep").onclick = () => go(2);
    } else if(n === 1){
      const flow = kind === "flow";
      frame(flow ? "Focus de mobilité" : "Zones du corps", `<p class="mb-help">${flow ? "Équilibré travaille le corps entier. Choisis une zone pour la faire passer devant." : "Choisis une ou plusieurs zones."}</p>`
        + tiles(flow ? [["", "Équilibré", IMG.zone.tout]].concat(areas) : areas, k => flow ? d.focus === k : d.zones.includes(k)), primary("Suivant", `id="mobnextstep"${step1Done(kind, d) ? "" : " disabled"}`));
      app.querySelectorAll("[data-tile]").forEach(b => b.onclick = () => { const k = b.dataset.tile === "tout" ? "" : b.dataset.tile;
        if(flow) d.focus = k; else d.zones = d.zones.includes(k) ? d.zones.filter(x => x !== k) : d.zones.concat(k); again(); });
      $("#mobnextstep").onclick = () => go(2);
    } else if(n === 2){
      frame("Temps disponible", `<ul class="mb-list">${M.TIMES.map(t => `<li class="mb-row"><button type="button" data-min="${t.min}" aria-pressed="${d.min === t.min}"><span class="mb-rt"><b>${t.min} min</b></span>${t.tag ? `<span class="mb-badge">${t.tag}</span>` : ""}${svg(I.chev, "mb-chev")}</button></li>`).join("")}</ul>`);
      app.querySelectorAll("[data-min]").forEach(b => b.onclick = () => { d.min = +b.dataset.min; go(3); });
    } else if(n === 3){
      frame("Équipement", `<p class="mb-help">Retire ce que tu n'as pas sous la main.</p>` + tiles(M.GEAR.map(([k, name]) => [k, name, k]), k => d.have.includes(k)), primary("Suivant", 'id="mobnextstep"'));
      app.querySelectorAll("[data-tile]").forEach(b => b.onclick = () => { const k = b.dataset.tile; d.have = M.GEAR.map(g => g[0]).filter(g => g === k ? !d.have.includes(k) : d.have.includes(g)); again(); });
      $("#mobnextstep").onclick = () => { d.geared = true; go(4); };
    } else {
      const r = resolve("c:" + rub + ":" + kind); if(!r || !r.steps.length){ location.replace(url(1)); return; }
      const real = M.minutesOf(r.steps), line = (ic, k, v, extra) => `<div class="mb-line">${svg(I[ic])}<dt>${k}</dt><dd>${esc(v)}</dd>${extra || ""}</div>`;
      const have = M.GEAR.filter(g => d.have.includes(g[0])).map(g => g[1]);
      frame("", `<dl class="mb-recap">${byMoves(kind) ? line("moves", "Mouvements", d.moves.map(id => (BIB.get(id) || {}).name).filter(Boolean).join(", ")) : kind === "zones" ? line("body", "Zones", areaNames(d.zones)) : ""}
        ${line("time", "Temps", d.min + " min" + (real !== d.min ? ` (routine de ${real} min)` : ""))}${line("gear", "Équipement", have.length ? have.join(", ") : "Aucun")}
        ${kind === "zones" ? "" : line("body", "Focus de mobilité", d.focus ? M.AREAS[d.focus].name : "Équilibré", `<button type="button" class="mb-txt" id="mobfocus">Changer</button>`)}</dl>`, startLink(r.key, "C'est parti"));
      $("main").insertAdjacentHTML("beforeend", section("Tes positions", rows(r.steps.map(p => posRow(p, { sub: zoneNames(p.zones, 1) + " · " + dur(p) })), "mobsteps", "ol"), r.steps.length));
      const f = $("#mobfocus"); if(f) f.onclick = () => sheet("Focus de mobilité", chips("focus", [["", "Équilibré"]].concat(areas), d.focus), root => root.querySelectorAll("[data-focus]").forEach(b => b.onclick = () => { d.focus = b.dataset.focus; closeSheet(); again(); $("#mobfocus").focus({ preventScroll: true }); }));
      bindStart();
    }
    function info(){ sheet("Comment c'est composé", `<div class="mb-prose"><p>${byMoves(kind) ? "Chaque mouvement que tu ajoutes désigne les zones qu'il sollicite. Les plus sollicitées passent en premier." : "Les zones que tu choisis passent en premier."}</p>
      <p>${rub === "activation" ? "Avant l'entraînement, les positions sont surtout en mouvement et les passages restent courts." : rub === "recuperation" ? "Après l'entraînement, les positions sont surtout tenues, avec une respiration à la fin quand le temps le permet." : "Au quotidien, positions tenues et mobilisations se mélangent."}</p>
      <p>Une position qui demande un équipement que tu n'as pas n'est jamais proposée. Les positions tournent d'un jour à l'autre.</p></div>`); }
  }
  const chips = (name, l, on) => `<div class="mb-chips" role="group">${l.map(([k, n]) => `<button type="button" class="mb-chip" data-${name}="${k}" aria-pressed="${k === on}">${esc(n)}</button>`).join("")}</div>`;

  /* ---------- bibliothèque, favoris ---------- */
  function renderLib(){
    const s = store();
    const tile = (href, icon, name, n, attr) => `<a class="mb-tile" href="${href}" ${attr}>${svg(I[icon])}<span>${name}</span><small>${n}</small></a>`;
    page({ title: "Bibliothèque", sub: M.POSITIONS.length + " positions", back: ["Mobilité", "#/mob"] },
      `<div class="mb-two">${tile("#/mob/fav", "heart", "Favoris", s.fav.length, "data-fav")}${tile("#/mob/protos", "list", "Protocoles personnels", s.protos.length, "data-protos")}</div>
      ${section("Toutes les positions", `<div class="mb-tools">${field("mobsearch", "Chercher une position")}${icBtn("mobfilter", "filter", "Filtres")}</div><ul class="mb-list" id="moblist"></ul>`, 0)}`);
    const draw = () => {
      const l = M.searchPositions(lib.q, lib), nf = ["area", "kind", "equip"].filter(k => lib[k]).length;
      $("#moblist").innerHTML = l.map(p => posRow(p)).join(""); $("#mobcount").textContent = l.length;
      const old = $("#mobnone"); if(old) old.remove();
      if(!l.length){ $("#moblist").insertAdjacentHTML("afterend", `<div id="mobnone">${empty("Aucune position ne correspond.", `<button type="button" class="mb-btn" id="mobreset">Tout afficher</button>`)}</div>`); $("#mobreset").onclick = () => { Object.assign(lib, { q: "", area: "", kind: "", equip: "" }); renderLib(); }; }
      const b = $("#mobfilter"); b.classList.toggle("on", nf > 0); b.setAttribute("aria-label", nf ? `Filtres, ${nf} actif${nf > 1 ? "s" : ""}` : "Filtres");
    };
    bindField(app, "mobsearch", lib.q, q => { lib.q = q; draw(); });
    const equips = [...new Set(M.POSITIONS.map(p => p.equip).concat("elastique"))].filter(Boolean).map(k => [k, M.EQUIP[k]]);
    const groups = [["area", "Zone", [["", "Toutes"]].concat(Object.keys(M.AREAS).map(k => [k, M.AREAS[k].name]))], ["kind", "Type", [["", "Tous"]].concat(Object.entries(M.KINDS))], ["equip", "Équipement", [["", "Tous"], ["aucun", "Sans matériel"]].concat(equips)]];
    $("#mobfilter").onclick = () => sheet("Filtres", `<div class="mb-scroll">${groups.map(([k, n, l]) => `<h3>${n}</h3>${chips("f" + k, l, lib[k])}`).join("")}</div>`, root => groups.forEach(([k]) => root.querySelectorAll(`[data-f${k}]`).forEach(b => b.onclick = () => {
      lib[k] = b.getAttribute("data-f" + k); root.querySelectorAll(`[data-f${k}]`).forEach(x => x.setAttribute("aria-pressed", x === b)); draw(); })));
    draw();
  }
  function renderFav(){
    const l = store().fav.map(M.get);
    page({ title: "Favoris", sub: plural(l.length, "position"), back: ["Bibliothèque", link("biblio")] }, l.length ? rows(l.map(p => posRow(p)), "mobfavs") : empty("Touche le cœur d'une fiche pour garder la position ici.", `<a class="mb-btn" href="${link("biblio")}">Voir les positions</a>`));
  }

  /* ---------- protocoles personnels ---------- */
  function renderProtos(){
    const l = store().protos;
    page({ title: "Protocoles personnels", sub: plural(l.length, "protocole"), back: ["Bibliothèque", link("biblio")], foot: `<a class="mb-btn go" href="${link("edit", "nouveau")}" id="mobnew">Créer un protocole</a>` },
      l.length ? rows(l.map(p => { const s = p.steps.map(M.get); return row({ href: link("r", "mien-" + p.id), thumb: p.steps[0], title: p.name, sub: `${M.minutesOf(s)} min · ${plural(s.length, "position")}`, attr: `data-proto="${p.id}"` }); }), "mobprotos") : empty("Assemble tes positions, dans ton ordre, et lance-les quand tu veux."));
  }
  function renderEdit(id){
    const isNew = id === "nouveau", s0 = store();
    if(!edit || edit.ref !== id || edit.prof !== Backend.activeProfile()){
      const p = isNew ? { name: "", steps: [] } : s0.protos.find(x => x.id === id); if(!p){ location.replace("#/mob/protos"); return; }
      edit = { ref: id, prof: Backend.activeProfile(), name: p.name, steps: p.steps.slice() };
    }
    const E = edit, back = isNew ? ["Protocoles personnels", "#/mob/protos"] : [E.name, link("r", "mien-" + id)];
    page({ title: isNew ? "Nouveau protocole" : "Modifier le protocole", back, foot: `<button type="button" class="mb-btn" id="mobadd">Ajouter une position</button>${primary("Enregistrer", `id="mobsave"${E.steps.length ? "" : " disabled"}`)}` },
      `<label class="mb-name"><span>Nom</span><input id="mobname" type="text" maxlength="40" autocomplete="off" placeholder="Mon protocole" value="${esc(E.name)}"></label>
      ${E.steps.length ? section("Positions", rows(E.steps.map((x, i) => { const p = M.get(x), n = esc(p.name); return row({ thumb: x, title: p.name, sub: dur(p), attr: `data-step="${x}"`,
        end: `<span class="mb-acts"><button type="button" class="mb-ic" data-mv="-1" data-i="${i}" aria-label="Monter ${n}"${i ? "" : " disabled"}>${svg(I.up)}</button><button type="button" class="mb-ic" data-mv="1" data-i="${i}" aria-label="Descendre ${n}"${i < E.steps.length - 1 ? "" : " disabled"}>${svg(I.down)}</button><button type="button" class="mb-ic" data-mv="0" data-i="${i}" aria-label="Retirer ${n}">${svg(I.close)}</button></span>` }); }), "mobedit", "ol"), E.steps.length) : `<p class="mb-help">Ajoute les positions dans l'ordre où tu veux les faire.</p>`}
      ${isNew ? "" : `<button type="button" class="mb-txt mb-danger" id="mobdel">Supprimer ce protocole</button>`}`);
    const again = () => { const y = scrollY; renderEdit(id); scrollTo(0, y); };
    $("#mobname").oninput = e => { E.name = e.target.value; };
    app.querySelectorAll("[data-mv]").forEach(b => b.onclick = () => { const i = +b.dataset.i, m = +b.dataset.mv; if(!m) E.steps.splice(i, 1); else E.steps.splice(i + m, 0, E.steps.splice(i, 1)[0]); again();
      const f = app.querySelector(`[data-mv="${m}"][data-i="${m ? i + m : Math.min(i, E.steps.length - 1)}"]:not(:disabled)`) || $("#mobadd"); f.focus({ preventScroll: true }); });
    $("#mobadd").onclick = () => pickSheet("Ajouter une position", "Chercher une position", q => { const l = M.searchPositions(q); return { note: l.length ? plural(l.length, "position") : "Aucune position trouvée.", items: l.map(p => ({ id: p.id, title: p.name, sub: zoneNames(p.zones, 2), thumb: p.id })) }; },
      x => E.steps.includes(x), x => { const on = !E.steps.includes(x); if(on) E.steps.push(x); else E.steps.splice(E.steps.indexOf(x), 1); return on; }, () => { if(edit === E && cur === "mob/edit/" + id) again(); });
    $("#mobsave").onclick = () => { const s = store(), r = M.saveProto(s, { id: isNew ? null : id, name: E.name.trim() || "Mon protocole", steps: E.steps }); if(!r.id) return; edit = null; save(r.store); toast("Protocole enregistré."); location.hash = link("r", "mien-" + r.id); };
    const del = $("#mobdel"); if(del) del.onclick = () => { if(!confirm(`Supprimer « ${E.name} » ?`)) return; edit = null; save(M.removeProto(store(), id)); toast("Protocole supprimé."); location.hash = "#/mob/protos"; };
  }

  /* ---------- fiche d'une position ---------- */
  const text = p => `<section class="mb-sec"><h2>Mise en place</h2><p>${esc(p.setup)}</p></section><section class="mb-sec"><h2>Points clés</h2><ol class="cf-cues">${p.cues.map(c => `<li>${esc(c)}</li>`).join("")}</ol></section><section class="mb-sec"><h2>À éviter</h2><p>${esc(p.avoid)}</p></section>`;
  const facts = l => `<div class="mb-facts">${l.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join("")}</div>`;
  function renderPosition(id){
    const p = M.get(id);
    if(!p){ location.hash = link("biblio"); return; }
    const inR = M.ROUTINES.filter(r => r.steps.includes(id)), fav = store().fav.includes(id), src = decodeURIComponent(prev);
    const from = /^mob\/(r|c|fav|activation|recuperation|quotidien)/.test(prev) ? [/^mob\/r\//.test(src) ? (resolve(src.slice(6)) || { name: "la routine" }).name : "écran précédent", "#/" + prev] : ["Bibliothèque", link("biblio")];
    page({ title: p.name, sub: esc(zoneNames(p.zones, 3)), back: from, action: icBtn("mobfav", "heart", "Favori", `aria-pressed="${fav}"`), foot: startLink("p-" + p.id, "Lancer · " + dur(p)) },
      `${filmed(p) || `<div class="mb-shot">${pic(IMG.position(p.id))}</div>`}${facts([M.KINDS[p.kind], dur(p) + (p.sides === 2 ? ", un passage par côté" : ""), M.EQUIP[p.equip] + (p.alt ? " ou " + p.alt.map(a => M.EQUIP[a].toLowerCase()).join(", ") : ""), WHEN[p.when]])}${text(p)}
      ${inR.length ? section("Dans les routines", rows(inR.map(r => row({ href: link("r", r.id), title: r.name, sub: M.minutesOf(r.steps.map(M.get)) + " min" })))) : ""}`);
    $("#mobfav").onclick = () => { const s = M.toggleFav(store(), id), on = s.fav.includes(id); save(s); $("#mobfav").setAttribute("aria-pressed", on); toast(on ? "Ajouté aux favoris." : "Retiré des favoris."); };
    bindStart();
  }

  /* fiche : la vidéo quand la position en a une (aperçu, puis lecture sur place : salle-ui.js), la photo sinon */
  function filmed(p){
    if(!p.video || typeof SalleUI === "undefined") return "";
    return `<div class="mb-video">${SalleUI.videosHtml({ movements: {} }, [p.id], true)}</div>`;
  }

  /* ---------- une routine avant de la lancer ---------- */
  function renderRoutine(key){
    const r = resolve(key);
    if(!r || !r.steps.length || r.single || r.quit){ location.hash = r && r.quit ? r.quit : "#/mob"; return; }
    const equip = [...new Set(r.steps.map(p => p.equip).filter(Boolean))].map(e => M.EQUIP[e].toLowerCase()), min = M.minutesOf(r.steps);
    page({ title: r.name, sub: esc(r.kicker), back: r.back || ["Mobilité", "#/mob"], action: r.mine ? `<a class="mb-ic" id="mobeditlink" href="${link("edit", r.mine)}" aria-label="Modifier ce protocole">${svg(I.edit)}</a>` : "", foot: startLink(r.key, `C'est parti · ${min} min`) },
      `<div class="mb-card mb-wide mb-still">${pic(IMG.routine[key] || IMG.carte[r.rub || "quotidien"].zones)}</div>${r.text ? `<p class="mb-help">${esc(r.text)}</p>` : ""}
      ${r.sizes ? `<div class="mb-chips" role="group" aria-label="Durée">${r.sizes.map(n => `<a class="mb-chip" href="${link("r", r.base + (r.sep || "-") + n)}" data-size="${n}"${n === r.minutes ? ' aria-current="true"' : ""}>${n} min</a>`).join("")}</div>` : ""}
      ${facts([min + " min", plural(r.steps.length, "position"), equip.length ? "Matériel : " + equip.join(", ") : "Sans matériel"])}
      ${rows(r.steps.map(p => posRow(p, { sub: zoneNames(p.zones, 1) + " · " + dur(p) })), "mobsteps", "ol")}`);
    bindStart();
  }

  /* ---------- lecteur guidé ----------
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
  const quitTo = r => r.single ? link("p", r.steps[0].id) : r.quit || link("r", r.key);
  /* pendant la routine : la vidéo seule, muette et en boucle à côté du chrono (ni photo ni schéma, choix de Moss du 01/01).
     Sans vidéo (position tenue, hors ligne, vidéo retirée de YouTube) : le nom, le chrono et les consignes. */
  function film(p){
    if(!p.video || gone.has(p.id) || navigator.onLine === false) return "";
    const q = `autoplay=1&mute=1&loop=1&playlist=${p.video.yt}&playsinline=1&controls=0&rel=0`;
    return `<div class="mb-film" id="mobfilm"><iframe src="https://www.youtube-nocookie.com/embed/${p.video.yt}?${q}" title="Vidéo YouTube : ${esc(p.name)}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  }
  const gone = new Set();   // vidéos retirées de YouTube, constatées pendant une routine
  function checkFilm(p){
    if(!$("#mobfilm") || typeof SalleUI === "undefined") return;
    SalleUI.probe(p.video.yt).then(ok => { if(ok || navigator.onLine === false) return;
      gone.add(p.id); const f = $("#mobfilm"); if(f && play && play.parts[play.i].p === p) f.remove(); });
  }
  const phaseText = (phase, part) => (phase === "prep" ? "Installe-toi" : /^(mobilisation|automassage)$/.test(part.p.kind) ? "Bouge lentement" : part.p.kind === "respiration" ? "Respire" : "Tiens la position") + (part.side ? " · " + part.side : "");
  const nextText = next => next ? "Ensuite : " + next.p.name + (next.side ? " · " + next.side.toLowerCase() : "") : "Dernier passage.";
  const clockName = phase => phase === "prep" ? "Mise en place" : "Temps restant";
  function drawPlayer(){
    /* même position (mise en place, puis passage, puis autre côté) : on change les textes sans toucher à la vidéo, qui repartirait de zéro */
    if(play.drawn === play.parts[play.i].si && $("#mobphase")){
      const part = play.parts[play.i];
      const view = $(".mb-play"); view.classList.toggle("prep", play.phase === "prep"); view.classList.toggle("hold", play.phase === "hold");
      $("#mobphase").textContent = phaseText(play.phase, part); $("#mobnextlab").textContent = nextText(play.parts[play.i + 1]);
      $(".mb-clock").setAttribute("aria-label", clockName(play.phase));
      drawTime(); return;
    }
    play.drawn = play.parts[play.i].si;
    const { r, parts, i, phase, paused } = play, part = parts[i], p = part.p, next = parts[i + 1], f = document.activeElement && document.activeElement.id;
    page({ title: p.name, sub: r.single ? esc(r.kicker) : `${esc(r.name)} · position ${part.si + 1} sur ${r.steps.length}`, back: ["arrêter la routine", quitTo(r)], cls: "mb-play " + phase,
      foot: `<button type="button" class="mb-btn mb-sq" id="mobprev" aria-label="Revenir en arrière">${svg(I.back)}</button>${primary(paused ? "Reprendre" : "Pause", `id="mobpause" aria-pressed="${paused}"`)}<button type="button" class="mb-btn mb-sq" id="mobnext" aria-label="Passer à la suite">${svg(I.chev)}</button>` },
      `${film(p)}
      <div class="mb-clock" role="timer" aria-label="${clockName(phase)}">
        <div class="mb-phase" id="mobphase">${esc(phaseText(phase, part))}</div>
        <div class="mb-time" id="mobtime">${fmt(play.left / 1000)}</div>
        <div class="mb-track"><div class="mb-barre" id="mobbar"></div></div>
        <p class="mb-next" id="mobnextlab">${esc(nextText(next))}</p>
      </div>${text(p)}`);
    $("#mobpause").onclick = () => { try{ unlockAudio(); }catch(e){}
      if(play.paused) resume(); else { play.left = Math.max(0, play.end - now()); play.paused = true; }
      const b = $("#mobpause"); b.textContent = play.paused ? "Reprendre" : "Pause"; b.setAttribute("aria-pressed", play.paused); };
    $("#mobnext").onclick = () => advance(true);
    $("#mobprev").onclick = back;
    if(/^mob(prev|next|pause)$/.test(f || "")) document.getElementById(f).focus({ preventScroll: true });
    drawTime(); checkFilm(p); window.scrollTo(0, 0);
  }
  function finish(){
    const { r } = play, min = M.minutesOf(r.steps);
    clearInterval(play.timer); play.done = true; beep();
    const s = M.addEntry(Backend.getMob(), { d: today(), r: r.base || r.key, n: r.name, min }); save(s);
    const w = M.weekSummary(s, today());
    page({ title: r.single ? "Position tenue" : "Routine terminée", sub: `${esc(r.name)} · ${min} min`, back: ["Mobilité", "#/mob"], foot: `<a class="mb-btn go" href="#/mob" id="mobdone">Retour à la mobilité</a>` },
      `<div class="mb-card mb-wide mb-still">${pic(IMG.routine[r.key] || IMG.carte[r.rub || "quotidien"].zones)}</div>${facts([`Ces 7 derniers jours : ${plural(w.count, "routine")}`, w.minutes + " min"])}`);
    play = null;
    window.scrollTo(0, 0);
  }
  /* quitter le lecteur (autre écran, autre onglet) : le minuteur s'arrête, rien n'est enregistré ; une feuille ouverte se ferme */
  function leave(){ if(sheetEl) sheetEl._close = null; closeSheet(); if(play){ clearInterval(play.timer); play = null; } }

  /* le parcours par mouvements a besoin de la bibliothèque de la Salle : chargée une fois, en cache hors ligne */
  const loadBib = () => BIB ? Promise.resolve(BIB) : import("./salle/biblio.js").then(m => { BIB = m; return m; });
  function route(h){
    leave();
    if(h !== cur){ prev = cur; cur = h; }
    const seg = h.split("/").slice(1).map(decodeURIComponent), [a, b, c, d] = seg, rest = decodeURIComponent(h.split("/").slice(2).join("/"));
    const proto = a === "go" ? rest.match(/^c:([a-z]+):([a-z]+)$/) : null, needs = (a === "c" && byMoves(c)) || (proto && byMoves(proto[2]));
    if(needs && !BIB){
      page({ title: "Mobilité", back: ["Mobilité", "#/mob"] }, `<p class="mb-help" id="mobload">Chargement des mouvements…</p>`);
      loadBib().then(() => { if(cur === h && $("#mobload")) route(h); }, () => { const l = $("#mobload"); if(l) l.textContent = "La liste des mouvements n'a pas pu se charger. Reviens quand tu as du réseau, ou passe par les zones du corps."; });
      return;
    }
    if(a !== "edit") edit = null;
    if(M.RUBRICS[a]) renderRubric(a);
    else if(a === "c"){ if(validKind(b, c)) renderFlow(b, c, Math.min(4, Math.max(1, +d || 1))); else location.hash = "#/mob"; }
    else if(a === "biblio") renderLib();
    else if(a === "fav") renderFav();
    else if(a === "protos") renderProtos();
    else if(a === "edit" && b) renderEdit(b);
    else if(a === "p" && b) renderPosition(rest);
    else if(a === "r" && b) renderRoutine(rest);
    else if(a === "go" && b) startPlayer(rest);
    else renderHome();
    window.scrollTo(0, 0);
  }

  return { route, leave, resolve, loadBib, clock: () => Date.now(), state: () => play && { i: play.i, phase: play.phase, left: play.left, paused: play.paused, parts: play.parts.length } };
})();
