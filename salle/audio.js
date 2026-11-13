/* ======================= PERF LAB — SALLE : SONS =======================
   Tout est synthétisé en Web Audio (aucun fichier). mode() : 0 = coupé, 1 = effets,
   2 = effets + ambiance de salle (ventilation, disques au loin). L'ambiance est coupée par défaut.
   ====================================================================== */
export function createAudio(mode) {
  let ctx = null, noiseBuf = null, lastClang = 0, amb = null, ambTimer = null, unlocked = false, dead = false;   // iOS et Chrome : pas de son avant un premier toucher
  const quiet = () => { };   // une reprise ou une pause encore en attente est rejetée quand le contexte se ferme : sans conséquence
  function ac() {
    if (!mode() || !unlocked || dead) return null;
    try { if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); } if (ctx.state === "suspended") ctx.resume().catch(quiet); return ctx; } catch (e) { return null; }
  }
  function tone(f, dur, type, gain, when, dest) {
    const c = ac(); if (!c) return; const t = c.currentTime + (when || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(dest || c.destination); o.start(t); o.stop(t + dur + .02);
  }
  function buf(c) { if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .02 * w) / 1.02; d[i] = w * .5 + b * 6; } } return noiseBuf; }
  function noise(dur, freq, gain, dest) {
    const c = ac(); if (!c) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = buf(c); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = .8; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || c.destination); s.start(t, Math.random()); s.stop(t + dur);
  }
  function stopAmb() { clearTimeout(ambTimer); ambTimer = null; if (amb) { try { amb.g.gain.setTargetAtTime(0, ctx.currentTime, .3); const a = amb; setTimeout(() => { try { a.s.stop(); a.h.stop(); } catch (e) { } }, 1200); } catch (e) { } amb = null; } }
  function startAmb() {
    const c = ac(); if (!c || amb || mode() < 2) return;
    const s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(), h = c.createOscillator(), hg = c.createGain(), far = c.createBiquadFilter();
    s.buffer = buf(c); s.loop = true; lp.type = "lowpass"; lp.frequency.value = 260; g.gain.value = 0; g.gain.setTargetAtTime(.05, c.currentTime, 1.2);
    h.type = "sine"; h.frequency.value = 58; hg.gain.value = .012; far.type = "lowpass"; far.frequency.value = 900;
    s.connect(lp); lp.connect(g); h.connect(hg); hg.connect(g); far.connect(g); g.connect(c.destination); s.start(); h.start();
    amb = { s, h, g, far };
    const distant = () => {   // disques reposés au loin, de temps en temps
      if (!amb || mode() < 2) return;
      if (Math.random() < .6) { tone(280 + Math.random() * 80, .5, "sine", .5, 0, amb.far); tone(1100 + Math.random() * 300, .3, "sine", .2, 0, amb.far); noise(.06, 2400, .4, amb.far); }
      else { tone(70, .3, "sine", .9, 0, amb.far); noise(.14, 300, .5, amb.far); }
      ambTimer = setTimeout(distant, 7000 + Math.random() * 14000);
    };
    ambTimer = setTimeout(distant, 5000);
  }
  return {
    unlock() { unlocked = true; ac(); if (mode() >= 2) startAmb(); },
    refresh() { if (mode() >= 2) startAmb(); else stopAmb(); if (!mode() && ctx) { try { ctx.suspend().catch(quiet); } catch (e) { } } },
    tick(major) { tone(major ? 2100 : 1500, major ? .045 : .022, "square", major ? .045 : .022); },
    click() { tone(880, .05, "square", .035); },
    clang() { const now = performance.now(); if (now - lastClang < 70) return; lastClang = now; tone(330, .5, "sine", .10); tone(1240, .35, "sine", .05); tone(2050, .18, "triangle", .03); noise(.05, 3000, .08); },
    thud() { tone(90, .25, "sine", .22); noise(.12, 400, .12); },
    chalk() { noise(.35, 1800, .18); },
    bell() { [784, 1175, 1568, 2093].forEach((f, i) => tone(f, 1.6, "sine", .07 / (i + 1), i * .1)); },
    dispose() { stopAmb(); dead = true; if (ctx) { try { ctx.close().catch(quiet); } catch (e) { } ctx = null; } }
  };
}
