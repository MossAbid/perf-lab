/* ======================= PERF LAB — SALLE : ÉCRANS =======================
   La Salle en image : la pièce préparée pour une séance de la Programmation. Une image de base (jour, ou nuit quand la
   séance est faite) et un calque par élément sorti pour la séance ; la barre porte la charge de la série de travail.
   On touche un poste : la pièce se rapproche et montre la charge du jour, le max, la vidéo du mouvement.
   On n'y coche rien : la séance se lit et se coche dans « Ta semaine ».
     #/salle                        la séance du jour (celle faite aujourd'hui, sinon la prochaine)
     #/salle/s/<séance>             une séance précise
     #/salle/p/<poste>, #/salle/s/<séance>/p/<poste>   la vue rapprochée d'un poste
   Les anciennes routes de la Salle 3D restent servies par app.js (#/salle/3d, /b/, /f/, /avatar, /bol).
   Vidéos : aperçu YouTube, puis lecteur officiel sur place au toucher (jamais chargé avant) ; rien ne recouvre le lecteur.
   Logique : salle-data.js (roomFor, roomSession, project) ; images : img/salle/v1/, cadres des calques : salle-calques.js.
   Chargé avant app.js ; utilise ses helpers ($, app, esc, toast, setAccent, today) au rendu.
   ========================================================================== */
const SalleUI = (() => {
  const S = window.PLSalle, C = window.PLCycle;
  const DIR = (document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "") + "img/salle/v1/";   // même dossier que ce script, d'où qu'on charge la page
  const kgs = v => String(v).replace(".", ",");
  const short = n => String(n || "").replace(/\s*\(.*\)\s*$/, "");
  const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>';
  const OUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16L17 7M9.5 7H17v7.5"/></svg>';
  const LOGO = '<svg viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="5.5"/><path d="M11.2 5.6v8.8l7.6-4.4z"/></svg>';

  /* ---------- vidéos YouTube : aperçu, puis lecteur sur place ---------- */
  /* vidéo d'une position de Mobilité (mobilite.js) ; un mouvement du cycle qui porte le même identifiant s'en sert s'il n'a pas la sienne */
  function mobVideo(id){
    const p = window.PLMob && PLMob.get(String(id).replace(/^mob:/, ""));
    return p && p.video ? { name: p.name, by: p.video.by, url: "https://www.youtube.com/watch?v=" + p.video.yt } : null;
  }
  /* vidéo d'un mouvement du cycle : sa fiche d'abord, sinon le mouvement de force du même nom */
  function videoOf(cycle, id){
    const m = (cycle.movements || {})[id] || {}, l = (cycle.lifts || {})[id] || {}, mob = mobVideo(id), own = m.video || l.video, url = own || (mob && mob.url), yt = S.videoId(url);
    return { id, name: short(m.name || l.name || (mob && mob.name) || id), yt, url: yt ? "https://www.youtube.com/watch?v=" + yt : /^https?:\/\//i.test(url || "") ? url : null, by: m.videoBy || l.videoBy || (!own && mob && mob.by) || "" };
  }
  const photoOf = id => (window.MV_IMG && MV_IMG.src(id)) || "";
  /* big : aperçu en pleine largeur (Salle, fiche) ; sinon rangée compacte (séance). Un mouvement sans vidéo YouTube
     garde un lien simple s'il a une autre adresse, et n'apparaît pas s'il n'en a aucune. */
  function videosHtml(cycle, ids, big){
    const seen = new Set(), list = (ids || []).filter(id => !seen.has(id) && seen.add(id)).map(id => videoOf(cycle, id)).filter(v => v.url);
    if(!list.length) return "";
    return `<div class="yt-list${big ? " big" : ""}">${list.map(v => {
      const leg = `<span class="yt-ti">${esc(v.name)}<small>${v.by ? "Démonstration, par " + esc(v.by) : "Démonstration"}</small></span>`;
      if(!v.yt) return `<a class="yt yt-ext" href="${esc(v.url)}" target="_blank" rel="noopener"><span class="yt-leg">${leg}<span class="yt-out">Ouvrir${OUT}</span></span></a>`;
      const ph = photoOf(v.id), src = `https://i.ytimg.com/vi/${v.yt}/${big ? "maxresdefault" : "mqdefault"}.jpg`;
      return `<div class="yt" data-yt="${v.yt}" data-name="${esc(v.name)}">
        <button class="yt-ap" type="button" aria-label="Lire la vidéo : ${esc(v.name)}">
          <span class="yt-vig"><img src="${src}" alt="" loading="lazy" decoding="async" data-alt="https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg" data-ph="${esc(ph)}"><i>${PLAY}</i></span>
          <span class="yt-leg">${leg}<b class="yt-logo">${LOGO}YouTube</b></span>
        </button>
        <div class="yt-under" hidden>${leg}<a class="yt-out" href="${esc(v.url)}" target="_blank" rel="noopener">YouTube${OUT}</a></div>
      </div>`; }).join("")}</div>`;
  }
  /* un seul lecteur à la fois : en ouvrir un autre referme le précédent */
  function closePlayers(except){
    document.querySelectorAll(".yt.on").forEach(n => { if(n === except) return;
      const f = n.querySelector(".yt-player"); if(f) f.remove(); n.classList.remove("on");
      n.querySelector(".yt-ap").hidden = false; n.querySelector(".yt-under").hidden = true; });
  }
  function play(box){
    if(box.classList.contains("dead")) return;
    if(navigator.onLine === false){ toast("La vidéo a besoin du réseau."); return; }
    closePlayers(box);
    const id = box.dataset.yt, f = document.createElement("div"); f.className = "yt-player";
    /* lecteur officiel, sans cookie tant qu'on ne lit pas ; l'adresse de la page part dans l'en-tête Referer, comme YouTube le demande */
    f.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0" title="Vidéo YouTube : ${esc(box.dataset.name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    box.querySelector(".yt-ap").hidden = true; box.querySelector(".yt-under").hidden = false; box.insertBefore(f, box.firstChild); box.classList.add("on");
  }
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".yt-ap"); if(b) play(b.closest(".yt")); });
  /* aperçu absent : l'image standard de la vidéo, puis la photo du mouvement. YouTube répond par une vignette grise de
     120 px quand une image n'existe pas : si même l'image standard manque, la vidéo a été retirée. Plus de lecteur, la
     photo du mouvement reste. (Hors ligne, rien ne se charge : on passe à la photo sans rien conclure.) */
  const vigOf = e => { const i = e.target; return i && i.tagName === "IMG" && i.closest && i.closest(".yt-vig") ? i : null; };
  function nextImage(i){
    const next = i.dataset.alt || i.dataset.ph; if(i.dataset.alt) delete i.dataset.alt; else delete i.dataset.ph;
    if(/ytimg\.com\/vi\/[^/]+\/hqdefault/.test(i.src) && navigator.onLine !== false){ const box = i.closest(".yt");
      box.classList.add("dead"); box.querySelector(".yt-ap").disabled = true; box.querySelector(".yt-logo").textContent = "Vidéo indisponible"; }
    if(next) i.src = next; else i.hidden = true;
  }
  document.addEventListener("error", e => { const i = vigOf(e); if(i) nextImage(i); }, true);
  document.addEventListener("load", e => { const i = vigOf(e); if(i && /ytimg\.com/.test(i.src) && i.naturalWidth && i.naturalWidth <= 120) nextImage(i); }, true);

  /* ---------- données ---------- */
  function ctx(){
    try{
      if(Backend.activeProfile() !== "moss" || typeof CycleStore === "undefined" || CycleStore.needAuth()) return null;
      const cycle = CycleStore.getCycle(); if(!cycle) return null;
      return { cycle, athlete: CycleStore.getAthlete() || C.newAthlete() };
    }catch(e){ return null; }
  }
  const href = (sid, poste) => "#/salle" + (sid ? "/s/" + encodeURIComponent(sid) : "") + (poste ? "/p/" + poste : "");
  const sessHref = sid => "#/cf/s/" + encodeURIComponent(sid);

  /* ---------- la pièce ---------- */
  let st = null;   // écran monté : { key, x, room, auto, open }
  const layerImg = n => { const r = (window.SALLE_CALQUES || {})[n]; return r ? `<img class="sv-l" src="${DIR}${S.layerFile(n)}" alt="" style="left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%" decoding="async">` : ""; };
  function boardHtml(room){
    const [l, t] = S.project(-1.55, 1.7, 4.18), [r, b] = S.project(1.55, 1.7, 3.0);
    const lines = room.done ? `<span class="fait">Séance faite. La salle est rangée.</span>` : room.board.map(x => `<span${x.done ? ' class="fait"' : ""}>${esc(x.text)}</span>`).join("");
    return `<a class="sv-board" href="${sessHref(room.sid)}" style="left:${l}%;top:${t}%;width:${r - l}%;height:${b - t}%" aria-label="Ouvrir la séance : ${esc(room.title)}"><b>${esc(room.title)}</b>${lines}</a>`;
  }
  function spotsHtml(room, auto){
    const sid = auto ? null : room.sid;
    const mat = S.ROOM.mat, [mx, my] = S.project(...mat.at);
    const mob = typeof MobUI !== "undefined" ? `<a class="sv-spot${room.done ? " next" : ""}" href="#/mob/r/${encodeURIComponent("seance:" + room.sid)}" style="left:${mx}%;top:${my}%"><i></i><span>Mobilité<b>${room.done ? "Récupérer, 10 min" : "Après la séance"}</b></span></a>` : "";
    if(room.done) return mob;
    let seen = false;
    return room.postes.filter(p => p.id !== "mat").map(p => { const [x, y] = S.project(...p.at);
      const next = !p.done && !seen && room.next != null && p.blocks.includes(room.next); if(next) seen = true;
      return `<a class="sv-spot${p.r ? " r" : ""}${p.done ? " ok" : ""}${next ? " next" : ""}" href="${href(sid, p.id)}" style="left:${x}%;top:${y}%"><i></i><span>${esc(p.name)}<b>${esc(p.tag)}</b></span></a>`; }).join("") + mob;
  }
  function fit(){
    const scene = $("#svscene"), world = $("#svworld"); if(!scene || !world) return;
    const w = scene.clientWidth, h = scene.clientHeight; if(!w) return;
    /* l'image garde ses proportions : elle remplit la largeur, ou la hauteur sur un écran large ; le sol peut sortir par le bas */
    const u = h * .6222 > w ? Math.min(h * .6222, w * 1.35) / 100 : Math.min(w, Math.max(w * .8, h / .74 * .6222)) / 100, ih = u * 100 / .6222;
    world.style.setProperty("--u", u + "px"); world.style.top = -Math.max(0, ih - h) * .6 + "px";
    world.classList.toggle("etroit", u * 100 < w - 1);
    zoom();
  }
  /* vue rapprochée : le poste vient au milieu de la fenêtre laissée libre au-dessus de la feuille */
  function zoom(){
    const scene = $("#svscene"), world = $("#svworld"); if(!scene || !world || !st) return;
    const p = st.open && st.room && st.room.postes.find(x => x.id === st.open);
    if(!p){ world.style.transform = ""; return; }
    const k = p.zoom, [fx, fy] = S.project(...p.focus), W = world.offsetWidth, H = world.offsetHeight, bar = $("#svbar").offsetHeight, win = Math.min((scene.clientHeight - bar) * .42, 360);
    const tx = scene.clientWidth / 2 - world.offsetLeft - fx / 100 * W * k, ty = bar + win * .52 - world.offsetTop - fy / 100 * H * k;
    world.style.transform = `translate(${tx}px,${ty}px) scale(${k})`;
  }
  addEventListener("resize", () => { if(st) fit(); });
  addEventListener("keydown", e => { if(e.key === "Escape" && st && st.open){ const b = $("#svback"); if(b) location.hash = b.getAttribute("href"); } });

  function chartHtml(entries, unit){
    const v = entries.slice().sort((a, b) => a.d < b.d ? -1 : 1).slice(-5); if(v.length < 2) return "";
    const lo = Math.min(...v.map(e => e.kg)), hi = Math.max(...v.map(e => e.kg)), w = 340, n = v.length - 1;
    const pt = v.map((e, i) => [30 + i * (w - 74) / n, hi === lo ? 70 : 100 - (e.kg - lo) / (hi - lo) * 58]);
    const dm = d => { const [, m, j] = d.split("-"); return +j + "/" + m; };
    return `<svg class="sv-chart" viewBox="0 0 ${w} 140" role="img" aria-label="${v.map(e => dm(e.d) + " : " + kgs(e.kg) + unit).join(", ")}"><path d="M${pt.map(p => p.join(" ")).join("L")}"/>${pt.map(([x, y], i) =>
      `<circle cx="${x}" cy="${y}" r="${i === n ? 6 : 4}"/><text class="${i === n ? "last" : ""}" x="${x}" y="${y - 14}">${kgs(v[i].kg)}${i === n ? unit : ""}</text><text x="${x}" y="132">${dm(v[i].d)}</text>`).join("")}</svg>`;
  }
  function sheetHtml(x, room, p){
    const { cycle, athlete } = x, f = cycle.weeks[room.wi], sess = (f.sessions.concat(f.bonus ? [f.bonus] : [])).find(s => s.id === room.sid);
    const log = (athlete.logs || {})[cycle.id] || C.newLog(), stamps = C.blockStamps(log, room.sid);
    const order = p.blocks.slice().sort((a, b) => (!!stamps[a] - !!stamps[b]) || a - b);
    const blocks = order.map(i => { const b = sess.blocks[i], done = !!stamps[i];
      const state = `<p class="sv-state${done ? " ok" : ""}">${done ? "Bloc fait" : "Dans ta séance"}${Number(b.minutes) > 0 ? " · " + Number(b.minutes) + " min" : ""}</p>`;
      if(b.kind === "strength" && b.lift){
        const ls = C.strengthLines(cycle, athlete.maxes, b), top = ls.reduce((t, l, k) => Number(l.pct) >= Number(ls[t].pct) ? k : t, 0), l = ls[top], m = C.liftMax(cycle, athlete.maxes, b.lift);
        const name = short((cycle.lifts[b.lift] || {}).name || b.lift);
        const gauge = m && l.kg != null ? `<div class="sv-gauge"><p><span>Aujourd'hui ${kgs(l.kg)} kg</span><span>Ton max ${kgs(m.kg)} kg${m.derived ? " (estimé)" : ""}</span></p><div><u style="width:${Math.min(100, l.kg / m.kg * 100)}%"></u></div></div>`
          : `<p class="sv-note">Pas encore de max pour ce mouvement. <a href="#/cf/max">Saisis ton max</a> pour voir tes charges.</p>`;
        const rows = ls.map((r, k) => `<p${k === top ? ' class="top"' : ""}><span>${esc(r.sets)} × ${esc(r.reps)}</span><span>${r.kg != null ? kgs(r.kg) + " kg" : "—"}</span><span>${esc(r.pct)} %</span></p>`).join("");
        return `<section class="sv-blk">${state}<h2>${esc(name)}</h2><p class="sv-big">${esc(l.sets)} × ${esc(l.reps)}${l.kg != null ? ` <small>à ${kgs(l.kg)} kg</small>` : ""}</p>${gauge}<div class="sv-loads">${rows}</div>${b.rest ? `<p class="sv-note">Repos : ${esc(b.rest)}</p>` : ""}</section>`;
      }
      const rx = b.levels && b.levels.rx && b.levels.rx.text, prev = b.kind === "metcon" && C.previousScore(athlete, b.bench, today());
      return `<section class="sv-blk">${state}<h2>${esc(b.title)}</h2><p class="sv-txt">${esc((b.text || "") + (rx ? "\n\n" + rx : ""))}</p>${prev ? `<p class="sv-note">Dernière fois : ${esc(prev.text)} · ${prev.level === "rx" ? "RX" : "INT"}</p>` : ""}</section>`;
    }).join("");
    const vids = videosHtml(cycle, p.moves, true);
    const lift = p.id === "bar" && room.bar.lift, hist = lift ? chartHtml((athlete.maxes || {})[lift] || [], " kg") : "";
    return `<div class="sv-win" aria-hidden="true"></div><div class="sv-panel">
      <p class="sv-where">${esc(p.name)}</p>${blocks}
      ${vids ? `<h3>${p.moves.length > 1 ? "Voir les mouvements" : "Voir le mouvement"}</h3>${vids}` : ""}
      ${hist ? `<h3>Ton max, ${esc(short(cycle.lifts[lift].name).toLowerCase())}</h3>${hist}` : ""}
      <a class="sv-cta" href="${sessHref(room.sid)}">${p.done ? "Revoir la séance" : "Cocher dans la séance"}</a></div>`;
  }

  const old3d = () => (window.CONFIG || {}).DEMO_3D ? `<a class="sv-old" href="#/salle/3d">Ancienne salle 3D</a>` : "";   // ancienne Salle 3D : éteinte, voir config.js
  function emptyHtml(msg, link){
    return `<div class="sv" id="sv"><header class="sv-top"><div><span class="sv-k">Salle</span><b>La salle t'attend</b></div></header>
      <div class="sv-stage"><div class="sv-scene" id="svscene"><div class="sv-world" id="svworld"><img class="sv-base" src="${DIR}jour.webp" alt="La salle, vide"></div>
        <div class="sv-msg"><p>${msg}</p>${link}</div>${old3d()}</div></div></div>`;
  }
  function render(x, room, auto, nextId){
    const done = room.done, kicker = `Semaine ${room.wi + 1} · ${room.bonus ? "bonus" : "séance " + room.n + " sur " + room.of}`;
    const sub = done ? "Faite" : room.progress.done ? `${room.progress.done} bloc${room.progress.done > 1 ? "s" : ""} sur ${room.progress.total}` : `${room.progress.total} blocs`;
    const nx = done && nextId && nextId !== room.sid ? `<a class="sv-next" href="${href(nextId)}">Voir la séance suivante</a>` : "";
    app.innerHTML = `<div class="sv${done ? " nuit" : ""}" id="sv">
      <header class="sv-top"><div><span class="sv-k">${esc(kicker)} · ${sub}</span><b>${esc(room.title)}</b></div>
        <a class="sv-go" href="${sessHref(room.sid)}">${done ? "Revoir" : room.progress.done ? "Continuer" : "Commencer"}</a></header>
      <div class="sv-stage"><div class="sv-scene" id="svscene"><div class="sv-world" id="svworld">
        <img class="sv-base" src="${DIR}${done ? "nuit" : "jour"}.webp" alt="${done ? "La salle, de nuit, rangée après la séance" : "La salle préparée pour la séance " + esc(room.title)}">
        ${done ? "" : room.layers.map(layerImg).join("")}${boardHtml(room)}<div class="sv-spots" id="svspots">${spotsHtml(room, auto)}</div>
      </div>${nx}${old3d()}</div>
      <section class="sv-detail" id="svdetail" inert><div class="sv-bar" id="svbar"><a class="sv-back" id="svback" href="${href(auto ? null : room.sid)}">${CHEV}<span>La salle</span></a></div><div class="sv-sheet" id="svsheet" tabindex="-1"></div></section></div>
    </div>`;
  }
  function openPoste(x, id){
    const p = st.room.postes.find(q => q.id === id), d = $("#svdetail"), sh = $("#svsheet"), sc = $("#svscene");
    if(!p || st.room.done){ st.open = null; if(d){ d.classList.remove("open"); d.inert = true; } if(sc){ sc.inert = false; sc.classList.remove("zoom"); } closePlayers(); zoom(); return false; }
    st.open = id; sh.innerHTML = sheetHtml(x, st.room, p); sh.scrollTop = 0;
    d.classList.add("open"); d.inert = false; sc.inert = true; sc.classList.add("zoom"); zoom(); sh.focus({ preventScroll: true });
    return true;
  }
  function closePoste(){
    const was = st.open; st.open = null; closePlayers();
    const d = $("#svdetail"), sc = $("#svscene"); d.classList.remove("open"); d.inert = true; sc.inert = false; sc.classList.remove("zoom"); zoom();
    const b = was && app.querySelector(`.sv-spot[href$="/p/${was}"]`); if(b) b.focus({ preventScroll: true });
  }

  function route(h){
    setAccent("var(--cf-accent)");
    const m = /^salle(?:\/s\/([^/]+))?(?:\/p\/([a-z]+))?$/.exec(h) || [], want = m[1] ? decodeURIComponent(m[1]) : null, poste = m[2] || null;
    const x = ctx();
    if(!x){
      st = { key: "vide" };
      const moss = Backend.activeProfile() === "moss";
      app.innerHTML = emptyHtml(moss ? "La salle se prépare pour chaque séance de ta Programmation : barre chargée à ta série de travail, matériel du jour, vidéos des mouvements."
        : "La salle se prépare pour les séances de la Programmation, qui est rattachée au profil Moss.", moss ? `<a class="sv-cta" href="#/cf">Ouvrir la Programmation</a>` : "");
      fit(); return;
    }
    const auto = !want, nextId = S.roomSession(C, x.cycle, x.athlete, today()), sid = want || nextId;
    const room = sid && S.roomFor(C, x.cycle, x.athlete, sid);
    if(!room){
      if(want){ location.hash = "#/salle"; return; }
      st = { key: "vide" };
      app.innerHTML = emptyHtml("Aucune séance à préparer pour l'instant : le cycle est terminé, ou la semaine est bouclée.", `<a class="sv-cta" href="#/cf">Ouvrir la Programmation</a>`);
      fit(); return;
    }
    const v = C.weekView(x.cycle, (x.athlete.logs || {})[x.cycle.id] || C.newLog(), today());
    const key = JSON.stringify([sid, auto, room.done, room.layers, room.postes.map(p => [p.id, p.done, p.tag]), room.board]);
    if(!st || st.key !== key || !$("#sv")){ st = { key, room, auto, open: null }; render(x, room, auto, v.nextId); fit(); }
    else st.room = room;
    if(poste){ if(!openPoste(x, poste)) history.replaceState(null, "", href(auto ? null : sid)); }
    else if(st.open) closePoste();
  }
  function leave(){ closePlayers(); st = null; }

  /* ---------- contrôle des vidéos du cycle et de la Mobilité (identifiants « mob:<position> ») ----------
     Une vidéo retirée de YouTube n'a plus d'image (vignette grise de 120 px à la place) : on demande la petite image de chacune, au plus une fois par semaine
     et en ligne seulement. Le résultat reste sur l'appareil (perflab.yt.check = { t, cycle, dead: [{ id, name }] }) ;
     Ta semaine l'affiche. Une vidéo passée en privé garde son image : celle-là ne se voit pas d'ici. */
  const CHECK_KEY = "perflab.yt.check", WEEK = 7 * 864e5;
  const readCheck = () => { try { return JSON.parse(localStorage.getItem(CHECK_KEY)) || null; } catch(e){ return null; } };
  const probe = yt => new Promise(done => { const tryOne = (names) => { const i = new Image();
    i.onload = () => i.naturalWidth > 120 ? done(true) : names.length ? tryOne(names) : done(false); i.onerror = () => names.length ? tryOne(names) : done(false);
    i.src = "https://i.ytimg.com/vi/" + yt + "/" + names.shift() + ".jpg"; }; tryOne(["mqdefault", "hqdefault"]); });
  const videoIds = cycle => [...new Set(Object.keys(cycle.movements || {}).concat(Object.keys(cycle.lifts || {})))].concat(window.PLMob ? PLMob.POSITIONS.filter(p => p.video).map(p => "mob:" + p.id) : []).map(id => videoOf(cycle, id)).filter(v => v.yt);
  /* vidéos disparues connues pour ce cycle, celles dont le lien a changé depuis le contrôle en moins */
  function deadVideos(cycle){
    const c = readCheck(); if(!c || !cycle || c.cycle !== cycle.id) return [];
    return (c.dead || []).filter(d => videoOf(cycle, d.id).yt === d.yt);
  }
  async function checkVideos(cycle, force){
    const c = readCheck();
    if(!cycle || navigator.onLine === false || (!force && c && c.cycle === cycle.id && Date.now() - c.t < WEEK)) return deadVideos(cycle);
    const list = videoIds(cycle), res = await Promise.all(list.map(v => probe(v.yt))), dead = list.filter((v, i) => !res[i]);
    /* tout a échoué : c'est le réseau (ou un filtre), pas les vidéos. On ne note rien, on réessaiera. */
    if(list.length > 1 && dead.length === list.length) return deadVideos(cycle);
    try { localStorage.setItem(CHECK_KEY, JSON.stringify({ t: Date.now(), cycle: cycle.id, dead: dead.map(v => ({ id: v.id, name: v.name, yt: v.yt })) })); } catch(e){}
    return deadVideos(cycle);
  }

  return { route, leave, videoOf, probe, videosHtml, closePlayers, checkVideos, deadVideos, state: () => st && { open: st.open, sid: st.room && st.room.sid, done: !!(st.room && st.room.done) } };
})();
