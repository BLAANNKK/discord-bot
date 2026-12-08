import { DiscordSDK } from "@discord/embedded-app-sdk";

const PRESETS = { beginner:{w:9,h:9,mines:10}, intermediate:{w:16,h:16,mines:40}, expert:{w:24,h:16,mines:80} };
const LABEL = { beginner:"Beginner", intermediate:"Intermediate", expert:"Expert" };
const N = {n1:"#1976d2",n2:"#388e3c",n3:"#d32f2f",n4:"#7b1fa2",n5:"#ff8f00",n6:"#00838f",n7:"#424242",n8:"#757575"};
// "need" must match SKIN_NEED in the bot patch.
const SKINS = [
 {id:"meadow",name:"Meadow",need:0,v:{h1:"#aad751",h2:"#a2d149",r1:"#e5c29f",r2:"#d7b899",board:"#4a752c",bevel:0}},
 {id:"classic",name:"Classic",need:3,v:{h1:"#c0c0c0",h2:"#c0c0c0",r1:"#c0c0c0",r2:"#c0c0c0",board:"#333",bevel:1,n1:"#0000ff",n2:"#008000",n3:"#ff0000",n4:"#800080",n5:"#800000",n6:"#008080",n7:"#000",n8:"#808080"}},
 {id:"midnight",name:"Midnight",need:10,v:{h1:"#2b3a67",h2:"#26335b",r1:"#10162b",r2:"#0d1225",board:"#070a17",bevel:0,n1:"#5ec8ff",n2:"#6ee7a1",n3:"#ff6b81",n4:"#c792ea",n5:"#ffb86b",n6:"#4dd0e1",n7:"#e0e0e0",n8:"#9e9e9e"}},
 {id:"candy",name:"Candy",need:25,v:{h1:"#ff9ecb",h2:"#ff8fc2",r1:"#fff0f7",r2:"#ffe3f0",board:"#b0346f",bevel:0,n1:"#3949ab",n2:"#00897b",n3:"#d81b60",n4:"#6a1b9a",n5:"#ef6c00",n6:"#00838f",n7:"#4e342e",n8:"#757575"}}
];
const $ = id => document.getElementById(id);

/* ---------- Discord + bot API (everything saves server-side into botdata.json) ---------- */
let token = null, me = { name:"Guest", skin:"meadow", stats:{played:0,won:0,streak:0,bestStreak:0,best:{},dailyWins:0} };
const inDiscord = new URLSearchParams(location.search).has("frame_id");

async function api(path, body) {
  const r = await fetch("/.proxy/api/ms/" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
}
async function connect() {
  if (!inDiscord) { $("hello").textContent = "Preview mode: progress is not saved."; return; }
  try {
    const id = import.meta.env.VITE_CLIENT_ID || location.hostname.split(".")[0];
    const sdk = new DiscordSDK(id);
    await sdk.ready();
    const { code } = await sdk.commands.authorize({ client_id:id, response_type:"code", state:"", prompt:"none", scope:["identify"] });
    const r = await fetch("/.proxy/api/token", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ code }) });
    token = (await r.json()).access_token;
    await sdk.commands.authenticate({ access_token: token });
    me = await api("me");
    $("hello").textContent = `Playing as ${me.name} · ${me.stats.won} win${me.stats.won === 1 ? "" : "s"}`;
  } catch (e) { token = null; $("hello").textContent = "Couldn't reach the bot. Progress won't be saved."; }
}

/* ---------- skins / stats UI ---------- */
function applySkin(id) {
  const k = SKINS.find(s => s.id === id) || SKINS[0], v = { ...N, ...k.v }, r = document.documentElement.style;
  for (const n in v) r.setProperty("--" + n, v[n]);
  document.body.dataset.bevel = v.bevel ? "1" : "0";
}
function renderSkins() {
  const w = me.stats.won;
  $("skins").innerHTML = SKINS.map(k => {
    const open = k.need <= w, on = me.skin === k.id;
    const sw = [k.v.h1,k.v.h2,k.v.r1,k.v.r2].map(c => `<span style="background:${c}"></span>`).join("");
    return `<button class="skin" role="radio" aria-checked="${on}" data-id="${k.id}" ${open ? "" : "disabled"}><div class="sw">${sw}</div><strong>${k.name}</strong><small>${open ? (on ? "In use" : "Unlocked") : "🔒 " + k.need + " wins"}</small></button>`;
  }).join("");
  const nx = SKINS.find(k => k.need > w);
  $("skinNote").textContent = nx ? `${nx.need - w} more win${nx.need - w === 1 ? "" : "s"} to unlock ${nx.name}.` : "All skins unlocked.";
}
function renderStats() {
  const s = me.stats, b = s.best || {}, rate = s.played ? Math.round(s.won / s.played * 100) + "%" : "–";
  const rows = [["Played", s.played], ["Won", `${s.won} (${rate})`], ["Streak", `${s.streak} (best ${s.bestStreak})`],
    ...Object.keys(PRESETS).map(k => [LABEL[k] + " best", b[k] ? fmt(b[k]) : "–"])];
  $("stats").innerHTML = rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td></tr>`).join("");
}
$("skins").addEventListener("click", async e => {
  const b = e.target.closest(".skin"); if (!b || b.disabled) return;
  me.skin = b.dataset.id; applySkin(me.skin); renderSkins();
  if (token) api("skin", { skin: me.skin }).catch(() => {});
});

/* ---------- screens ---------- */
let back = "menu"; // where Skins/Stats panels return to
function go(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("show", s.id === id)); }
function openPanel(id, from) { back = from; id === "skinScr" ? renderSkins() : renderStats(); go(id); }
$("menuSkins").onclick = () => openPanel("skinScr", "menu");
$("menuStats").onclick = () => openPanel("statScr", "menu");
$("pSkins").onclick = () => openPanel("skinScr", "pauseScr");
$("pStats").onclick = () => openPanel("statScr", "pauseScr");
$("skinBack").onclick = $("statBack").onclick = () => go(back);
document.querySelectorAll("#menu [data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; start(); });
$("again").onclick = () => start();
$("endMenu").onclick = () => { stopGame(); $("hud").hidden = true; $("board").innerHTML = ""; go("menu"); };
$("pause").onclick = () => pause(true);
$("resume").onclick = () => pause(false);
$("quit").onclick = $("endMenu").onclick;
$("flag").onclick = e => { flagMode = !flagMode; e.currentTarget.setAttribute("aria-pressed", flagMode); };

/* ---------- game ---------- */
let mode = "beginner", G = null, tId = null, flagMode = false;
const board = $("board");

function start() {
  stopGame();
  const p = PRESETS[mode];
  G = { ...p, cells: Array.from({length:p.w*p.h}, () => ({m:false,r:false,f:false,n:0})), started:false, over:false, t0:0, elapsed:0, revealed:0, paused:false, boom:-1 };
  $("hud").hidden = false; go("none");
  board.innerHTML = ""; sizeBoard(); build(); hud();
}
function stopGame() { clearInterval(tId); tId = null; if (G) G.over = true; }
function sizeBoard() {
  const st = $("stage"), cell = Math.max(22, Math.min(56, Math.floor(Math.min(st.clientWidth / G.w, st.clientHeight / G.h))));
  document.documentElement.style.setProperty("--cell", cell + "px");
  board.style.gridTemplateColumns = `repeat(${G.w},var(--cell))`;
}
addEventListener("resize", () => { if (G && !G.over) sizeBoard(); });
function nbrs(i) {
  const x = i % G.w, y = (i / G.w) | 0, r = [];
  for (let dy=-1; dy<=1; dy++) for (let dx=-1; dx<=1; dx++) {
    const nx = x+dx, ny = y+dy; if ((dx||dy) && nx>=0 && ny>=0 && nx<G.w && ny<G.h) r.push(ny*G.w+nx);
  }
  return r;
}
function place(safe) {
  const ban = new Set([safe, ...nbrs(safe)]), pool = [];
  G.cells.forEach((_, i) => { if (!ban.has(i)) pool.push(i); });
  for (let k = pool.length-1; k > 0; k--) { const j = Math.floor(Math.random()*(k+1)); [pool[k],pool[j]] = [pool[j],pool[k]]; }
  pool.slice(0, G.mines).forEach(i => G.cells[i].m = true);
  G.cells.forEach((c, i) => c.n = nbrs(i).filter(j => G.cells[j].m).length);
  G.started = true; G.t0 = Date.now();
  tId = setInterval(tick, 250);
}
function tick() { if (G.paused) return; G.elapsed = Date.now() - G.t0; hud(); }
function pause(on) {
  if (!G || G.over) return;
  if (on) { G.paused = true; G.pAt = Date.now(); go("pauseScr"); }
  else { if (G.started) G.t0 += Date.now() - G.pAt; G.paused = false; go("none"); }
}
function reveal(i) {
  const c = G.cells[i]; if (G.over || G.paused || c.r || c.f) return;
  if (!G.started) place(i);
  if (c.m) return end(false, i);
  const q = [i], order = [];
  for (let h = 0; h < q.length; h++) {
    const k = q[h], d = G.cells[k]; if (d.r || d.f) continue;
    d.r = true; G.revealed++; order.push(k);
    if (d.n === 0) nbrs(k).forEach(j => { if (!G.cells[j].r) q.push(j); });
  }
  paint(); hud();
  order.forEach((k, n) => animate(k, "pop", Math.min(n * 7, 450)));
  if (G.revealed === G.cells.length - G.mines) end(true);
}
function flag(i) { const c = G.cells[i]; if (G.over || G.paused || c.r) return; c.f = !c.f; paintCell(i); if (c.f) animate(i, "drop", 0); hud(); navigator.vibrate?.(8); }
function chord(i) {
  const c = G.cells[i]; if (!c.r || !c.n || G.over) return;
  const ns = nbrs(i); if (ns.filter(j => G.cells[j].f).length !== c.n) return;
  for (const j of ns) { if (G.over) break; if (!G.cells[j].f) reveal(j); }
}
async function end(won, boom = -1) {
  G.over = true; clearInterval(tId); G.boom = boom;
  G.elapsed = G.started ? Date.now() - G.t0 : 0;
  if (won) G.cells.forEach(c => { if (c.m) c.f = true; }); else G.cells.forEach(c => { if (c.m) c.r = true; });
  paint(); hud();
  if (won) { if (!matchMedia("(prefers-reduced-motion: reduce)").matches) confetti(); navigator.vibrate?.([30,40,60]); }
  else {
    board.classList.remove("shake"); void board.offsetWidth; board.classList.add("shake"); navigator.vibrate?.(200);
    const bx = boom % G.w, by = (boom / G.w) | 0;
    G.cells.forEach((c, k) => { if (c.m && k !== boom) animate(k, "pop", 80 + Math.hypot((k % G.w) - bx, ((k / G.w) | 0) - by) * 45); });
  }
  let t = won ? `Cleared in ${fmt(G.elapsed)}.` : "You hit a mine. Your streak resets.";
  if (token) {
    try {
      const r = await api("result", { mode, won, ms: G.elapsed });
      me.stats = r.stats;
      if (won && r.newBest) t += " New best time!";
      if (r.reward) t += ` +${r.reward} coins.`;
      if (r.unlocked?.length) t += ` Unlocked skin: ${r.unlocked.join(", ")}.`;
      $("hello").textContent = `Playing as ${me.name} · ${me.stats.won} win${me.stats.won === 1 ? "" : "s"}`;
    } catch (e) { t += " (Couldn't save this result.)"; }
  } else if (won) me.stats.won++;
  $("endTitle").textContent = won ? "You win" : "Boom";
  $("endText").textContent = t;
  setTimeout(() => go("endScr"), won ? 350 : 700);
}
function animate(i, cls, delay) {
  const d = board.children[i]; if (!d) return;
  d.style.setProperty("--d", delay + "ms"); d.classList.add(cls);
  d.addEventListener("animationend", () => d.classList.remove(cls), { once: true });
}
function confetti() {
  const c = $("fx"), x = c.getContext("2d"); c.width = innerWidth; c.height = innerHeight;
  const cols = ["#ffd95a","#ff6b81","#5ec8ff","#6ee7a1","#c792ea","#fff"];
  const ps = Array.from({length:150}, () => ({ x:innerWidth/2, y:innerHeight*.45, vx:(Math.random()-.5)*16, vy:-Math.random()*16-4, s:5+Math.random()*7, r:Math.random()*6, vr:(Math.random()-.5)*.4, c:cols[Math.random()*cols.length|0] }));
  let f = 0;
  (function loop() {
    x.clearRect(0, 0, c.width, c.height);
    ps.forEach(p => { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s/2, -p.s/3, p.s, p.s*.6); x.restore(); });
    if (++f < 140) requestAnimationFrame(loop); else x.clearRect(0, 0, c.width, c.height);
  })();
}
function fmt(ms) { const s = ms/1000, m = Math.floor(s/60); return m ? `${m}:${(s-m*60).toFixed(1).padStart(4,"0")}` : `${s.toFixed(1)}s`; }

/* ---------- rendering ---------- */
function build() { G.cells.forEach((_, i) => { const d = document.createElement("div"); d.className = "cell"; d.dataset.i = i; d.setAttribute("role","gridcell"); board.appendChild(d); }); paint(); }
function paintCell(i) {
  const c = G.cells[i], d = board.children[i], alt = ((i%G.w)+((i/G.w)|0))%2 ? " alt" : "";
  let cls = "cell " + (c.r ? "rev" : "hid") + alt, tx = "";
  if (c.r) { if (c.m) { tx = "💣"; if (G.boom === i) cls += " boom"; } else if (c.n) { tx = c.n; cls += " n" + c.n; } }
  else if (c.f) { tx = "🚩"; if (G.over && G.boom >= 0 && !c.m) cls += " wrong"; }
  d.className = cls; d.textContent = tx;
}
function paint() { for (let i = 0; i < G.cells.length; i++) paintCell(i); }
function hud() {
  const left = G.mines - G.cells.filter(c => c.f).length;
  $("mines").textContent = (left < 0 ? "-" : "") + String(Math.min(99, Math.abs(left))).padStart(left < 0 ? 2 : 3, "0");
  const ts = String(Math.min(999, Math.floor(G.elapsed/1000))).padStart(3, "0");
  if ($("timer").textContent !== ts) { $("timer").textContent = ts; $("timer").classList.remove("tick"); void $("timer").offsetWidth; $("timer").classList.add("tick"); }
}

/* ---------- input ---------- */
let pressT = null, long = false;
board.addEventListener("contextmenu", e => e.preventDefault());
board.addEventListener("pointerdown", e => {
  const d = e.target.closest(".cell"); if (!d) return;
  const i = +d.dataset.i; long = false;
  if (e.pointerType === "mouse") { if (e.button === 2) { flag(i); long = true; } return; }
  clearTimeout(pressT);
  pressT = setTimeout(() => { long = true; flag(i); navigator.vibrate?.(15); }, 420);
});
["pointerup","pointerleave","pointercancel"].forEach(t => board.addEventListener(t, () => clearTimeout(pressT)));
board.addEventListener("click", e => {
  const d = e.target.closest(".cell"); if (!d || long) { long = false; return; }
  const i = +d.dataset.i, c = G.cells[i];
  if (c.r) chord(i); else if (flagMode) flag(i); else reveal(i);
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && G && !G.over) pause(!G.paused); });

applySkin(me.skin);
connect().then(() => { applySkin(me.skin); });
