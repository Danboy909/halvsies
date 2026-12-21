"use strict";
/* Saved progress, streaks and stats. All of it stays in this browser. */
const $ = id => document.getElementById(id);
const el = (tag, cls = "", ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.map(tr)); return e; }; // tr: i18n.js
const button = (label, act, cls = "pill") => { const b = el("button", cls, label); b.type = "button"; b.onclick = () => act(b); return b; };
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const store = {
  // "halvsies." is the old name of the game. Changing it would wipe everyone's progress.
  get(key, fallback) { try { return JSON.parse(localStorage.getItem("halvsies." + key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem("halvsies." + key, JSON.stringify(value)); } catch { /* private mode: play on without saving */ } }
};
const dayNumber = () => { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 20)) / 864e5); };
const DAILY_KEYS = { maps: "maps1", daily: "daily2", world: "world1" };
const savedDaily = (set = "maps") => { const s = store.get(DAILY_KEYS[set], null); return s?.day === dayNumber() ? s : { day: dayNumber(), cuts: [], rival: null }; };

const CLEAN = 1.5; // within this many points counts as a clean cut
/* Maps are guesses, not eyesight, so they are scored more gently: 10% off is still 73. server.js has the same rule. */
const isClean = c => c.off <= (c.kind === "map" ? 4 : CLEAN);
const pointsFor = c => c.kind === "map" ? (c.off <= 1 ? 100 : Math.max(0, Math.round(100 - (c.off - 1) * 3))) : c.off <= .5 ? 100 : Math.max(0, Math.round(100 - (c.off - .5) * 8));
const grade = c => { const [a, b, d] = c.kind === "map" ? [4, 12, 22] : [CLEAN, 3.5, 7]; return c.off <= a ? 0 : c.off <= b ? 1 : c.off <= d ? 2 : 3; };
const sum = cuts => cuts.reduce((t, c) => t + pointsFor(c), 0);

const streakNow = () => { const s = store.get("streak", { day: -9, n: 0 }); return dayNumber() - s.day <= 1 ? s.n : 0; };
const bestStreak = () => Math.max(store.get("bestStreak", 0), streakNow());
/* Counts today once. Returns the pack this unlocked, if any. */
function extendStreak(day) {
  if (store.get("streak", { day: -9 }).day === day) return null;
  const before = bestStreak(), n = streakNow() + 1;
  store.set("streak", { day, n }); store.set("bestStreak", Math.max(before, n));
  return Object.values(PACKS).find(p => p.need > before && p.need <= n) ?? null;
}
const unlocked = id => bestStreak() >= PACKS[id].need;
const packInUse = () => { const id = store.get("pack", "classic"); return Object.hasOwn(PACKS, id) && unlocked(id) ? id : "classic"; };

const stats = () => store.get("stats", { cuts: 0, off: 0, best: null, clean: 0, days: {} });
function countCut(off) {
  const s = stats(); s.cuts++; s.off += off; s.best = Math.min(s.best ?? 100, off); if (off <= CLEAN) s.clean++;
  store.set("stats", s);
}
function countDay(day, points) {
  const s = stats(); s.maps ??= {}; s.maps[day] = points;
  for (const d of Object.keys(s.maps)) if (d < day - 60) delete s.maps[d];
  store.set("stats", s);
}
