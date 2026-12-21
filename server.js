"use strict";
/* Optional server: serves the game and adds class rooms and "better than X%".
   No dependencies. Needs Node 24 or newer. Run: node server.js */
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite"), vm = require("node:vm");

const PAGES = { "/": "index.html", "/index.html": "index.html" };
for (const f of ["style.css", "snacks.js", "countries.js", "shapes.js", "maps.js", "splits.js", "sense.js", "store.js", "i18n.js", "sound.js", "share.js", "online.js", "screens.js", "game.js", "fonts/inter-tight.woff2", "sw.js", "manifest.webmanifest", "assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png", "assets/preview.png"]) PAGES["/" + f] = f;
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const HEADERS = {
  "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.goatcounter.com; frame-ancestors 'self'; base-uri 'none'"
};
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", ROOM_SIZE = 60, ROOMS_EACH = 5, CROWD_MIN = 5, NATION_MIN = 10, WRITES_PER_HOUR = 600;
// Players show as three letters and a snack, so there is no room for real names or most insults.
const BLOCKED = new Set("ASS FAG FUK FUC FCK FUX KKK NIG NGR CUM TIT DIK DIC COK COC CNT KYS SEX JEW GAY PIS WTF STD".split(" "));
const AVATARS = new Set(["cookie", "toast", "pizza", "donut", "banana", "watermelon", "pretzel", "cheese", "gingerbread", "egg", "icepop", "avocado"]);

class Refused extends Error { constructor(status, message) { super(message); this.status = status; } }
const today = () => Math.floor((Date.now() - Date.UTC(2026, 11, 20)) / 864e5);
const pointsFor = (off, game) => game === "maps" ? (off <= 1 ? 100 : Math.max(0, Math.round(100 - (off - 1) * 3))) : off <= .5 ? 100 : Math.max(0, Math.round(100 - (off - .5) * 8)); // same rule as store.js

/* Works a map score out again from where the cuts went, using the game's own files, so a made-up score is turned away.
   (Someone could still work out a perfect cut with a program. Snacks are drawn by the browser and can't be checked here.) */
const rules = vm.createContext({ atob, Path2D: class {}, document: { getElementById: () => null } }); const checked = new Map();
for (const f of ["snacks.js", "countries.js", "shapes.js", "maps.js", "splits.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), rules);
vm.runInContext(`function mapsOf(day) {
  return mapSpecs(day).map(spec => {
    const name = PLACES[spec.q.place] ?? spec.q.place, map = { edge: [...(spec.name === "world" ? WORLD : COUNTRIES[name]).matchAll(/(-?[\\d.]+)[ ,](-?[\\d.]+)/g)].map(m => [+m[1], +m[2]]) };
    if (spec.q.d) map.data = unpack(spec.q);
    else { // land: every point inside the outline counts once
      const rings = COUNTRIES[name].split("M").slice(1).map(r => [...r.matchAll(/(-?[\\d.]+) (-?[\\d.]+)/g)].map(m => [+m[1], +m[2]])), h = 3; map.data = { xs: [], ys: [], ws: [], h };
      for (let y = -238.5; y < 240; y += h) for (let x = -238.5; x < 240; x += h) {
        let odd = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [c, d] = r[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) odd = !odd; }
        if (odd) { map.data.xs.push(x); map.data.ys.push(y); map.data.ws.push(1); }
      }
    }
    map.data.total = map.data.ws.reduce((a, b) => a + b, 0); map.loose = spec.q.d ? .1 : 1; return map;
  });
}
var offsOf = (maps, lines) => maps.map((m, i) => { const [x, y, c] = lines[i][0], cut = lines[i].length === 1 && cutMap(m, { x, y, c }, 0); return cut ? cut.off : null; });`, rules);
function offsFor(day, lines) {
  if (!checked.has(day)) { if (checked.size > 3) checked.clear(); checked.set(day, rules.mapsOf(day)); } // around midnight, several days are in play at once
  return rules.offsOf(checked.get(day), lines);
}
const honest = (day, lines, offs) => offsFor(day, lines).every((off, i) => off !== null && Math.abs(off - offs[i]) <= checked.get(day)[i].loose);

function createServer({ file = ":memory:", trustProxy = false, checkMaps = true } = {}) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS results (day INTEGER, game TEXT, player TEXT, points INTEGER, offs TEXT, lines TEXT, PRIMARY KEY (day, game, player)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS homes (player TEXT PRIMARY KEY, country TEXT) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, owner TEXT, used INTEGER);
    CREATE TABLE IF NOT EXISTS members (id INTEGER PRIMARY KEY, code TEXT REFERENCES rooms ON DELETE CASCADE, player TEXT, initials TEXT, snack TEXT, UNIQUE (code, player));`);
  const q = Object.fromEntries(Object.entries({
    addScore: "INSERT OR IGNORE INTO results VALUES (?, ?, ?, ?, ?, ?)", // the first score of the day stands
    score: "SELECT points FROM results WHERE day = ? AND game = ? AND player = ?",
    rank: "SELECT count(*) AS others, coalesce(sum(points < ?), 0) AS beaten FROM results WHERE day = ? AND game = ? AND player <> ?",
    crowd: "SELECT offs, lines FROM results WHERE day = ? AND game = ? AND player <> ? ORDER BY random() LIMIT 300",
    room: "SELECT * FROM rooms WHERE code = ?", addRoom: "INSERT INTO rooms VALUES (?, ?, ?)", touch: "UPDATE rooms SET used = ? WHERE code = ?",
    member: "SELECT * FROM members WHERE code = ? AND player = ?", size: "SELECT count(*) AS n FROM members WHERE code = ?", mine: "SELECT count(*) AS n FROM members WHERE player = ?",
    join: "INSERT INTO members (code, player, initials, snack) VALUES (?, ?, ?, ?) ON CONFLICT (code, player) DO UPDATE SET initials = excluded.initials, snack = excluded.snack",
    board: "SELECT m.id, m.player, m.initials, m.snack, s.points FROM members m LEFT JOIN results s ON s.player = m.player AND s.day = ? AND s.game = 'maps' WHERE m.code = ? ORDER BY s.points IS NULL, s.points DESC, m.id",
    leave: "DELETE FROM members WHERE code = ? AND player = ?", remove: "DELETE FROM members WHERE code = ? AND id = ? AND player <> ?",
    setHome: "INSERT INTO homes VALUES (?, ?) ON CONFLICT (player) DO UPDATE SET country = excluded.country", noHome: "DELETE FROM homes WHERE player = ?",
    nations: "SELECT h.country, avg(r.points) AS points, count(*) AS players FROM results r JOIN homes h ON h.player = r.player WHERE r.day = ? AND r.game = 'maps' GROUP BY h.country HAVING count(*) >= ? ORDER BY points DESC, players DESC LIMIT 250",
    oldHomes: "DELETE FROM homes WHERE player NOT IN (SELECT player FROM results)",
    oldScores: "DELETE FROM results WHERE day < ?", oldRooms: "DELETE FROM rooms WHERE used < ? OR code NOT IN (SELECT code FROM members)"
  }).map(([k, sql]) => [k, db.prepare(sql)]));

  const clean = () => { q.oldScores.run(today() - 30); q.oldRooms.run(today() - 90); q.oldHomes.run(); };
  clean();
  const writes = new Map();
  const daily = setInterval(clean, 864e5), hourly = setInterval(() => writes.clear(), 36e5);
  daily.unref(); hourly.unref();

  const identity = b => {
    if (typeof b.token !== "string" || !/^[a-f0-9]{32}$/.test(b.token)) throw new Refused(400, "Bad request.");
    return crypto.createHash("sha256").update(b.token).digest("hex"); // the raw token is never stored
  };
  const dayOf = b => { if (!Number.isInteger(b.day) || Math.abs(b.day - today()) > 1) throw new Refused(400, "Your device's date looks wrong."); return b.day; };
  const gameOf = b => { if (!["maps", "daily", "world"].includes(b.game)) throw new Refused(400, "Bad request."); return b.game; };
  const linesOf = b => { // five cuts of one or two lines, each a unit normal and a distance
    const ok = Array.isArray(b.lines) && b.lines.length === 5 && b.lines.every(cut => Array.isArray(cut) && (cut.length === 1 || cut.length === 2) && cut.every(l =>
      Array.isArray(l) && l.length === 3 && l.every(Number.isFinite) && Math.abs(Math.hypot(l[0], l[1]) - 1) < .01 && Math.abs(l[2]) <= 430));
    if (!ok) throw new Refused(400, "Bad request."); return b.lines;
  };
  const codeOf = b => { const c = String(b.code ?? "").toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(c)) throw new Refused(400, "Room codes have 5 characters."); return c; };
  const profile = b => {
    const initials = String(b.initials ?? "").toUpperCase();
    if (!/^[A-Z]{3}$/.test(initials)) throw new Refused(400, "Use three letters.");
    if (BLOCKED.has(initials)) throw new Refused(400, "Pick different letters.");
    if (!AVATARS.has(b.snack)) throw new Refused(400, "Pick a snack.");
    return [initials, b.snack];
  };
  const mustBeIn = (code, player) => { if (!q.member.get(code, player)) throw new Refused(404, "You're not in that room any more."); };
  const board = (code, player, day) => {
    const owner = q.room.get(code).owner;
    return { code, owner: owner === player, rows: q.board.all(day, code).map(r => ({ id: r.id, initials: r.initials, snack: r.snack, points: r.points, me: r.player === player })) };
  };
  const enter = (code, player, who, day) => {
    if (!q.member.get(code, player)) {
      if (q.size.get(code).n >= ROOM_SIZE) throw new Refused(409, "That room is full.");
      if (q.mine.get(player).n >= ROOMS_EACH) throw new Refused(409, "You're in too many rooms. Leave one first.");
    }
    q.join.run(code, player, ...who); q.touch.run(today(), code); return board(code, player, day);
  };

  const api = {
    score(b) {
      const player = identity(b), day = dayOf(b), game = gameOf(b), lines = linesOf(b);
      if (!Array.isArray(b.offs) || b.offs.length !== 5 || !b.offs.every(o => typeof o === "number" && o >= 0 && o <= 100)) throw new Refused(400, "Bad request.");
      if (game === "maps" && checkMaps && !honest(day, lines, b.offs)) throw new Refused(400, "Bad request.");
      q.addScore.run(day, game, player, b.offs.reduce((t, o) => t + pointsFor(o, game), 0), JSON.stringify(b.offs), JSON.stringify(lines));
      const { points } = q.score.get(day, game, player), { others, beaten } = q.rank.get(points, day, game, player);
      return { others, percent: others ? Math.round(beaten / others * 100) : null };
    },
    crowd(b) { // everyone's cuts, only for people who have already made theirs
      const player = identity(b), day = dayOf(b), game = gameOf(b);
      if (!q.score.get(day, game, player)) throw new Refused(403, "Finish today's five first.");
      const rows = q.crowd.all(day, game, player).map(r => ({ offs: JSON.parse(r.offs), lines: JSON.parse(r.lines) }));
      if (rows.length < CROWD_MIN) throw new Refused(404, "Not enough players yet.");
      return { players: rows.length, rounds: [0, 1, 2, 3, 4].map(i => ({ average: rows.reduce((t, r) => t + r.offs[i], 0) / rows.length, cuts: rows.map(r => r.lines[i]) })) };
    },
    nations(b) { // today's average map score by country, for people who chose to say theirs
      const player = identity(b), day = dayOf(b), country = b.country ?? "";
      if (typeof country !== "string" || !/^([A-Z]{2})?$/.test(country)) throw new Refused(400, "Bad request.");
      if (country) q.setHome.run(player, country); else q.noHome.run(player);
      return { needed: NATION_MIN, rows: q.nations.all(day, NATION_MIN) };
    },
    create(b) {
      const player = identity(b), who = profile(b), day = dayOf(b);
      let code; do code = Array.from({ length: 5 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(""); while (q.room.get(code));
      if (q.mine.get(player).n >= ROOMS_EACH) throw new Refused(409, "You're in too many rooms. Leave one first.");
      q.addRoom.run(code, player, today()); return enter(code, player, who, day);
    },
    join(b) { const player = identity(b), code = codeOf(b), who = profile(b), day = dayOf(b); if (!q.room.get(code)) throw new Refused(404, "No room has that code."); return enter(code, player, who, day); },
    view(b) { const player = identity(b), code = codeOf(b), day = dayOf(b); mustBeIn(code, player); q.touch.run(today(), code); return board(code, player, day); },
    leave(b) { q.leave.run(codeOf(b), identity(b)); return {}; },
    remove(b) {
      const player = identity(b), code = codeOf(b), day = dayOf(b); mustBeIn(code, player);
      if (q.room.get(code).owner !== player) throw new Refused(403, "Only the person who made the room can do that.");
      if (!Number.isInteger(b.id)) throw new Refused(400, "Bad request.");
      q.remove.run(code, b.id, player); return board(code, player, day);
    }
  };

  async function readBody(req) {
    if (!/^application\/json/.test(req.headers["content-type"] ?? "")) throw new Refused(415, "Bad request.");
    let text = "";
    for await (const chunk of req) { text += chunk; if (text.length > 2048) throw new Refused(413, "Bad request."); }
    try { const b = JSON.parse(text); if (b && typeof b === "object") return b; } catch { /* falls through */ }
    throw new Refused(400, "Bad request.");
  }
  const send = (res, status, body) => { res.writeHead(status, { ...HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); };

  const server = http.createServer(async (req, res) => {
    const url = req.url.split("?")[0];
    try {
      if (url === "/api/health" && req.method === "GET") return send(res, 200, { halvsies: true });
      if (url.startsWith("/api/")) {
        const name = url.slice(5);
        if (req.method !== "POST" || !Object.hasOwn(api, name)) throw new Refused(404, "Not found.");
        // A whole school often shares one address, so this only stops floods.
        const from = (trustProxy && req.headers["x-forwarded-for"]?.split(",").at(-1).trim()) || req.socket.remoteAddress, used = (writes.get(from) ?? 0) + 1;
        writes.set(from, used); if (used > WRITES_PER_HOUR) throw new Refused(429, "Too busy right now. Try again later.");
        return send(res, 200, api[name](await readBody(req)));
      }
      if (!Object.hasOwn(PAGES, url) || !["GET", "HEAD"].includes(req.method)) throw new Refused(404, "Not found.");
      const body = fs.readFileSync(path.join(__dirname, PAGES[url]));
      res.writeHead(200, { ...HEADERS, "Content-Type": TYPES[path.extname(PAGES[url])], "Cache-Control": "no-cache" }); res.end(req.method === "HEAD" ? undefined : body);
    } catch (e) {
      if (!(e instanceof Refused)) console.error(e);
      if (!res.headersSent) send(res, e.status ?? 500, { error: e instanceof Refused ? e.message : "Something broke on the server." });
    }
  });
  server.on("close", () => { clearInterval(daily); clearInterval(hourly); db.close(); });
  return server;
}

if (require.main === module) {
  const dir = process.env.DATA_DIR ?? path.join(__dirname, "data"), port = Number(process.env.PORT ?? 3000), host = process.env.HOST ?? "127.0.0.1";
  fs.mkdirSync(dir, { recursive: true });
  createServer({ file: path.join(dir, "halvsies.db"), trustProxy: process.env.TRUST_PROXY === "1" }).listen(port, host, () => console.log(`Splitude is on http://${host}:${port}`));
}
module.exports = { createServer, today, offsFor };
