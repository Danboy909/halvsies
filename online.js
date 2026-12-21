"use strict";
/* Talks to server.js when the game is served by it. Without it, rooms and percentages stay hidden. */
let hasServer = false;
function token() { // a random id for this browser; no account, no name
  let t = store.get("token", null);
  if (!t) { t = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join(""); store.set("token", t); }
  return t;
}
async function call(name, body = {}) {
  let res, data;
  try {
    res = await fetch(`api/${name}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token(), day: dayNumber(), ...body }), signal: AbortSignal.timeout(8000) });
    data = await res.json();
  } catch { throw new Error("Can't reach the server. Check your connection."); }
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Something went wrong."), { status: res.status });
  return data;
}
async function findServer() {
  if (!online) return;
  try { const r = await fetch("api/health", { signal: AbortSignal.timeout(4000) }); hasServer = r.ok && (await r.json()).halvsies === true; } catch { /* plain static host */ }
}
if (online && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {}); // offline play
const short = v => Math.round(v * 1e4) / 1e4;
async function sendDaily(cuts, set) { // safe to repeat: the server keeps the first score
  if (!hasServer) return null;
  try { return await call("score", { game: set, offs: cuts.map(c => c.off), lines: cuts.map(c => c.lines.map(l => [short(l.x), short(l.y), short(l.c)])) }); } catch { return null; }
}
