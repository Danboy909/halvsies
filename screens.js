"use strict";
/* Stats, packs and the class room. Each one fills the card. */
function openScreen(name, ...content) {
  clearTimeout(timer); stopSong(); sense = null; game = { mode: "screen", name }; snack = cut = leaving = null; phase = OVER;
  board.hidden = true; $("stripes").hidden = true; $("screen").hidden = false;
  $("screen").replaceChildren(...content); $("screen").scrollTop = 0; render();
}
const block = (color, value, label) => { const b = el("div", "block", el("b", "", value), el("span", "", label)); b.style.background = color; return b; };
function thumb(name, size = 120, span = 500) {
  const cv = el("canvas"), g = cv.getContext("2d"); cv.width = cv.height = size; g.scale(size / span, size / span); g.translate(span / 2, span / 2); SNACKS[name].draw(g); return cv;
}

/* ---------- all games ---------- */
function showGames() {
  const grid = el("div", "packs games"), daily = set => { const { cuts } = savedDaily(set); return cuts.length === DAILY_ROUNDS ? `Today: ${sum(cuts)}` : cuts.length ? `${DAILY_ROUNDS - cuts.length} left today` : "Five a day"; }, wide = button("", () => startDaily(), "pack wide");
  wide.style.setProperty("--c", SNACKS.world.card[0]); wide.append(el("span", "", el("strong", "", "Daily maps"), daily("maps")), thumb("world", 420, 600)); grid.append(wide);
  const best = (key, none) => { const b = store.get(key, null); return b === null ? none : `Best ${b}`; };
  for (const [name, art, note, go] of [
    ["Snacks", "donut", daily("daily"), () => startDaily("daily")], ["Countries", "c_italy", daily("world"), () => startDaily("world")],
    ["Endless", "pretzel", best("best", "Don't drain the bar"), () => startEndless()], ["Rush", "icepop", best("rushBest", "30 seconds"), () => startRush()],
    ["Half time", "clock", best("best.time", "No sound, no clock"), () => startSense("time")], ["Half song", "tune", best("best.song", "Turn your sound up"), () => startSense("song")]]) {
    const b = button("", go, "pack"); b.style.setProperty("--c", SNACKS[art].card[0]); b.append(el("span", "row", thumb(art, 160)), el("strong", "", name), el("span", "", note)); grid.append(b);
  }
  openScreen("Games", grid, button("Where the map numbers come from", showSources, "text"));
}
function showSources() {
  const list = el("dl", "sources");
  for (const [what, who, licence, url] of SOURCES) { const a = el("a", "", new URL(url).hostname.replace("www.", "")); a.href = url; a.target = "_blank"; a.rel = "noopener"; list.append(el("dt", "", what), el("dd", "", `${who}. ${licence}. `, a)); }
  openScreen("Sources", el("p", "quiet", "Every map uses an equal-area projection, so half the shape is half the land. Far-off islands are left out, and so are Alaska and Hawaii. Population maps estimate where people are, so treat the last decimal with care."), list);
}

/* ---------- stats ---------- */
function showStats() {
  const s = stats(), today = dayNumber(), days = Array.from({ length: 14 }, (_, i) => today - 13 + i), scores = s.maps ?? {}, played = days.filter(d => d in scores);
  const top = Math.max(...played.map(d => scores[d]));
  const tiles = el("div", "blocks",
    block("#a5d0fa", s.cuts ? `${(s.off / s.cuts).toFixed(1)}%` : "–", "average miss by eye"),
    block("#ffdf66", s.best === null ? "–" : `${s.best.toFixed(1)}%`, "closest cut"),
    block("#84dbac", String(s.clean), `clean of ${s.cuts}`),
    block("#ffc6da", String(streakNow()), `day streak, best ${bestStreak()}`));
  const chart = el("div", "chart");
  for (const d of days) {
    const col = el("div", "col"), v = scores[d], ago = today - d, when = ago === 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`;
    if (v !== undefined) {
      const bar = el("i"); bar.style.height = `${Math.max(1, v / 5)}%`; col.append(bar); col.tabIndex = 0; col.setAttribute("role", "img"); col.setAttribute("aria-label", `${when}: ${v} of 500`);
      const tip = el("span", "tip", el("b", "", String(v)), when); tip.style.bottom = `calc(${v / 5}% + 6px)`; col.append(tip);
      if (v === top && played.indexOf(d) === played.findIndex(x => scores[x] === top)) { const best = el("span", "top", String(v)); best.style.bottom = `calc(${v / 5}% + 4px)`; col.append(best); }
    }
    chart.append(col);
  }
  openScreen("Stats", tiles, el("h2", "", "Daily scores"),
    played.length ? el("div", "", chart, el("div", "axis", el("span", "", "13 days ago"), el("span", "", "Today"))) : el("p", "quiet", "Finish a daily and your score shows up here."));
}

/* ---------- packs ---------- */
function showPacks() {
  const using = packInUse(), grid = el("div", "packs");
  for (const [id, p] of Object.entries(PACKS)) {
    const open = unlocked(id), b = button("", () => { store.set("pack", id); showPacks(); }, "pack");
    b.disabled = !open; b.setAttribute("aria-pressed", String(id === using)); b.style.setProperty("--c", SNACKS[p.snacks[0]].card[0]);
    b.append(el("span", "row", ...p.snacks.slice(0, 4).map(n => thumb(n))), el("strong", "", p.name), el("span", "", id === using ? "In use" : open ? "Use this pack" : `Reach a ${p.need} day streak`));
    grid.append(b);
  }
  openScreen("Packs", el("p", "quiet", "Packs mix into Endless and Rush. Keep a daily streak to unlock more food."), grid);
}

/* ---------- class room ---------- */
const problem = text => { const p = el("p", "problem", text); p.setAttribute("role", "alert"); return p; };
async function showRoom() {
  const code = store.get("room", null);
  if (!code) return joinRoom();
  openScreen("Room", el("p", "quiet", "Loading..."));
  const mine = game;
  try { const room = await call("view", { code }); if (game === mine) paintRoom(room); }
  catch (e) {
    if (e.status === 404) store.set("room", null);
    if (game !== mine) return;
    e.status === 404 ? joinRoom(e.message) : openScreen("Room", problem(e.message), button("Try again", showRoom));
  }
}
function joinRoom(message = "") {
  const me = store.get("me", { initials: "", snack: "donut" });
  const letters = el("input"), code = el("input"), note = el("div"), picks = el("div", "picks");
  Object.assign(letters, { value: me.initials, maxLength: 3, placeholder: "ABC", autocomplete: "off", spellcheck: false });
  Object.assign(code, { maxLength: 5, placeholder: "K7PXM", autocomplete: "off", spellcheck: false });
  for (const name of PACKS.classic.snacks) {
    const b = button("", () => { me.snack = name; picks.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); }, "pick");
    b.append(thumb(name, 88)); b.setAttribute("aria-label", name); b.setAttribute("aria-pressed", String(name === me.snack)); b.style.setProperty("--c", SNACKS[name].card[0]); picks.append(b);
  }
  if (message) note.append(problem(message));
  let busy = false;
  const enter = async action => {
    if (busy) return; busy = true;
    me.initials = letters.value.trim().toUpperCase();
    try {
      const room = await call(action, { ...me, code: code.value.trim() });
      store.set("me", me); store.set("room", room.code);
      const daily = savedDaily(); if (daily.cuts.length === DAILY_ROUNDS) await sendDaily(daily.cuts, "maps");
      showRoom();
    } catch (e) { note.replaceChildren(problem(e.message)); } finally { busy = false; }
  };
  const form = el("form", "join", el("label", "", "Room code", code), el("button", "pill", "Join room"));
  form.onsubmit = e => { e.preventDefault(); enter("join"); };
  openScreen("Room", el("p", "quiet", "See everyone's daily score. You show up as three letters and a snack."), note,
    el("label", "", "Your letters", letters), picks, form, button("Make a new room", () => enter("create"), "pill second"));
}
function paintRoom(room) {
  const list = el("ol", "ranks"), run = async (action, body) => { try { return await call(action, { code: room.code, ...body }); } catch (e) { $("screen").prepend(problem(e.message)); return null; } };
  room.rows.forEach((r, i) => {
    const colors = SNACKS[r.snack].card, li = el("li", r.me ? "me" : "", el("span", "place", r.points === null ? "" : String(1 + room.rows.findIndex(x => x.points === r.points))), thumb(r.snack, 88), el("strong", "", r.initials + (r.me ? " (you)" : "")), el("b", "", r.points === null ? "Not yet" : String(r.points)));
    li.style.background = colors[0]; if (r.points === null) li.classList.add("waiting");
    if (room.owner && !r.me) { const x = button("Remove", async () => { const next = await run("remove", { id: r.id }); if (next) paintRoom(next); }, "text"); x.setAttribute("aria-label", `Remove ${r.initials}`); li.append(x); }
    list.append(li);
  });
  openScreen("Room", el("div", "code", el("span", "", "Room code", el("b", "", room.code)),
    button("Copy invite", async b => { let ok = true; try { await navigator.clipboard.writeText(`Join my Halvsies room: ${room.code}\n${location.origin}${location.pathname}`); } catch { ok = false; } flash(b, ok ? "Copied" : "Copy blocked"); })),
    list, el("div", "buttons", button("Refresh", showRoom, "pill second"), button("Leave room", async () => { if (await run("leave")) { store.set("room", null); joinRoom(); } }, "pill second")));
}
