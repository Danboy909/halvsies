"use strict";
const card = $("card"), board = $("board"), ctx = board.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const CROWD = "crowd", AIM = "aim", REVEAL = "reveal", CUT = "cut", OVER = "over";
const DAILY_ROUNDS = 5, FULL_BAR = 20, RUSH_MS = 30000, RUSH_PASS = 5;

let game, snack, cut, phase, angle = 0, cutAt = 0, dealtAt = 0, firstLine = null, line = null, dragging = false, knife = null, missed = false, leaving = null, timer = 0, last = 0;
let invite = null; // a challenge waiting for an answer
const isFive = () => ["daily", "duel", "sense"].includes(game?.mode); // five rounds, whatever is being halved
const cardOf = s => s.card ?? SNACKS[s.name].card;
const label = () => ({ maps: `Daily ${game.id}`, daily: `Snacks ${game.id}`, world: `Countries ${game.id}` })[game.set] ?? SENSES[game.set].name;
const now = () => performance.now();

/* ---------- which snack comes next ---------- */
function dailySpecs(day, set) {
  if (set === "maps") return mapSpecs(day);
  const world = set === "world", key = (world ? "world" : "day") + day, rng = rngFrom(key), names = shuffled(PACKS[world ? "world" : "classic"].snacks.filter(n => !(joined[n] > day)), rng); // new countries wait for their day
  return Array.from({ length: DAILY_ROUNDS }, (_, i) => {
    const kind = i === 4 ? ["uneven", "thirds", "double", "vanish"][Math.floor(rng() * 4)] : "half";
    return { kind, name: names[i], other: names[i + 1], bites: world ? 0 : [1, 2, 3, 2, 2][i], angle: world ? 0 : kind === "double" ? (rng() - .5) * .8 : rng() * TAU, spin: i === 3 ? .35 : 0,
      target: kind === "uneven" ? [25, 30, 35, 40][Math.floor(rng() * 4)] : 50, seed: `${key}.${i}` };
  });
}
function nameAt(seed, pack, i) { // classics, with every other snack from the pack in use
  const mixed = pack !== "classic", from = mixed && i % 2 ? pack : "classic", list = PACKS[from].snacks, k = mixed ? i >> 1 : i;
  return shuffled(list, rngFrom(`${seed}.${from}.${Math.floor(k / list.length)}`))[k % list.length];
}
function endlessSpec(seed, pack, i) {
  const rng = rngFrom(`${seed}.${i}`), base = { name: nameAt(seed, pack, i), angle: rng() * TAU, spin: 0, target: 50, kind: "half", seed: `${seed}.${i}` };
  const spin = () => Math.min(1.6, .3 + i * .04) * (rng() < .5 ? -1 : 1);
  if (i % 10 === 9) return { ...base, name: BOSSES[Math.floor(i / 10) % 3], bites: 3, spin: spin() * .7, boss: true };
  base.bites = SNACKS[base.name].whole ? 0 : 1 + Math.floor(rng() * Math.min(4, 1 + i / 3));
  const pool = ["spin", "vanish", "uneven", "thirds", "double"].slice(0, Math.max(0, i - 2)); // a new trick every snack from the fourth on
  if (!pool.length || rng() > Math.min(.8, .5 + i * .02)) return base;
  const trick = pool[Math.floor(rng() * pool.length)];
  if (trick === "spin") return { ...base, spin: spin() };
  if (trick === "uneven") return { ...base, kind: trick, target: [20, 25, 30, 35, 40][Math.floor(rng() * 5)] };
  if (trick === "double") return { ...base, kind: trick, other: nameAt(seed, pack, i + 1), angle: (rng() - .5) * .8 };
  return { ...base, kind: trick };
}
function rushSpec(seed, pack, i) {
  const rng = rngFrom(`${seed}.${i}`);
  const name = nameAt(seed, pack, i);
  return { kind: "half", name, bites: SNACKS[name].whole ? 0 : 1 + Math.floor(rng() * 3), angle: rng() * TAU, spin: 0, target: 50, seed: `${seed}.${i}` };
}
const specAt = i => isFive() ? game.specs[i] : (game.mode === "rush" ? rushSpec : endlessSpec)(game.seed, game.pack, i);

const ready = new Map(); // the next snack is drawn ahead of time, so dealing never stutters
const prepare = spec => { if (!ready.has(spec.seed)) ready.set(spec.seed, makeSnack(spec)); return ready.get(spec.seed); };
function deal(spec) {
  if (isSense(spec)) return dealSense(spec);
  clearTimeout(timer); stopSong(); sense = null;
  leaving = cut && !calm.matches && !board.hidden ? { snack, cut, at: now() } : null;
  snack = prepare(spec); ready.clear(); angle = spec.angle; dealtAt = now(); phase = AIM;
  cut = firstLine = line = knife = null; dragging = missed = false;
  $("stripes").hidden = $("screen").hidden = true; board.hidden = false; fit();
}

/* ---------- modes ---------- */
function home() {
  game = { mode: "home", run: 0 }; cut = null;
  deal({ kind: "half", name: "logo", bites: 0, angle: 0, spin: 0, target: 50, seed: "logo" });
  render();
}
function startDaily(set = "maps", rival = null) {
  const { day, cuts, rival: old } = savedDaily(set);
  game = { mode: "daily", set, id: day, specs: dailySpecs(day, set), cuts, rival: rival ?? old, run: 0 };
  for (const c of cuts) game.run = isClean(c) ? game.run + 1 : 0;
  store.set(DAILY_KEYS[set], { day, cuts, rival: game.rival });
  next();
}
function startSense(set, rival = null) {
  const id = rival?.id ?? newSeed();
  game = { mode: "sense", set, id, specs: senseSpecs(set, id), cuts: [], rival, run: 0, best: store.get("best." + set, null) };
  next();
}
const newSeed = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join("");
function startEndless(rival = null) {
  game = { mode: "endless", seed: rival?.seed ?? newSeed(), pack: rival?.pack ?? packInUse(), rival, count: 0, dealt: 0, room: FULL_BAR, run: 0, best: store.get("best", 0) };
  next();
}
function startRush(rival = null) {
  game = { mode: "rush", seed: rival?.seed ?? newSeed(), pack: rival?.pack ?? packInUse(), rival, count: 0, dealt: 0, ends: null, note: "", run: 0, best: store.get("rushBest", 0) };
  next();
}
function accept() {
  const c = invite; invite = null;
  if (c.kind === "endless") return startEndless(c);
  if (c.kind === "rush") return startRush(c);
  if (c.set in SENSES) return startSense(c.set, c);
  if (c.id === dayNumber()) return startDaily(c.set, { points: c.points, score: c.score });
  game = { mode: "duel", set: c.set, id: c.id, specs: dailySpecs(c.id, c.set), cuts: [], rival: c, run: 0 }; next();
}
function next() {
  if (game.mode === "home") return home();
  if (isFive() && game.cuts.length >= DAILY_ROUNDS) return showFive();
  const i = isFive() ? game.cuts.length : game.dealt++;
  deal(specAt(i)); render(); board.focus({ preventScroll: true });
  if (game.mode !== "sense" && (!isFive() || i + 1 < DAILY_ROUNDS)) { const mine = game; setTimeout(() => { if (game === mine && phase === AIM) prepare(specAt(i + 1)); }, 220); }
}

/* ---------- the cut ---------- */
const startClock = () => { if (game.mode === "rush" && phase === AIM) game.ends ??= now() + RUSH_MS; };
function slice() {
  const l = line ?? knifeLine(); line = null; dragging = false;
  if (!l || Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) < 24) return;
  startClock();
  const stage = normalOf(l.a, l.b);
  if (snack.kind === "thirds" && !firstLine) {
    const hits = cutSnack({ ...snack, kind: "half" }, [stage], angle);
    if (hits) { firstLine = stage; play(SNACKS[snack.name].sound ?? "soft"); }
    missed = !hits; knife = null; return render();
  }
  const result = cutSnack(snack, firstLine ? [firstLine, stage] : [stage], angle);
  if (!result) { missed = true; return render(); }
  cut = result; land();
}
function land() { // a cut, or a stop, has been made: keep score, then show it
  phase = REVEAL; cutAt = now(); knife = null; firstLine = null; missed = false;
  const { off } = cut, map = cut.kind === "map", clean = isClean(cut), slow = (clean || map) && game.mode !== "rush" && !calm.matches;
  game.run = clean ? game.run + 1 : 0;
  cut.hold = slow ? 420 : 0; cut.open = calm.matches ? 1 : map ? 1700 : slow ? 900 : game.mode === "rush" ? 260 : 420;
  if (slow) for (let i = 0; i < (map ? 12 : 6); i++) play("tick", 0, .42 + i * .12);
  play(SNACKS[snack.name].sound ?? "soft", 0, cut.hold / 1000);
  navigator.vibrate?.(clean ? [12, 60, 35] : 12);
  if (game.mode !== "home" && game.mode !== "sense" && !map) countCut(off);

  // Save straight away; only the telling waits for the pieces to open.
  if (isFive()) {
    const { lines, angle: at, kind, fair, tags, shares } = cut;
    game.cuts.push({ lines, angle: at, kind, fair, tags, shares, off });
    if (game.mode === "daily") {
      store.set(DAILY_KEYS[game.set], { day: game.id, cuts: game.cuts, rival: game.rival });
      if (game.cuts.length === DAILY_ROUNDS) { game.unlocked = extendStreak(game.id); if (game.set === "maps") { countDay(game.id, sum(game.cuts)); count("daily-done"); } }
    }
    if (game.mode === "sense" && game.cuts.length === DAILY_ROUNDS && sum(game.cuts) > (game.best ?? -1)) store.set("best." + game.set, sum(game.cuts));
  } else if (game.mode === "endless") {
    game.room = snack.boss && off <= RUSH_PASS ? FULL_BAR : Math.min(FULL_BAR, game.room + (clean ? 3 : -Math.min(8, (off - CLEAN) * (1 + game.count / 25))));
    if (game.room > 0) game.count++; else { game.room = 0; if (game.count > game.best) store.set("best", game.count); }
  } else if (game.mode === "rush") {
    const pass = off <= RUSH_PASS;
    if (pass) game.count++; else game.ends -= 2000;
    if (clean) game.ends += 1000;
    game.note = clean ? "Clean! 1 second back" : pass ? "Good" : `Off by ${off.toFixed(1)}%. 2 seconds gone`;
    render();
  }
  timer = setTimeout(settle, cut.hold + cut.open);
}
function settle() {
  const clean = isClean(cut);
  if (game.mode === "rush") return next();
  phase = game.mode === "endless" && game.room <= 0 ? OVER : CUT;
  play(phase === OVER || grade(cut) === 3 ? "bad" : clean ? "good" : "", game.run * 2);
  if (game.mode === "endless" && phase === CUT) timer = setTimeout(next, 2200);
  render();
}
function endRush() {
  clearTimeout(timer); phase = OVER; line = knife = null; dragging = false; play("bad");
  if (game.count > game.best) store.set("rushBest", game.count);
  render();
}

/* ---------- words around the snack ---------- */
const VERDICTS = [["Clean cut.", "So close to perfect."], ["Pretty fair.", "Nobody would complain."], ["Someone noticed.", "A bit greedy."], ["That's not fair.", "Were you even looking?"]];
const MAP_VERDICTS = [["You know this place.", "Almost perfect."], ["Good guess.", "You had the right idea."], ["Not quite.", "Surprised?"], ["Didn't see that coming?", "Way off."]];
const SENSE_VERDICTS = [VERDICTS[0], ["Good instincts.", "Nicely felt."], ["In the area.", "A bit off."], ["Nowhere near.", "That's not half."]];
function verdict() {
  if (snack.boss && cut.off <= RUSH_PASS) return "Boss down. Bar refilled.";
  if (cut.off <= .5) return "Perfect.";
  return game.run > 1 ? `${game.run} clean cuts in a row.` : (isSense(snack) ? SENSE_VERDICTS : cut.kind === "map" && snack.q.d ? MAP_VERDICTS : VERDICTS)[grade(cut)][Math.round(cut.off * 10) % 2];
}
function explain() {
  const off = `${cut.off.toFixed(1)}%`;
  if (cut.kind === "map") return `Off by ${off}. ${snack.q.fact} Source: ${snack.q.src}.`;
  if (cut.kind === "thirds") return `Your worst piece was off by ${off}.`;
  if (isSense(snack) && cut.off <= .5) return `You stopped at ${cut.shares[0].toFixed(1)}%.`;
  if (isSense(snack)) return `You stopped at ${cut.shares[0].toFixed(1)}%, ${cut.shares[0] < 50 ? "too early" : "too late"} by ${(cut.off / 100 * snack.total / 1000).toFixed(2)} s.`;
  if (cut.kind === "double") return `The worse snack was off by ${off}.`;
  return cut.off <= .5 ? `Only ${off} off.` : `Off by ${off}. The black strip is the extra bit.`;
}
function goal() {
  if (isSense(snack)) return senseWords();
  if (snack.kind === "map") return [`Split ${snack.q.place} by ${snack.q.by}`, "Half on each side, one cut"];
  const what = SNACKS[snack.name].label ?? "it";
  if (game.mode === "rush") return ["", game.note || "Cut in half. Within 5% counts"];
  if (snack.kind === "thirds") return ["3", firstLine ? "One more cut" : what === "it" ? "equal pieces, two cuts" : `equal pieces of ${what}, two cuts`];
  if (snack.kind === "double") return ["50/50", what === "it" ? "Cut both with one line" : `${what} and ${SNACKS[snack.other].label}, one line`];
  if (snack.kind === "vanish") return ["50/50", `Remember ${what}, it's about to vanish`];
  if (snack.kind === "uneven") return [`${snack.target}/${100 - snack.target}`, what === "it" ? "Not half this time" : `Cut ${what}, but not in half`];
  return ["50/50", snack.boss ? "Boss. Get within 5% to refill the bar" : game.mode === "endless" && game.dealt === 1 ? "Bad cuts drain the bar" : `Cut ${what} in half`];
}
const versus = mine => { const d = mine - game.rival.score; return d > 0 ? `You win by ${d}.` : d < 0 ? `They win by ${-d}.` : "It's a tie."; };
function panel(points, outOf, title, detail, list) {
  const was = $("panel").childElementCount, number = el("div", "points", String(points), el("small", "", outOf));
  const buttons = el("div", "buttons", ...list.map(([label, act], i) => button(label, act, i ? "pill second" : "pill")));
  $("panel").replaceChildren(...points === null ? [] : [number], el("div", "said", el("strong", "", title), el("span", "", detail)), buttons);
  $("panel").classList.toggle("rise", !was);
}
const ICON = on => `<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13l-4.5 4z"/><path d="${on ? "M15.5 9a4.2 4.2 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" : "M16 9.5l5 5M21 9.5l-5 5"}"/></svg>`;
/* Going back, which on a phone is a swipe from the edge, leads to the start screen and not off the site. */
let steppingBack = false; // history.back() takes a moment, and asking twice would leave the site
function keepPlace() {
  if (steppingBack) return;
  const away = game.mode !== "home", marked = !!history.state?.away;
  if (away && !marked) history.pushState({ away }, ""); else if (!away && marked) { steppingBack = true; history.back(); }
}
addEventListener("popstate", () => {
  if (steppingBack) { steppingBack = false; return keepPlace(); }
  if (!history.state?.away && game.mode !== "home") home();
});
function render() {
  keepPlace();
  const { mode } = game, results = isFive() && phase === OVER, crowd = phase === CROWD, showing = phase === CUT || phase === OVER;
  $("mode").textContent = tr(({ daily: isFive() && label(), sense: isFive() && label(), duel: isFive() && label(), endless: "Endless", rush: "Rush", screen: game.name })[mode] || "");
  $("close").hidden = mode === "home";
  document.querySelectorAll(".menu").forEach(b => { b.hidden = mode !== "home" || b.id === "toRoom" && !hasServer; });
  $("sound").setAttribute("aria-label", tr(soundOn ? "Turn sound off" : "Turn sound on")); $("sound").title = $("sound").getAttribute("aria-label"); $("sound").innerHTML = ICON(soundOn);

  const colors = snack ? cardOf(snack) : ["#ffdf66"], hot = Math.min(phase === REVEAL ? 0 : game.run ?? 0, 5);
  card.classList.toggle("facts", isFive() && game.set === "maps");
  $("goal").classList.toggle("ask", snack?.kind === "map");
  card.style.setProperty("--a", heat(colors[0], hot));
  const ring = hot > 1 && mode !== "home" && mode !== "screen" && !results && !crowd;
  card.style.setProperty("--ring", ring ? `${1 + hot * 1.6}px` : "0px"); card.style.setProperty("--ring-color", ring ? "var(--a)" : "var(--page)");

  if (results || mode === "home" || mode === "screen") $("hud").replaceChildren();
  else if (phase !== REVEAL || mode === "rush") {
    const right = (small, big) => el("div", "", el("small", "", small), String(big));
    if (isFive()) {
      const at = crowd ? game.look + 1 : game.cuts.length + (phase === AIM ? 1 : 0), left = el("div", "", `${game.set === "daily" ? "Snack" : game.set === "maps" ? "Map" : game.set === "world" ? "Country" : "Round"} ${at} / ${DAILY_ROUNDS}`), dashes = el("div", "dashes");
      for (let i = 0; i < DAILY_ROUNDS; i++) dashes.append(el("i", i < at ? "on" : ""));
      left.append(dashes); $("hud").replaceChildren(left, crowd ? right("", `${game.crowd.players} others`) : game.rival ? right(`Beat ${game.rival.score} `, sum(game.cuts)) : el("div", "", String(sum(game.cuts)), el("small", "", " / 500")));
    } else {
      const left = el("div", "", mode === "rush" ? `${game.count} cut` : snack.boss ? "Boss" : `Snack ${game.dealt}`), bar = el("div", "bar"), fill = el("i");
      fill.style.width = `${mode === "rush" ? 100 : game.room / FULL_BAR * 100}%`; fill.id = "fill"; bar.append(fill); left.append(bar);
      if (mode === "endless") { bar.setAttribute("role", "meter"); bar.setAttribute("aria-label", tr("Room for error")); bar.setAttribute("aria-valuenow", Math.round(game.room / FULL_BAR * 100)); }
      $("hud").replaceChildren(left, game.rival ? right("Beat ", game.rival.score) : right("Best ", Math.max(game.best, game.count)));
    }
  }

  if (mode !== "home" && mode !== "screen" && (phase === AIM || mode === "rush" && phase === REVEAL)) {
    const [big, small] = goal(), b = el("b", "", big); if (mode === "rush") b.id = "clock";
    $("goal").replaceChildren(b, tr(missed ? snack.kind === "thirds" && firstLine ? "Missed. Make three pieces" : snack.kind === "double" ? "Missed. Go through both snacks" : `Missed. Drag right across the ${snack.kind === "map" ? "map" : "snack"}` : small));
  } else $("goal").replaceChildren();

  if (mode === "home" && invite) {
    const what = invite.kind === "five" ? `${invite.score} out of 500${{ maps: "", daily: " in Snacks", world: " in Countries", time: " in Half time", song: " in Half song" }[invite.set]}` : `${plural(invite.score, "snack")} in ${invite.kind === "rush" ? "Rush" : "Endless"}`;
    panel(null, "", "You've been challenged.", `They got ${what}. Same ones, your turn.`, [["Accept", accept], ["Not now", () => { invite = null; home(); }]]);
  } else if (mode === "home" && phase !== REVEAL) {
    const { cuts } = savedDaily(), done = cuts.length >= DAILY_ROUNDS, streak = streakNow();
    const title = cut ? `${cut.shares.map(s => s.toFixed(1)).join(" / ")}. ${isClean(cut) ? "You're good at this." : "Now try a map."}` : missed ? "Missed. Drag right across the word." : "Swipe to cut it in half.";
    const detail = done ? `Today: ${sum(cuts)}. ${untilTomorrow()}` : cuts.length ? `${plural(DAILY_ROUNDS - cuts.length, "map")} left today.` : streak ? `${plural(streak, "day")} streak. Keep it going.` : "Then try halving a country by its people.";
    panel(null, "", title, detail, [[done ? "Today's score" : "Play daily", () => startDaily()], ["More games", showGames]]);
  } else if (mode === "home") { /* keep the panel still while the logo opens */
  } else if (results) {
    const t = sum(game.cuts), title = game.rival ? versus(t) : game.unlocked ? `${game.unlocked.name} pack unlocked.` : t >= 425 ? game.set === "maps" ? "You know your world." : "Seriously sharp." : t >= 300 ? "Solid work." : game.set === "maps" ? "The world is lopsided." : game.set in SENSES ? "Trust your gut less." : "Bring a ruler tomorrow.";
    const rank = game.rank?.others >= 5 && game.rank.percent >= 10 ? `Better than ${game.rank.percent}% of players today.` : "";
    panel(t, "/500", title, game.rival ? rank || `They got ${game.rival.score} on the same five.` : mode === "sense" ? (t > (game.best ?? -1) ? "Your best so far." : `Your best is ${game.best}.`) : rank || `${plural(streakNow(), "day")} streak. ${untilTomorrow()}`,
      [...mode === "sense" ? [["Play again", () => startSense(game.set)]] : [], ["Share", challenge], ...game.rank?.others >= 5 ? [["Everyone", showCrowd]] : [], ...hasServer && game.set === "maps" ? [["Countries", showNations]] : []]);
  } else if (crowd) {
    const { average } = game.crowd.rounds[game.look], { off } = game.cuts[game.look], name = SNACKS[game.specs[game.look].name].label;
    panel(null, "", off < average ? "You beat the crowd." : "The crowd beat you.", `The white line is you. You missed by ${off.toFixed(1)}%, everyone else by ${average.toFixed(1)}% on average.`,
      [[game.look < 4 ? `Next ${game.set === "maps" ? "map" : name ? "country" : "snack"}` : "Back to first", nextCrowd], ["Scores", showFive]]);
  } else if (showing && mode === "endless" && phase === OVER) {
    const short = game.best - game.count + 1;
    panel(game.count, game.count === 1 ? " snack" : " snacks", game.rival ? versus(game.count) : short <= 0 ? "New best." : "Out of room.", short > 0 && !game.rival ? `${short} short of a new best.` : `That last one was off by ${cut.off.toFixed(1)}%.`, [["Play again", () => startEndless()], ["Share", challenge]]);
  } else if (showing && mode === "rush") {
    const short = game.best - game.count + 1;
    panel(game.count, " cut", game.rival ? versus(game.count) : short <= 0 ? "New best." : "Time's up.", short > 0 ? `${short} short of a new best.` : "Same again?", [["Play again", () => startRush()], ["Share", challenge]]);
  } else if (phase === CUT) {
    panel(pointsFor(cut), "/100", verdict(), explain(), [[isFive() && game.cuts.length === DAILY_ROUNDS ? "See results" : isFive() && game.set !== "daily" ? "Next one" : "Next snack", next]]);
  } else $("panel").replaceChildren();
}
function untilTomorrow() {
  const d = new Date(), mins = Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4);
  return mins >= 60 ? `Next in ${Math.floor(mins / 60)}h ${mins % 60}m.` : `Next in ${mins}m.`;
}
function showFive() { // each round becomes a stripe
  clearTimeout(timer); phase = OVER; board.hidden = $("screen").hidden = true; snack = cut = leaving = null;
  if (game.mode !== "sense") game.snacks ??= game.specs.map(makeSnack);
  $("stripes").replaceChildren(...game.cuts.map((c, i) => {
    const { kind, target, name, other, label: words, q } = game.specs[i], place = q ? `${q.place}, ${q.by}` : SNACKS[name].label && [SNACKS[name].label, kind === "double" && SNACKS[other].label].filter(Boolean).join(" + "), small = el("small", "", game.rival ? `Them: ${game.rival.points[i]}` : c.shares.filter(s => s >= .5).map(s => s.toFixed(1)).join(" / "));
    const goal = { uneven: `Goal ${target} / ${100 - target}`, thirds: "Goal: thirds", double: "Two in one cut", vanish: "From memory", time: `Half of ${words}`, song: words }[kind];
    if (place) small.append(el("br"), tr(place));
    if (goal) small.append(el("br"), tr(goal));
    const score = el("p", "", String(pointsFor(c)), small), look = isSense(game.specs[i]) && game.specs[i].card;
    if (look && c.off > 14) { score.className = "chip"; score.style.background = look[1]; } // keep the score readable over the black
    return el("div", "", el("canvas"), score);
  }));
  $("stripes").hidden = false; render(); paintStripes();
  if (game.mode === "daily") { const mine = game; sendDaily(game.cuts, game.set).then(rank => { if (rank && game === mine) { game.rank = rank; if (phase === OVER) render(); } }); }
}
/* ---------- the human average: everyone's cuts laid over the snack ---------- */
async function showCrowd(b) {
  const mine = game;
  try { game.crowd ??= await call("crowd", { game: game.set }); } catch { return flash(b, "Try later"); }
  if (game === mine && phase === OVER) { game.look = -1; nextCrowd(); }
}
function nextCrowd() {
  game.look = (game.look + 1) % DAILY_ROUNDS; phase = CROWD; snack = game.snacks[game.look]; cut = leaving = null; dealtAt = now();
  $("stripes").hidden = true; board.hidden = false; fit(); render();
}
function paintCrowd(age) {
  const { cuts } = game.crowd.rounds[game.look], own = game.cuts[game.look], shown = calm.matches ? cuts.length : cuts.length * clamp((age - 250) / 1100);
  const stroke = (l, width) => { ctx.save(); ctx.rotate(Math.atan2(l.y, l.x)); ctx.fillRect(l.c - width / 2, -3000, width, 6000); ctx.restore(); };
  ctx.save(); ctx.rotate(own.angle); ctx.fillStyle = "#111"; ctx.globalAlpha = Math.max(.07, Math.min(.35, 9 / cuts.length));
  cuts.slice(0, shown).forEach(c => c.forEach(([x, y, c]) => stroke({ x, y, c }, 2.5)));
  ctx.globalAlpha = 1;
  if (shown === cuts.length) for (const l of own.lines) { ctx.fillStyle = "#111"; stroke(l, 11); ctx.fillStyle = "#fff"; stroke(l, 6); }
  ctx.restore();
}

function paintStripes() {
  if ($("stripes").hidden) return;
  $("stripes").querySelectorAll("canvas").forEach((cv, i) => {
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2), g = cv.getContext("2d");
    cv.width = w * dpr; cv.height = h * dpr; g.scale(dpr, dpr); paintStripe(g, w, h, i);
  });
}
$("close").onclick = home; $("toStats").onclick = showStats; $("toPacks").onclick = showPacks; $("toRoom").onclick = showRoom;
$("sound").onclick = () => { soundOn = !soundOn; store.set("sound", soundOn); play("good"); render(); };

/* ---------- aiming ---------- */
let view = { w: 0, h: 0, x: 0, y: 0, s: 1 };
const sideways = matchMedia("(orientation: landscape) and (max-height: 500px) and (min-width: 480px)"); // same as in style.css
function resize() {
  paintStripes();
  const w = board.clientWidth, h = board.clientHeight; if (!w) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  board.width = w * dpr; board.height = h * dpr; fit();
}
function fit() { // the world is wide, everything else is about square
  const w = board.clientWidth, h = board.clientHeight; if (!w) return;
  card.classList.toggle("facts", isFive() && game.set === "maps");
  if (sideways.matches) { // words and buttons go in a column on the right, the snack gets the full height
    const side = Math.round(Math.max(220, Math.min(320, w * .36))), room = w - side; card.style.setProperty("--side", side + "px");
    view = { w, h, room, floor: h, dpr: Math.min(devicePixelRatio || 1, 2), edge: 22, x: room / 2, y: h / 2, s: Math.min(room / 610, (h - 16) / (snack?.name === "world" ? 340 : 480)) };
    return;
  }
  const floor = h - parseFloat(getComputedStyle(card).getPropertyValue("--panel-h")), top = 44, wide = snack?.name === "world";
  view = { w, h, room: w, floor, dpr: Math.min(devicePixelRatio || 1, 2), edge: w < 700 ? 22 : 40, x: w / 2, y: (floor + top) / 2, s: wide ? Math.min(w / 610, (floor - top) / 340) : Math.min(w / (w < 700 ? 610 : 540), (floor - top) / 480) };
}
new ResizeObserver(resize).observe(card);
const toUnits = e => { const r = board.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.s, y: (e.clientY - r.top - view.y) / view.s }; };

board.addEventListener("touchstart", e => { // a cut that starts at the edge of the screen is not a swipe back
  const x = e.changedTouches[0].clientX; if (e.cancelable && (x < 40 || x > innerWidth - 40)) e.preventDefault();
}, { passive: false });
board.addEventListener("pointerdown", e => {
  if (!e.isPrimary || e.button) return;
  if (phase === CUT) return next();
  if (phase === CROWD) return nextCrowd();
  if (phase !== AIM) return;
  if (isSense(snack)) return void tapSense();
  try { board.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  startClock(); knife = null; dragging = true; const p = toUnits(e); line = { a: p, b: p };
});
board.addEventListener("pointermove", e => { if (dragging && e.isPrimary) line.b = toUnits(e); });
board.addEventListener("pointerup", e => { if (dragging && e.isPrimary) { line.b = toUnits(e); slice(); } });
board.addEventListener("pointercancel", () => { dragging = false; line = null; });

const knifeLine = () => { // the keyboard knife: an angle and a distance from the middle
  if (!knife) return null;
  const c = Math.cos(knife.turn), s = Math.sin(knife.turn), x = -s * knife.off, y = c * knife.off;
  return { a: { x: x - c * 270, y: y - s * 270 }, b: { x: x + c * 270, y: y + s * 270 } };
};
addEventListener("keydown", e => {
  if (e.key === "Escape") { if (game.mode === "screen") return home(); dragging = false; line = knife = null; return; }
  if (e.target.closest?.("button, input, .screen") || e.metaKey || e.ctrlKey || e.altKey) return;
  const go = e.key === "Enter" || e.key === " ";
  if (go && !e.repeat && phase === CUT) { e.preventDefault(); return next(); }
  if (phase !== AIM) return;
  if (isSense(snack)) { if (go && !e.repeat) { e.preventDefault(); tapSense(); } return; }
  const step = e.shiftKey ? .25 : 1;
  const move = { ArrowLeft: [-.035, 0], ArrowRight: [.035, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
  if (move) { e.preventDefault(); startClock(); knife ??= { turn: 0, off: 0 }; knife.turn += move[0] * step; knife.off += move[1] * step; }
  else if (go && knife) { e.preventDefault(); slice(); }
});

/* ---------- drawing ---------- */
const clamp = v => Math.max(0, Math.min(1, v)), ease = v => 1 - (1 - v) ** 3;
function paintShares(line, u) { // each share goes in the corner deepest inside its own block
  const { room: w, floor, edge, x, y, s } = view, size = w < 700 ? 32 : 46, top = (w < 700 ? 76 : 104) + size;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.font = `700 ${size}px "Inter Tight", sans-serif`; ctx.letterSpacing = "-1.5px"; ctx.fillStyle = "#111";
  const corners = [[edge, floor - 30, 12], [w - edge, floor - 30, 12], [edge, top, 0], [w - edge, top, 0]];
  for (const side of [0, 1]) {
    const depth = ([cx, cy, extra]) => ((cx - x) * line.x + (cy - y) * line.y - line.c * s) * (side ? 1 : -1) + extra;
    const best = corners.reduce((a, b) => depth(b) > depth(a) ? b : a);
    ctx.textAlign = best[0] === edge ? "left" : "right"; ctx.fillText(tr((cut.shares[side] * u).toFixed(1) + "%"), best[0], best[1]);
  }
}
function paintTags(u) { // thirds and doubles: a label on each piece
  ctx.font = '700 25px "Inter Tight", sans-serif'; ctx.letterSpacing = "-.5px"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const cos = Math.cos(cut.angle), sin = Math.sin(cut.angle);
  for (const t of cut.tags) {
    const text = tr(t.values.map(v => (v * u).toFixed(1)).join(" / ") + (t.values.length > 1 ? "" : "%")), x = t.x * cos - t.y * sin, y = t.x * sin + t.y * cos + (t.values.length > 1 ? 160 : 0), w = ctx.measureText(text).width + 26;
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 20, w, 40, 20); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillText(text, x, y + 1);
  }
  ctx.textBaseline = "alphabetic";
}
function paintRound(colors, since, u, age) { // half time and half song
  const { room: w, floor, dpr, x, y, s } = view, f = since <= 0 ? 0 : calm.matches ? 1 : 1 - Math.exp(-since / 160) * Math.cos(since / 90);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (cut) {
    paintSense(ctx, w, view.h, colors, cut.shares[0], f, false);
    ctx.fillStyle = colors[1]; ctx.fillRect(w, 0, view.w - w, view.h);
    if (since > 0) { // the black strip sits near the middle, so the numbers keep to the outer corners
      const size = w < 700 ? 32 : 46; ctx.font = `700 ${size}px "Inter Tight", sans-serif`; ctx.letterSpacing = "-1.5px"; ctx.fillStyle = "#111";
      [["left", view.edge, 0], ["right", w - view.edge, 1]].forEach(([align, at, i]) => { if (cut.shares[i] < (w < 700 ? 32 : 17)) return; ctx.textAlign = align; ctx.fillText(tr((cut.shares[i] * ease(u)).toFixed(1) + "%"), at, floor - 30); });
    }
    return;
  }
  if (["running", "listening"].includes(sense?.stage)) { ctx.fillStyle = colors[1]; ctx.fillRect(0, 0, view.w, view.h); }
  const k = s * .62 * (calm.matches ? 1 : .8 + .2 * ease(clamp(age / 200)));
  ctx.setTransform(k * dpr, 0, 0, k * dpr, x * dpr, y * dpr); SNACKS[snack.name].draw(ctx);
}
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (game.mode === "rush" && phase !== OVER) {
    const left = game.ends === null ? RUSH_MS : Math.max(0, game.ends - now());
    if ($("clock")) $("clock").textContent = tr((left / 1000).toFixed(1));
    if ($("fill")) $("fill").style.width = `${Math.min(100, left / RUSH_MS * 100)}%`;
    if (!left) endRush();
  }
  tickSense();
  if (!snack || !view.w || board.hidden) return;
  if (phase === AIM && !firstLine) angle += snack.spin * dt;
  const hot = phase === REVEAL ? 0 : game.run, colors = cardOf(snack).map(c => heat(c, hot)), k = view.dpr * view.s, age = now() - dealtAt;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = colors[0]; ctx.fillRect(0, 0, board.width, board.height);
  const since = cut ? now() - cutAt - (cut.hold ?? 0) : 0, u = cut ? clamp(since / (cut.open ?? 1)) : 0;
  if (isSense(snack)) return paintRound(colors, since, u, age);
  const zoom = cut?.hold ? 1 + .09 * Math.sin(Math.PI * clamp((now() - cutAt) / (cut.hold + cut.open))) : 1;
  const place = scale => ctx.setTransform(k * scale, 0, 0, k * scale, view.x * view.dpr, view.y * view.dpr); place(zoom);

  if (phase === CROWD) { paintSnack(ctx, snack, game.cuts[game.look].angle, null); return paintCrowd(age); }
  const l = line ?? knifeLine(), aim = !cut && l && Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) > 8 ? normalOf(l.a, l.b) : null;
  const lines = cut ? stageLines(cut) : [firstLine, aim].filter(Boolean);
  paintBlocks(ctx, lines, colors[1]);

  if (leaving) { // the last snack drops off the card
    const s = (now() - leaving.at) / 1000;
    if (s > .5) leaving = null;
    else paintSnack(ctx, leaving.snack, leaving.cut.angle, leaving.cut, (d, i) => [d.x * (16 + 260 * s), d.y * 16 - 160 * s + 3600 * s * s, (d.x >= 0 ? 1 : -1) * (.03 + s * 1.6)]);
  }
  if (cut) {
    // Pieces spring apart, overshoot a little and lean away from the knife.
    const f = since <= 0 ? 0 : calm.matches ? 1 : 1 - Math.exp(-since / 130) * Math.cos(since / 75);
    paintSnack(ctx, snack, cut.angle, cut, d => [d.x * 16 * f, d.y * 16 * f, cut.kind === "map" ? 0 : (d.x >= 0 ? .035 : -.035) * f * (lines.length > 1 ? .3 : 1)]);
    if (cut.kind === "map" && since > 0) paintDots(ctx, snack, cut, ease(u), f);
  } else {
    place(calm.matches ? 1 : .8 + .2 * ease(clamp(age / 200)));
    ctx.globalAlpha = snack.kind === "vanish" ? 1 - clamp((age - 1500) / 250) : 1; paintSnack(ctx, snack, angle, null); ctx.globalAlpha = 1; place(1);
  }
  if (!cut || since < 0) for (const n of lines) { // the knife
    ctx.save(); ctx.rotate(Math.atan2(n.y, n.x)); ctx.fillStyle = "#111"; ctx.fillRect(n.c - 1.5, -3000, 3, 6000); ctx.restore();
  }
  if (cut && since > 0) { if (cut.tags.length) paintTags(ease(u)); else paintShares(lines[0], ease(u)); }
}

function labelPage() { // the labels written in index.html
  document.querySelectorAll("nav [aria-label], #board").forEach(b => { const en = b.dataset.en ??= b.getAttribute("aria-label"); if (b.id !== "sound") { b.setAttribute("aria-label", tr(en)); if (b.title) b.title = tr(en); } });
}
function checkInvite() { const c = readChallenge(); if (c) { invite = c; home(); } }
addEventListener("hashchange", checkInvite);
document.fonts.load('800 200px "Inter Tight"').catch(() => {}).then(() => {
  labelPage(); home(); checkInvite(); resize(); countOpen(); requestAnimationFrame(frame);
  findServer().then(() => { if (game.mode === "home" && phase === AIM) render(); });
});
