/* Lance une page de test dans Chrome headless en temps réel et attend son verdict.
   La page signale la fin par document.title (E2E-ALL-PASS / E2E-HAS-FAILURES) et écrit ses lignes dans #results.
   Utile pour la Salle 3D : `--virtual-time-budget` n'attend pas requestAnimationFrame.
   Lancer :  python3 tools/serve.py 8741   puis
             node tools/e2e-run.mjs "http://localhost:8741/tests/e2e-salle.html" [largeur hauteur] [--eval "expression JS"]
   Variables : VERBOSE=1 affiche toutes les lignes, DPR=3 simule la densité d'écran d'un iPhone.
   Node ≥ 22 (WebSocket natif), aucune dépendance. Code de sortie 1 s'il y a un échec. */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const args = process.argv.slice(2), ei = args.indexOf("--eval"), extra = ei >= 0 ? args.splice(ei, 2)[1] : null;
const [url, w = "390", h = "844"] = args;
if (!url) { console.error("usage : node tools/e2e-run.mjs <url> [largeur hauteur] [--eval expr]"); process.exit(2); }
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const port = 9300 + Math.floor(Math.random() * 500), dir = mkdtempSync(join(tmpdir(), "pl-e2e-"));
const chrome = spawn(CHROME, ["--headless=new", "--use-angle=metal", "--no-first-run", "--mute-audio", `--window-size=${w},${h}`,
  ...(process.env.DPR ? [`--force-device-scale-factor=${process.env.DPR}`] : []), `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const done = code => { chrome.kill(); setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch (e) { } process.exit(code); }, 300); };

try {
  let page;
  for (let i = 0; i < 50 && !page; i++) { await sleep(200); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === "page"); } catch (e) { } }
  if (!page) throw new Error("Chrome ne répond pas");
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d.result); wait.delete(d.id); } };
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); return r && r.result ? r.result.value : undefined; };
  await send("Page.navigate", { url });
  const t0 = Date.now(); let title = "";
  while (Date.now() - t0 < 120000) { await sleep(250); title = await ev("document.title"); if (/^E2E-(ALL-PASS|HAS-FAILURES)$/.test(title)) break; }
  const lines = String(await ev('(document.getElementById("results") || {}).textContent || ""')).split("\n").filter(Boolean);
  const fails = lines.filter(l => !l.startsWith("E2E-PASS"));
  (process.env.VERBOSE ? lines : fails).forEach(l => console.log(l));
  if (extra) console.log(JSON.stringify(await ev(extra)));
  console.log(`${lines.length - fails.length}/${lines.length} — ${title || "pas de verdict (délai dépassé)"} — ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  done(title === "E2E-ALL-PASS" ? 0 : 1);
} catch (e) { console.error(e.message || e); done(1); }
