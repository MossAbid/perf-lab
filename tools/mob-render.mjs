/* Produit les images fixes de l'onglet Mobilité (img/mob/*.webp) avec l'athlète 3D de la Salle.
   python3 tools/serve.py 8741   puis   node tools/mob-render.mjs [dossier de sortie] [filtre] [--force]
   Sans argument : complète img/mob/ sans toucher aux fichiers présents (les 16 cartes sont des images fournies par Moss).
   --force remplace les fichiers existants ; toujours avec un filtre (« positions/pigeon »). Demande Chrome et cwebp. */
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
const args = process.argv.slice(2).filter(a => a !== "--force"), force = process.argv.includes("--force");
const out = args[0] || "img/mob", filter = args[1] || "", tmp = mkdtempSync(join(tmpdir(), "pl-mob-")), port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--use-angle=metal", "--no-first-run", `--remote-debugging-port=${port}`, `--user-data-dir=${tmp}/c`, "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let code = 0;
try {
  let page; for (let i = 0; i < 60 && !page; i++) { await sleep(200); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === "page"); } catch (e) { } }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
  const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => { const r = (await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await send("Page.navigate", { url: "http://localhost:8741/tools/mob-render.html" });
  let ready = ""; for (let i = 0; i < 200 && ready !== "prêt"; i++) { await sleep(200); ready = await ev("document.title"); }
  if (ready !== "prêt") throw new Error("la page de rendu n'a pas démarré");
  const L = await ev("window.LISTS"), jobs = L.carte.map(n => ["carte", n, n]).concat(L.position.map(n => ["position", n, "positions/" + n])).filter(j => j[2].includes(filter) && (force || !existsSync(join(out, j[2] + ".webp"))));
  let total = 0;
  for (const [kind, n, path] of jobs) {
    const png = Buffer.from((await ev(`shot(${JSON.stringify(kind)}, ${JSON.stringify(n)})`)).split(",")[1], "base64"), f = join(tmp, "i.png"), dst = join(out, path + ".webp");
    writeFileSync(f, png); mkdirSync(dirname(dst), { recursive: true });
    execFileSync("cwebp", ["-quiet", "-q", kind === "carte" ? "74" : "70", "-m", "6", f, "-o", dst]);
    total += (await import("node:fs")).statSync(dst).size;
  }
  console.log(`${jobs.length} images, ${Math.round(total / 1024)} Ko`);
} catch (e) { console.error(e.message || e); code = 1; }
chrome.kill(); await sleep(400); try { rmSync(tmp, { recursive: true, force: true }); } catch (e) { } process.exit(code);
